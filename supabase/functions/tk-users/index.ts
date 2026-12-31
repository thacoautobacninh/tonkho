// tk-users: đăng ký, kích hoạt Admin đầu tiên, tạo tài khoản, đặt lại mật khẩu, xóa tài khoản.
import { createClient } from 'jsr:@supabase/supabase-js@2';
const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
const cors = { 'Access-Control-Allow-Origin': 'https://thacoautobacninh.github.io', 'Access-Control-Allow-Headers': 'authorization, content-type, apikey, x-client-info' };
const out = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, 'content-type': 'application/json' } });
class Bad extends Error {}
const UNITS = ['Bắc Ninh', 'Bắc Giang', 'Lạng Sơn', 'Cao Bằng'], BRANDS = ['KIA', 'MAZDA', 'PEUGEOT', 'BMW - MINI'];
const mail = (u: string) => u + '@tonkho.example.com';
const hash = async (s: string) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map(x => x.toString(16).padStart(2, '0')).join('');

function fields(b: any) {
  const username = String(b.username ?? '').trim().toLowerCase(), name = String(b.name ?? '').trim().slice(0, 80), password = String(b.password ?? '');
  if (!/^[a-z0-9._-]{3,30}$/.test(username)) throw new Bad('Tên đăng nhập gồm 3-30 ký tự: chữ không dấu, số, dấu chấm, gạch');
  if (!name) throw new Bad('Vui lòng nhập họ tên');
  pass(password);
  const unit = UNITS.includes(b.unit) ? b.unit : '', brands = (Array.isArray(b.brands) ? b.brands : []).filter((x: string) => BRANDS.includes(x));
  return { username, name, password, unit, brands };
}
function pass(p: unknown) { if (typeof p !== 'string' || p.length < 8 || p.length > 72) throw new Bad('Mật khẩu cần từ 8 đến 72 ký tự'); }
async function make(f: ReturnType<typeof fields>, role: string, status: string) {
  const { data: dup } = await db.from('tk_users').select('id').eq('username', f.username).maybeSingle();
  if (dup) throw new Bad('Tên đăng nhập đã có người dùng');
  const { data, error } = await db.auth.admin.createUser({ email: mail(f.username), password: f.password, email_confirm: true });
  if (error) throw new Bad(/registered|exists/i.test(error.message) ? 'Tên đăng nhập đã có người dùng' : 'Chưa tạo được tài khoản: ' + error.message);
  const { error: e } = await db.from('tk_users').insert({ id: data.user.id, username: f.username, name: f.name, role, unit: f.unit, brands: f.brands, status });
  if (e) { await db.auth.admin.deleteUser(data.user.id); throw new Bad('Chưa tạo được tài khoản'); }
}
async function caller(req: Request) {
  const { data } = await db.auth.getUser((req.headers.get('authorization') ?? '').replace(/^Bearer /i, ''));
  const { data: u } = data.user ? await db.from('tk_users').select('*').eq('id', data.user.id).eq('status', 'ok').maybeSingle() : { data: null };
  if (!u || u.role === 'nv') throw new Bad('Không có quyền');
  return u;
}
Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const b = await req.json();
    if (b.op === 'state') { const { count } = await db.from('tk_users').select('id', { count: 'exact', head: true }).eq('role', 'admin'); return out({ setup: !count }); }
    if (b.op === 'setup') {
      const { count } = await db.from('tk_users').select('id', { count: 'exact', head: true }).eq('role', 'admin');
      const { data: c } = await db.from('tk_cfg').select('v').eq('k', 'setup').maybeSingle();
      if (count || !c || c.v.tries >= 10 || new Date(c.v.exp) < new Date()) throw new Bad('Mã kích hoạt không còn hiệu lực');
      if (await hash(String(b.code ?? '').trim().toUpperCase()) !== c.v.hash) { await db.from('tk_cfg').update({ v: { ...c.v, tries: c.v.tries + 1 } }).eq('k', 'setup'); throw new Bad('Mã kích hoạt không đúng'); }
      await make({ ...fields(b), unit: '', brands: [] }, 'admin', 'ok'); await db.from('tk_cfg').delete().eq('k', 'setup'); return out({ ok: true });
    }
    if (b.op === 'register') {
      const f = fields(b); if (!f.unit) throw new Bad('Vui lòng chọn showroom'); if (!f.brands.length) throw new Bad('Vui lòng chọn thương hiệu');
      const { count } = await db.from('tk_users').select('id', { count: 'exact', head: true }).eq('status', 'cho');
      if ((count ?? 0) >= 150) throw new Bad('Đang có quá nhiều tài khoản chờ duyệt, vui lòng liên hệ Admin');
      await make(f, 'nv', 'cho'); return out({ ok: true });
    }
    const me = await caller(req);
    if (b.op === 'create') {
      const f = fields(b), role = ['admin', 'tp', 'nv'].includes(b.role) ? b.role : 'nv';
      if (me.role !== 'admin' && (role !== 'nv' || (me.unit && f.unit !== me.unit) || (me.brands.length && (!f.brands.length || f.brands.some((x: string) => !me.brands.includes(x)))))) throw new Bad('TP/PP chỉ tạo được nhân sự bán hàng trong showroom và thương hiệu của mình');
      if (role === 'nv' && !f.unit) throw new Bad('Nhân sự bán hàng phải thuộc một showroom');
      await make(f, role, 'ok'); return out({ ok: true });
    }
    if (b.op === 'password' || b.op === 'delete') {
      const { data: ok } = await db.rpc('tk_manage_ok', { p_caller: me.id, p_target: b.id });
      if (!ok) throw new Bad('Không có quyền với tài khoản này');
      if (b.op === 'delete') { if (b.id === me.id) throw new Bad('Không thể tự xóa chính mình'); const { error } = await db.auth.admin.deleteUser(b.id); if (error) throw error; }
      else { pass(b.password); const { error } = await db.auth.admin.updateUserById(b.id, { password: b.password }); if (error) throw error; }
      return out({ ok: true });
    }
    throw new Bad('Yêu cầu không hợp lệ');
  } catch (e) { if (e instanceof Bad) return out({ error: e.message }, 400); console.error(e); return out({ error: 'Máy chủ gặp lỗi, vui lòng thử lại' }, 500); }
});
