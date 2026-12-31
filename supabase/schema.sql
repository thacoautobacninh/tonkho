-- Tồn kho xe. Mọi bảng đều khóa trực tiếp; trình duyệt chỉ gọi được các hàm tk_* đã kiểm tra quyền.
create table public.tk_cfg (k text primary key, v jsonb not null);
create table public.tk_users (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique, name text not null,
  role text not null default 'nv' check (role in ('admin','tp','nv')),
  unit text not null default '' check (unit in ('','Bắc Ninh','Bắc Giang','Lạng Sơn','Cao Bằng')), -- '' = tất cả showroom
  brands text[] not null default '{}',                                                              -- rỗng = tất cả thương hiệu
  status text not null default 'cho' check (status in ('cho','ok','khoa')),
  created_at timestamptz not null default now());
create table public.tk_cars (vin text primary key, brand text not null, unit text not null, free boolean not null, cust text not null default '', d jsonb not null);
create table public.tk_contracts (id bigint generated always as identity primary key, unit text not null, brand text not null default '', cust text not null default '', d jsonb not null);
create table public.tk_checks (id bigint generated always as identity primary key, kind text not null, unit text not null, brand text not null default '', d jsonb not null);
create table public.tk_holds (vin text primary key, uid uuid references public.tk_users(id) on delete cascade, by_name text not null, by_unit text not null, cust text not null default '', until date not null, note text not null default '', at timestamptz not null default now());
create index tk_cars_free on public.tk_cars (free, unit, brand);
create index tk_holds_uid on public.tk_holds (uid);
do $$ declare t text; begin foreach t in array array['tk_cfg','tk_users','tk_cars','tk_contracts','tk_checks','tk_holds'] loop
  execute format('alter table public.%I enable row level security', t); execute format('revoke all on public.%I from anon, authenticated', t); end loop; end $$;

create function public.tk_today() returns date language sql stable set search_path = '' as $$ select (now() at time zone 'Asia/Ho_Chi_Minh')::date $$;
create function public.tk_me() returns public.tk_users language sql stable security definer set search_path = '' as
$$ select u from public.tk_users u where u.id = auth.uid() and u.status = 'ok' $$;
-- Showroom và thương hiệu có thuộc phạm vi của tài khoản không
create function public.tk_unit(me public.tk_users, x text) returns boolean language sql immutable set search_path = '' as $$ select me.role = 'admin' or me.unit = '' or me.unit = x $$;
create function public.tk_brand(me public.tk_users, x text) returns boolean language sql immutable set search_path = '' as $$ select me.role = 'admin' or me.brands = '{}' or x = '' or x = any(me.brands) $$;

create function public.tk_whoami() returns jsonb language sql stable security definer set search_path = '' as
$$ select jsonb_build_object('id',id,'username',username,'name',name,'role',role,'unit',unit,'brands',brands,'status',status) from public.tk_users where id = auth.uid() $$;

create function public.tk_data(p_sold boolean default false) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare me public.tk_users := public.tk_me(); r jsonb;
begin
  if me.id is null then raise exception 'Tài khoản chưa được duyệt hoặc đã bị khóa'; end if;
  select jsonb_build_object(
    'sync', (select v - 'tk' from public.tk_cfg where k = 'sync') || case when me.role = 'admin' then jsonb_build_object('tk', (select v->'tk' from public.tk_cfg where k = 'sync')) else '{}' end,
    -- Xe tồn: mọi showroom, theo thương hiệu được giao. Xe đã có khách: chỉ quản lý, trong showroom mình.
    'cars', coalesce((select jsonb_agg((case when me.role = 'nv' or not public.tk_unit(me, c.unit) then c.d - 'flag' else c.d end)
        || jsonb_build_object('vin',c.vin,'brand',c.brand,'unit',c.unit,'free',c.free,'cust',c.cust))
      from public.tk_cars c where public.tk_brand(me, c.brand) and (c.free or (p_sold and me.role <> 'nv' and public.tk_unit(me, c.unit)))), '[]'),
    'holds', coalesce((select jsonb_agg(jsonb_build_object('vin',h.vin,'by',h.by_name,'unit',h.by_unit,'to',h.until,'mine',h.uid = me.id)
        || case when h.uid = me.id or (me.role <> 'nv' and (public.tk_unit(me, h.by_unit) or public.tk_unit(me, c.unit))) then jsonb_build_object('for',h.cust,'note',h.note,'can',true) else '{}' end)
      from public.tk_holds h join public.tk_cars c using (vin) where h.until >= public.tk_today() and public.tk_brand(me, c.brand)), '[]'),
    'wait', case when me.role = 'nv' then '[]' else coalesce((select jsonb_agg(d || jsonb_build_object('unit',unit,'cust',cust) order by id) from public.tk_contracts where public.tk_unit(me, unit) and public.tk_brand(me, brand)), '[]') end,
    'checks', case when me.role = 'nv' then '[]' else coalesce((select jsonb_agg(d || jsonb_build_object('kind',kind,'unit',unit) order by id) from public.tk_checks where public.tk_unit(me, unit) and public.tk_brand(me, brand)), '[]') end,
    'pending', case when me.role = 'nv' then 0 else (select count(*) from public.tk_users u where u.status = 'cho' and public.tk_unit(me, u.unit)) end
  ) into r;
  return r;
end $$;

-- Nhân sự bán hàng giữ xe tại showroom mình; TP/PP và Admin giữ được xe ở mọi showroom
create function public.tk_hold(p_vin text, p_until date, p_cust text default '', p_note text default '') returns void language plpgsql security definer set search_path = '' as $$
declare me public.tk_users := public.tk_me(); c public.tk_cars; h public.tk_holds;
begin
  if me.id is null then raise exception 'Tài khoản chưa được duyệt hoặc đã bị khóa'; end if;
  select * into c from public.tk_cars where vin = p_vin for update;
  if c.vin is null or not public.tk_brand(me, c.brand) then raise exception 'Không tìm thấy xe'; end if;
  if not c.free then raise exception 'Xe đã có khách, không giữ được'; end if;
  if me.role = 'nv' and not public.tk_unit(me, c.unit) then raise exception 'Xe thuộc showroom khác, vui lòng nhờ TP/PP giữ xe'; end if;
  if p_until is null or p_until < public.tk_today() then raise exception 'Ngày giữ đến không hợp lệ'; end if;
  select * into h from public.tk_holds where vin = p_vin;
  if h.vin is not null and h.until >= public.tk_today() and h.uid is distinct from me.id then raise exception 'Xe đang được % giữ đến %', h.by_name, to_char(h.until, 'DD/MM/YYYY'); end if;
  insert into public.tk_holds as t (vin,uid,by_name,by_unit,cust,until,note,at) values (p_vin, me.id, me.name, me.unit, left(coalesce(p_cust,''),120), p_until, left(coalesce(p_note,''),500), now())
  on conflict (vin) do update set uid=excluded.uid, by_name=excluded.by_name, by_unit=excluded.by_unit, cust=excluded.cust, until=excluded.until, note=excluded.note, at=now();
end $$;
create function public.tk_release(p_vin text) returns void language plpgsql security definer set search_path = '' as $$
declare me public.tk_users := public.tk_me();
begin
  if me.id is null then raise exception 'Tài khoản chưa được duyệt hoặc đã bị khóa'; end if;
  delete from public.tk_holds h using public.tk_cars c where h.vin = p_vin and c.vin = h.vin and public.tk_brand(me, c.brand)
    and (h.uid = me.id or (me.role <> 'nv' and (public.tk_unit(me, h.by_unit) or public.tk_unit(me, c.unit))));
  if not found then raise exception 'Anh/chị không có quyền bỏ giữ xe này'; end if;
end $$;

-- TP/PP chỉ quản lý nhân sự bán hàng trong showroom và thương hiệu của mình
create function public.tk_can_manage(me public.tk_users, u public.tk_users) returns boolean language sql immutable set search_path = '' as
$$ select me.role = 'admin' or (me.role = 'tp' and u.role = 'nv' and u.unit <> '' and public.tk_unit(me, u.unit) and (me.brands = '{}' or (u.brands <> '{}' and u.brands <@ me.brands))) $$;
create function public.tk_users_list() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare me public.tk_users := public.tk_me();
begin
  if me.id is null or me.role = 'nv' then raise exception 'Không có quyền'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id',u.id,'username',u.username,'name',u.name,'role',u.role,'unit',u.unit,'brands',u.brands,'status',u.status,'can',public.tk_can_manage(me,u)) order by (u.status <> 'cho'), u.unit, u.name)
    from public.tk_users u where me.role = 'admin' or (u.role = 'nv' and public.tk_unit(me, u.unit))), '[]');
end $$;
create function public.tk_user_set(p_id uuid, p_name text, p_role text, p_unit text, p_brands text[], p_status text) returns void language plpgsql security definer set search_path = '' as $$
declare me public.tk_users := public.tk_me(); u public.tk_users; n public.tk_users;
begin
  if me.id is null then raise exception 'Không có quyền'; end if;
  select * into u from public.tk_users where id = p_id for update;
  if u.id is null then raise exception 'Không tìm thấy tài khoản'; end if;
  n := u; n.name := trim(p_name); n.role := p_role; n.unit := p_unit; n.brands := coalesce(p_brands, '{}'); n.status := p_status;
  if n.name = '' then raise exception 'Vui lòng nhập họ tên'; end if;
  if n.role = 'nv' and n.unit = '' then raise exception 'Nhân sự bán hàng phải thuộc một showroom'; end if;
  -- Người đăng ký chưa chọn đúng thương hiệu vẫn duyệt được, miễn là kết quả nằm trong phạm vi của TP/PP
  if not (me.role = 'admin' or (me.role = 'tp' and u.role = 'nv' and public.tk_unit(me, u.unit) and public.tk_can_manage(me, n))) then raise exception 'Không có quyền với tài khoản này, hoặc thương hiệu ngoài phạm vi quản lý'; end if;
  if u.id = me.id and (n.role <> u.role or n.status <> 'ok') then raise exception 'Không thể tự hạ quyền hoặc khóa chính mình'; end if;
  update public.tk_users set name=n.name, role=n.role, unit=n.unit, brands=n.brands, status=n.status where id = p_id;
end $$;
create function public.tk_manage_ok(p_caller uuid, p_target uuid) returns boolean language sql stable security definer set search_path = '' as
$$ select coalesce((select public.tk_can_manage(a, b) from public.tk_users a, public.tk_users b where a.id = p_caller and a.status = 'ok' and b.id = p_target), false) $$;

-- Ghi số liệu mới từ Google Sheets, thay toàn bộ trong một giao dịch
create function public.tk_ingest(p jsonb) returns void language plpgsql security definer set search_path = '' as $$
begin
  if jsonb_array_length(p->'cars') < 1000 then raise exception 'Số liệu quá ít, giữ nguyên bản cũ'; end if;
  delete from public.tk_cars where true;
  insert into public.tk_cars select x->>'vin', x->>'brand', x->>'unit', (x->>'free')::boolean, x->>'cust', x->'d' from jsonb_array_elements(p->'cars') x;
  delete from public.tk_contracts where true;
  insert into public.tk_contracts (unit,brand,cust,d) select x->>'unit', x->>'brand', x->>'cust', x->'d' from jsonb_array_elements(p->'wait') x;
  delete from public.tk_checks where true;
  insert into public.tk_checks (kind,unit,brand,d) select x->>'kind', x->>'unit', x->>'brand', x->'d' from jsonb_array_elements(p->'checks') x;
  delete from public.tk_holds h where h.until < public.tk_today() - 30;
  insert into public.tk_cfg values ('sync', jsonb_build_object('at', now(), 'tk', p->'tk')) on conflict (k) do update set v = excluded.v;
end $$;

do $$ declare f record; begin for f in select p.oid::regprocedure s, proname from pg_proc p where pronamespace = 'public'::regnamespace and proname like 'tk\_%' loop
  execute format('revoke all on function %s from public, anon, authenticated', f.s);
  execute format('grant execute on function %s to service_role', f.s);
  if f.proname in ('tk_whoami','tk_data','tk_hold','tk_release','tk_users_list','tk_user_set') then execute format('grant execute on function %s to authenticated', f.s); end if;
end loop; end $$;
