{
const $ = id => document.getElementById(id);
const E = s => S(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const SW = Object.fromEntries(COLORS.map(c => [c[0], c[2]]));
const sw = c => `<span class="sw" style="background:${SW[c] || 'linear-gradient(135deg,#fff 50%,#777 50%)'}"></span>`;
const dmy = d => d ? `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}` : '';
const AGES = [['0-30', '0-30 ngày', 0, 30], ['31-60', '31-60 ngày', 31, 60], ['61-90', '61-90 ngày', 61, 90], ['91-180', '91-180 ngày', 91, 180], ['181', 'Trên 180 ngày', 181, 1e9], ['?', 'Chưa rõ', -1, -1]];
const inAge = (c, a) => a === '90+' ? c.days > 90 : a === '?' ? c.days == null : (x => c.days != null && c.days >= x[2] && c.days <= x[3])(AGES.find(x => x[0] === a));
const F0 = { q: '', st: 'ton', brand: '', unit: '', fam: '', color: '', state: '', year: '', age: '', kind: '', sort: 'days' };
const st = { f: { ...F0 }, mode: 'list', page: 0, wunit: '', open: '', draft: null };
let M = null, me = null, holds = {}, loading = false, soldLoaded = false, users = [], list = [];
const db = supabase.createClient(SB.url, SB.key, { auth: { storageKey: 'tonkho-auth' } });
const mgr = () => me && me.role !== 'nv';
const ROLE = { admin: 'Admin', tp: 'TP/PP', nv: 'Nhân sự bán hàng' }, STAT = { cho: 'Chờ duyệt', ok: 'Đang dùng', khoa: 'Đã khóa' };
async function rpc(fn, args) { const { data, error } = await db.rpc(fn, args); if (error) throw new Error(error.code === 'P0001' ? error.message : 'Chưa kết nối được máy chủ, vui lòng thử lại'); return data; }
async function api(name, body) { const { data, error } = await db.functions.invoke(name, { body }); if (!error) return data; let m; try { m = (await error.context.json()).error; } catch {} throw new Error(m || 'Chưa kết nối được máy chủ, vui lòng thử lại'); }

const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`, todayS = () => iso(new Date());
const held = c => holds[c.vin] || null;
const count = (a, f) => { const o = {}; for (const x of a) { const k = f(x); o[k] = (o[k] || 0) + 1; } return o; };

/* ---------- Tổng quan ---------- */
function overview() {
  const A = M.stock, n = f => A.filter(f).length, old = n(c => c.days > 90), hold = n(held);
  $('lead').textContent = `${A.length} xe còn tồn, ${old} xe đã nằm kho trên 90 ngày`;
  const moto = n(c => c.fam === 'Django');
  $('lead2').textContent = 'Xe còn tồn là xe chưa ghi tên khách trong Google Sheet.' + (moto ? ` Số này gồm ${moto} xe máy Peugeot Django.` : '');
  $('kpi').innerHTML = [['Còn tồn', A.length, {}], ['Sẵn kho', n(c => c.state === 'Sẵn kho'), { state: 'Sẵn kho' }], ['Đang vận chuyển, chưa về', n(c => c.state !== 'Sẵn kho'), { state: '-' }], ['Trên 90 ngày', old, { age: '90+' }, 'bad'], ['Đang giữ cho khách', hold, { st: 'giu' }]]
    .map(k => `<button class="${k[3] || ''}" data-go='${JSON.stringify(k[2])}'><b>${k[1]}</b><span>${k[0]}</span></button>`).join('');
  const U = [...UNITS, ...(A.some(c => c.unit === 'Chưa ghi') ? ['Chưa ghi'] : [])];
  const cell = (b, u) => { const k = n(c => (!b || c.brand === b) && (!u || c.unit === u)); return `<td class="n">${k ? `<button class="link" data-go='${JSON.stringify({ brand: b, unit: u })}'>${k}</button>` : '<span class="mute">0</span>'}</td>`; };
  $('matrix').innerHTML = `<thead><tr><th>Thương hiệu</th>${U.map(u => `<th class="n">${u}</th>`).join('')}<th class="n">Tổng</th></tr></thead><tbody>` +
    [...BRANDS, ''].map(b => `<tr><th>${b || 'Tổng'}</th>${[...U, ''].map(u => cell(b, u)).join('')}</tr>`).join('') + '</tbody>';
  const fl = n(c => c.kind === 'Fleet'), xk = n(c => c.kind === 'XKT');
  $('mnote').textContent = fl + xk ? `BMW - MINI gồm ${fl} xe phân loại Fleet và ${xk} xe XKT theo tab BMW.` : '';
  const G = AGES.map(a => n(c => inAge(c, a[0]))), mx = Math.max(...G, 1);
  $('ages').innerHTML = AGES.map((a, i) => `<button class="bar" data-go='{"age":"${a[0]}"}'><span>${a[1]}</span><span><i class="${a[2] > 90 ? 'hot' : a[2] < 0 ? 'un' : ''}" style="width:${G[i] / mx * 100}%"></i></span><b>${G[i]}</b></button>`).join('');
  const fm = Object.entries(count(A, c => c.fam)).sort((a, b) => b[1] - a[1]), m0 = fm.length ? fm[0][1] : 1;
  $('models').innerHTML = fm.map(([f, k]) => { const C = Object.entries(count(A.filter(c => c.fam === f), c => c.color)).sort((a, b) => b[1] - a[1]);
    return `<button class="bar" data-go="${E(JSON.stringify({ fam: f }))}" title="${E(C.map(x => x[0] + ' ' + x[1]).join(', '))}"><span>${E(f)}</span><span><i style="width:${k / m0 * 100}%">${C.map(x => `<u style="flex:${x[1]};background:${SW[x[0]] || '#999'}"></u>`).join('')}</i></span><b>${k}</b></button>`; }).join('');
}

/* ---------- Danh sách ---------- */
function options() {
  const set = (id, vals, all) => { const cur = st.f[id.slice(2)]; if (cur && !vals.some(v => (v[0] ?? v) === cur)) vals = [...vals, cur]; $(id).innerHTML = `<option value="">${all}</option>` + vals.map(v => Array.isArray(v) ? `<option value="${E(v[0])}">${E(v[1])}</option>` : `<option>${E(v)}</option>`).join(''); $(id).value = cur; };
  const u = f => [...new Set(M.cars.map(f).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'vi', { numeric: true }));
  set('f-brand', BRANDS, 'Tất cả'); set('f-unit', [...UNITS, 'Chưa ghi'], 'Tất cả'); set('f-fam', u(c => (!st.f.brand || c.brand === st.f.brand) && c.fam), 'Tất cả');
  set('f-color', u(c => c.color), 'Tất cả'); set('f-year', u(c => c.year).reverse(), 'Tất cả');
  set('f-state', ['Sẵn kho', 'Đang vận chuyển', 'Chưa về showroom', ['-', 'Tất cả xe chưa về']], 'Tất cả');
  set('f-age', [...AGES.map(a => [a[0], a[1]]), ['90+', 'Trên 90 ngày']], 'Tất cả');
  for (const k of ['st', 'kind', 'sort']) $('f-' + k).value = st.f[k];
  if ($('q').value !== st.f.q) $('q').value = st.f.q;
}
function filter() {
  const f = st.f, W = fold(f.q).split(' ').filter(Boolean);
  const A = (f.st === 'ban' || f.st === 'all' ? M.cars : M.stock).filter(c =>
    (f.st !== 'ban' || !c.free) && (f.st !== 'giu' || held(c)) && (f.st !== 'trong' || !held(c)) &&
    (!f.brand || c.brand === f.brand) && (!f.unit || c.unit === f.unit) && (!f.fam || c.fam === f.fam) && (!f.color || c.color === f.color) &&
    (!f.state || (f.state === '-' ? c.state !== 'Sẵn kho' : c.state === f.state)) && (!f.year || c.year === f.year) && (!f.age || inAge(c, f.age)) &&
    (!f.kind || (f.kind === '-' ? !c.kind : c.kind === f.kind)) &&
    (!W.length || (t => W.every(w => t.includes(w)))(c.txt || (c.txt = fold([c.vin, c.engine, c.model, c.cname, c.code, c.cust, c.order, c.unit, c.dest, c.place, c.snote].join(' ')))) ));
  const by = (a, b) => a.localeCompare(b, 'vi', { numeric: true });
  A.sort(f.sort === 'model' ? (a, b) => by(a.model, b.model) || by(a.color, b.color) : f.sort === 'unit' ? (a, b) => by(a.unit, b.unit) || by(a.model, b.model) : (a, b) => (b.days ?? -1) - (a.days ?? -1));
  return A;
}
function groups(A) {
  const g = new Map();
  for (const c of A) { const k = fold(c.model) + '|' + c.code; const o = g.get(k) || g.set(k, { model: c.model, cname: c.cname, code: c.code, color: c.color, brand: c.brand, n: {}, ready: 0, t: 0 }).get(k); o.n[c.unit] = (o.n[c.unit] || 0) + 1; o.t++; if (c.state === 'Sẵn kho') o.ready++; }
  return [...g.values()].sort((a, b) => a.model.localeCompare(b.model, 'vi', { numeric: true }) || b.t - a.t);
}
const status = c => c.free ? (h => h ? `<span class="tag warn">Giữ: ${E(h.by)}</span>` : '<span class="tag">Còn tồn</span>')(held(c)) : E(c.cust) || '<span class="mute">Đã có khách</span>';
function cars() {
  list = filter(); const N = 50, g = st.mode === 'group';
  $('m-list').setAttribute('aria-pressed', !g); $('m-group').setAttribute('aria-pressed', g);
  const T = $('cars'); T.className = g ? '' : 'stack';
  if (g) {
    const G = groups(list), U = [...UNITS, 'Chưa ghi'].filter(u => list.some(c => c.unit === u));
    $('count').textContent = `${list.length} xe, ${G.length} tổ hợp dòng xe và màu`; $('pager').hidden = true;
    T.innerHTML = `<thead><tr><th>Loại xe</th><th>Màu</th>${U.map(u => `<th class="n">${u}</th>`).join('')}<th class="n">Tổng</th><th class="n">Sẵn kho</th></tr></thead><tbody>` + G.map(o => `<tr data-m="${E(o.model + ' ' + o.code)}"><td>${E(o.model)}</td><td>${sw(o.color)}${E(o.cname)} <span class="mute">${E(o.code)}</span></td>${U.map(u => `<td class="n">${o.n[u] || '<span class="mute">0</span>'}</td>`).join('')}<td class="n"><b>${o.t}</b></td><td class="n">${o.ready}</td></tr>`).join('') + '</tbody>';
  } else {
    const P = Math.max(1, Math.ceil(list.length / N)); st.page = Math.min(st.page, P - 1);
    $('count').textContent = list.length ? `${list.length} xe` : 'Không có xe nào khớp bộ lọc';
    T.innerHTML = '<thead><tr><th>Loại xe</th><th>Số khung</th><th>Màu</th><th>Năm</th><th>Showroom</th><th>Vị trí</th><th>Tuổi tồn</th><th>Tình trạng</th></tr></thead><tbody>' + list.slice(st.page * N, st.page * N + N).map(c =>
      `<tr data-vin="${E(c.vin)}"><td>${E(c.model)}${c.kind ? ` <span class="tag">${c.kind}</span>` : ''}${c.flag ? ' <span class="tag warn">Cần kiểm tra</span>' : ''}</td><td class="vin"><button class="link">${E(c.vin)}</button></td><td>${sw(c.color)}${E(c.cname)} <span class="mute">${E(c.code)}</span></td><td>${E(c.year)}</td><td>${E(c.unit)}</td><td>${c.state}${c.state === 'Chưa về showroom' && c.dest ? `<br><span class="mute">${E(c.dest)}</span>` : ''}</td><td>${c.days == null ? '<span class="mute">Chưa rõ</span>' : c.days > 90 ? `<span class="tag warn">${c.days} ngày</span>` : c.days + ' ngày'}</td><td>${status(c)}</td></tr>`).join('') + '</tbody>';
    $('pager').hidden = P < 2; $('pno').textContent = `Trang ${st.page + 1}/${P}`; $('prev').disabled = !st.page; $('next').disabled = st.page >= P - 1;
  }
}

/* ---------- Hợp đồng, đối chiếu ---------- */
function contracts() {
  $('wlead').textContent = `${M.wait.length} hợp đồng đang chờ xe`;
  const U = UNITS.filter(u => M.wait.some(h => h.unit === u));
  $('w-unit').innerHTML = '<option value="">Tất cả</option>' + U.map(u => `<option>${u}</option>`).join(''); $('w-unit').value = st.wunit;
  $('wait').innerHTML = '<thead><tr><th>Khách hàng</th><th>Xe đặt</th><th>Hợp đồng</th><th>Xe tồn có thể ghép</th></tr></thead><tbody>' + M.wait.filter(h => !st.wunit || h.unit === st.wunit).map(h => {
    const C = (h.match || []).map(v => M.by.get(v)).filter(c => c && c.free && !held(c)).sort((a, b) => (b.unit === h.unit) - (a.unit === h.unit) || (b.days ?? -1) - (a.days ?? -1));
    return `<tr><td>${E(h.cust)}${h.sale ? `<br><span class="mute">TVBH ${E(h.sale)}</span>` : ''}</td><td>${E(h.model) || '<span class="mute">Chưa ghi loại xe</span>'}<br>${h.cname || h.code ? sw(h.color) + E(h.cname) + ' ' + E(h.code) : ''}</td><td>${E(h.unit)}${h.no ? '<br>' + E(h.no) : ''}${h.date ? '<br>' + dmy(h.date) : ''}<br><span class="mute">${E(h.src)}${h.note ? '. ' + E(h.note) : ''}</span></td><td>${C.length ? `<details><summary>${C.length} xe, ${C.filter(c => c.unit === h.unit).length} tại ${E(h.unit)}</summary>${C.map(c => `<div><button class="link vin" data-vin="${E(c.vin)}">${E(c.vin)}</button> ${E(c.unit)}, ${c.days == null ? c.state.toLowerCase() : c.days + ' ngày'}</div>`).join('')}</details>` : '<span class="mute">Chưa có xe phù hợp</span>'}</td></tr>`; }).join('') + '</tbody>';
}
function checks() {
  $('ilead').textContent = `${new Set(M.issues.map(i => i.vin)).size} xe và ${M.diff.length} dòng tổng hợp cần kiểm tra`;
  const t = M.tk, r = b => M.stock.filter(c => c.brand === b).length;
  $('dhead').textContent = 'Bảng tổng hợp lệch với danh sách chi tiết' + (t ? ` (TK Kia ${t.KIA}, web ${r('KIA')}; TK Mazda ${t.MAZDA}, web ${r('MAZDA')})` : '');
  $('diff').innerHTML = '<thead><tr><th>Loại xe</th><th>Mã màu</th><th>Showroom</th><th class="n">Chi tiết</th><th class="n">Bảng TK</th></tr></thead><tbody>' + M.diff.map(d => `<tr><td>${E(d.model)}</td><td>${E(d.code)}</td><td>${E(d.unit)}</td><td class="n"><b>${d.real}</b></td><td class="n">${d.tk}</td></tr>`).join('') + '</tbody>';
  $('iss').innerHTML = '<thead><tr><th>Vấn đề</th><th>Xe</th><th>Chi tiết</th></tr></thead><tbody>' + M.issues.slice().sort((a, b) => a.type.localeCompare(b.type, 'vi')).map(i => `<tr><td>${E(i.type)}</td><td><button class="link vin" data-vin="${E(i.vin)}">${E(i.vin)}</button><br>${E(i.model)}</td><td style="min-width:220px">${E(i.text)}</td></tr>`).join('') + '</tbody>';
}

/* ---------- Chi tiết và giữ xe ---------- */
function open(vin, draft) {
  const c = M.by.get(vin); if (!c) return; st.open = vin;
  const h = holds[vin] || {};
  $('d-t').textContent = c.model;
  $('d-dl').innerHTML = [['Số khung', c.vin], ['Số máy', c.engine], ['Màu', [c.cname, c.code].filter(Boolean).join(' ')], ['Nội thất', c.inner], ['Năm sản xuất', c.year], ['Showroom', c.unit], ['Nơi đến', c.dest], ['Vị trí', c.state], ['Vị trí kho', c.place], ['Ngày nhận xe', c.recv ? `${dmy(new Date(c.recv + 'T00:00'))}${c.free ? ` (${c.days} ngày)` : ''}` : ''], ['Đơn hàng', c.order], ['Kế hoạch giao', c.plan], ['Khách hàng', c.cust || (c.free ? '' : 'Đã có khách')], ['Ghi chú gốc', c.snote], ['Nguồn', c.src], ['Cần kiểm tra', M.issues.filter(i => i.vin === vin).map(i => i.text).join(' ')]]
    .filter(x => x[1]).map(x => `<dt>${x[0]}</dt><dd>${E(x[1])}</dd>`).join('');
  const own = me.role !== 'nv' || !me.unit || c.unit === me.unit, other = h.by && !h.mine;
  const d = draft || { to: h.to || later(3), for: h.for, note: h.note };
  for (const k of ['to', 'for', 'note']) $('h-' + k).value = d[k] || '';
  $('hold').hidden = !c.free; $('h-free').hidden = !h.can;
  $('h-who').textContent = h.by ? `${h.by}${h.unit ? ', ' + h.unit : ''} đang giữ đến hết ${h.to.split('-').reverse().join('/')}.${other && h.for ? ' Khách: ' + h.for + '.' : ''}${other && h.note ? ' ' + h.note : ''}` : own ? `Xe sẽ được giữ dưới tên ${me.name}.` : 'Xe thuộc showroom khác, vui lòng nhờ TP/PP giữ xe.';
  $('h-fields').hidden = $('h-save').hidden = !!other || !own; $('h-msg').textContent = '';
  if (!$('dlg').open) $('dlg').showModal();
}
const later = n => { const d = new Date(); d.setDate(d.getDate() + n); return iso(d); };
async function act(fn, args, msg) {
  const vin = st.open; $('h-save').disabled = $('h-free').disabled = true; $('h-msg').textContent = 'Đang lưu…';
  try { await rpc(fn, args); await load(); if (st.open === vin) { open(vin); $('h-msg').textContent = msg; } }
  catch (e) { $('h-msg').textContent = e.message + '.'; load().catch(() => {}); }
  finally { $('h-save').disabled = $('h-free').disabled = false; }
}
$('hold').onsubmit = e => { e.preventDefault(); if (!$('h-to').value) { $('h-msg').textContent = 'Vui lòng chọn ngày giữ đến.'; return; } act('tk_hold', { p_vin: st.open, p_until: $('h-to').value, p_cust: $('h-for').value.trim(), p_note: $('h-note').value.trim() }, 'Đã giữ xe.'); };
$('h-free').onclick = () => act('tk_release', { p_vin: st.open }, 'Đã bỏ giữ xe.');
$('d-x').onclick = () => $('dlg').close(); $('dlg').onclose = () => { st.open = ''; };

/* ---------- Tài khoản ---------- */
const boxes = (id, on, only) => { $(id).innerHTML = '<legend>Thương hiệu phụ trách</legend>' + BRANDS.filter(b => !only || !only.length || only.includes(b)).map((b, i) => `<label><input type="checkbox" id="${id}-${i}" value="${b}" ${on.includes(b) ? 'checked' : ''}>${b}</label>`).join(''); };
const picked = id => [...$(id).querySelectorAll('input:checked')].map(x => x.value);
const unitOpts = (all, only) => (all ? '<option value="">Tất cả showroom</option>' : '') + UNITS.filter(u => !only || u === only).map(u => `<option>${u}</option>`).join('');
let cur = null;
async function accounts() {
  $('unote').textContent = me.role === 'admin' ? 'Admin quản lý mọi tài khoản. Không tick thương hiệu nào nghĩa là xem tất cả thương hiệu.' : 'TP/PP duyệt và quản lý nhân sự bán hàng trong showroom và thương hiệu của mình.';
  drawUsers();
  try { users = await rpc('tk_users_list'); drawUsers(); } catch (e) { $('ulead').textContent = e.message; }
}
function drawUsers() {
  const w = fold($('uq').value), s = $('us').value, n = users.filter(u => u.status === 'cho').length;
  $('ulead').textContent = `${users.length} tài khoản` + (n ? `, ${n} đang chờ duyệt` : '');
  $('users').innerHTML = '<thead><tr><th>Họ tên</th><th>Cấp</th><th>Showroom</th><th>Thương hiệu</th><th>Trạng thái</th><th></th></tr></thead><tbody>' + users.filter(u => (!s || u.status === s) && fold(u.name + ' ' + u.username).includes(w)).map(u =>
    `<tr><td>${E(u.name)}<br><span class="mute">${E(u.username)}</span></td><td>${ROLE[u.role]}</td><td>${E(u.unit) || 'Tất cả'}</td><td>${u.role === 'admin' || !u.brands.length ? 'Tất cả' : E(u.brands.join(', '))}</td><td><span class="tag ${u.status === 'ok' ? '' : 'warn'}">${STAT[u.status]}</span></td><td>${me.role === 'admin' || u.can || u.status === 'cho' ? `<button data-user="${E(u.id)}">${u.status === 'cho' ? 'Duyệt' : 'Sửa'}</button>` : ''}</td></tr>`).join('') + '</tbody>';
}
$('uq').oninput = $('us').onchange = drawUsers;
function editUser(u) {
  cur = u; const ad = me.role === 'admin';
  $('u-t').textContent = u ? (u.status === 'cho' ? 'Duyệt tài khoản' : 'Sửa tài khoản') : 'Tạo tài khoản';
  $('u-unit').innerHTML = unitOpts(ad, me.unit); $('u-role').querySelectorAll('option').forEach(o => o.hidden = o.disabled = !ad && o.value !== 'nv');
  $('u-name').value = u ? u.name : ''; $('u-user').value = u ? u.username : ''; $('u-user').disabled = !!u; $('u-pass').value = ''; $('u-passb').hidden = !!u;
  $('u-role').value = u ? u.role : 'nv'; $('u-unit').value = u ? u.unit : me.unit || UNITS[0]; boxes('u-brands', u ? u.brands : [], me.brands);
  $('u-stb').hidden = !u; $('u-status').value = u && u.status !== 'cho' ? u.status : 'ok'; $('u-save').textContent = u && u.status === 'cho' ? 'Duyệt và lưu' : 'Lưu';
  $('u-reset').hidden = $('u-del').hidden = !u || !(ad || u.can) || u.id === me.id; $('u-del').textContent = 'Xóa tài khoản'; $('u-msg').textContent = ''; $('udlg').showModal();
}
$('u-new').onclick = () => editUser(null); $('u-x').onclick = () => $('udlg').close();
const busy = async (msg, btn, f) => { $(btn).disabled = true; $(msg).textContent = 'Đang lưu…'; try { await f(); } catch (e) { $(msg).textContent = e.message + '.'; } finally { $(btn).disabled = false; } };
$('uform').onsubmit = e => { e.preventDefault(); busy('u-msg', 'u-save', async () => {
  const b = { name: $('u-name').value, role: $('u-role').value, unit: $('u-unit').value, brands: picked('u-brands') };
  if (cur) await rpc('tk_user_set', { p_id: cur.id, p_name: b.name, p_role: b.role, p_unit: b.unit, p_brands: b.brands, p_status: $('u-status').value });
  else await api('tk-users', { op: 'create', username: $('u-user').value, password: $('u-pass').value, ...b });
  $('udlg').close(); await accounts(); load().catch(() => {}); }); };
$('u-del').onclick = () => { if ($('u-del').textContent !== 'Bấm lần nữa để xóa hẳn') { $('u-del').textContent = 'Bấm lần nữa để xóa hẳn'; return; } busy('u-msg', 'u-del', async () => { await api('tk-users', { op: 'delete', id: cur.id }); $('udlg').close(); await accounts(); }); };
let pwFor = null;
const pwOpen = u => { pwFor = u; $('p-t').textContent = u ? 'Đặt lại mật khẩu cho ' + u.name : 'Đổi mật khẩu'; $('p-new').value = ''; $('p-msg').textContent = ''; $('pdlg').showModal(); };
$('u-reset').onclick = () => pwOpen(cur); $('b-pass').onclick = () => pwOpen(null); $('p-x').onclick = () => $('pdlg').close();
$('pform').onsubmit = async e => { e.preventDefault(); $('p-msg').textContent = 'Đang lưu…'; try { if (pwFor) await api('tk-users', { op: 'password', id: pwFor.id, password: $('p-new').value }); else { const { error } = await db.auth.updateUser({ password: $('p-new').value }); if (error) throw new Error(/different/i.test(error.message) ? 'Mật khẩu mới phải khác mật khẩu cũ' : 'Chưa đổi được mật khẩu, vui lòng đăng nhập lại rồi thử'); } $('p-new').value = ''; $('p-msg').textContent = 'Đã lưu mật khẩu mới.'; } catch (x) { $('p-msg').textContent = x.message + '.'; } };

/* ---------- Hướng dẫn: mỗi cấp đọc phần của mình; quản lý xem được cả phần của cấp dưới ---------- */
const LEVELS = ['admin', 'tp', 'nv']; let gAs = '';
function guide() {
  const can = LEVELS.slice(LEVELS.indexOf(me.role)); if (!can.includes(gAs)) gAs = me.role;
  $('g-asb').hidden = can.length < 2; $('g-as').innerHTML = can.map(r => `<option value="${r}">${ROLE[r]}</option>`).join(''); $('g-as').value = gAs;
  const G = GUIDE.filter(x => x[0].includes(gAs[0])); $('g-t').textContent = 'Hướng dẫn cho ' + ROLE[gAs];
  $('g-toc').innerHTML = G.map((x, i) => `<button data-g="${i}">${E(x[1])}</button>`).join('');
  const li = L => L.map(s => `<li>${E(s)}</li>`).join('');
  $('g-body').innerHTML = G.map((x, i) => `<article id="g-${i}"><h3>${E(x[1])}</h3>${x[2].length ? `<ol>${li(x[2])}</ol>` : ''}<ul>${li(x[3])}</ul></article>`).join('');
}
$('g-as').onchange = e => { gAs = e.target.value; guide(); };
$('g-toc').onclick = e => { const b = e.target.closest('[data-g]'); if (b) $('g-' + b.dataset.g).scrollIntoView(); };

/* ---------- Điều hướng, bộ lọc ---------- */
const VIEWS = { 'tong-quan': overview, xe: () => { options(); cars(); }, 'hop-dong': contracts, 'doi-chieu': checks, 'tai-khoan': accounts, 'huong-dan': guide };
const view = () => { const v = location.hash.slice(1); return v in VIEWS && (mgr() || v === 'tong-quan' || v === 'xe' || v === 'huong-dan') ? v : 'tong-quan'; };
function render() { const v = view(); for (const k in VIEWS) $('v-' + k).hidden = k !== v; nav(); if (v === 'huong-dan') guide(); else if (M) VIEWS[v](); }
function nav() { const v = view(); document.querySelectorAll('nav a').forEach(a => a.hash === '#' + v ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')); }
addEventListener('hashchange', () => { render(); scrollTo(0, 0); });
function go(f) { st.f = { ...F0, ...f }; st.page = 0; if (view() === 'xe') render(); else location.hash = 'xe'; }
document.addEventListener('click', e => { const g = e.target.closest('[data-go]'), v = e.target.closest('[data-vin]'), m = e.target.closest('[data-m]'), u = e.target.closest('[data-user]'); if (u) return editUser(users.find(x => x.id === u.dataset.user)); if (g) go(JSON.parse(g.dataset.go)); else if (v) open(v.dataset.vin); else if (m) { st.f.q = m.dataset.m; st.mode = 'list'; st.page = 0; render(); } });
$('q').oninput = () => { st.f.q = $('q').value; st.page = 0; if (M) cars(); };
for (const k of ['st', 'brand', 'unit', 'fam', 'color', 'state', 'year', 'age', 'kind', 'sort']) $('f-' + k).onchange = e => { st.f[k] = e.target.value; if (k === 'brand') st.f.fam = ''; st.page = 0; render(); if (k === 'st' && (st.f.st === 'ban' || st.f.st === 'all') && !soldLoaded) { soldLoaded = true; $('count').textContent = 'Đang tải xe đã có khách…'; load().catch(e => { soldLoaded = false; $('count').textContent = e.message; }); } };
$('w-unit').onchange = e => { st.wunit = e.target.value; contracts(); };
$('clear').onclick = () => go({});
$('m-list').onclick = () => { st.mode = 'list'; cars(); }; $('m-group').onclick = () => { st.mode = 'group'; cars(); };
$('prev').onclick = () => { st.page--; cars(); $('count').scrollIntoView(); }; $('next').onclick = () => { st.page++; cars(); $('count').scrollIntoView(); };

/* ---------- Xuất Excel ---------- */
const lib = () => self.XLSX ? Promise.resolve() : new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'vendor/xlsx.full.min.js'; s.onload = ok; s.onerror = no; document.head.append(s); });
$('xls').onclick = async () => {
  $('xmsg').textContent = 'Đang tạo file…';
  try {
    await lib(); const wb = XLSX.utils.book_new(), U = [...UNITS, 'Chưa ghi'];
    const add = (rows, w, n) => { const s = XLSX.utils.aoa_to_sheet(rows); s['!cols'] = w.map(x => ({ wch: x })); XLSX.utils.book_append_sheet(wb, s, n); };
    add([['Thương hiệu', 'Loại xe', 'Số khung', 'Số máy', 'Màu', 'Mã màu', 'Năm SX', 'Showroom', 'Vị trí', 'Vị trí kho', 'Ngày nhận', 'Tuổi tồn (ngày)', 'Khách hàng', 'TVBH giữ xe', 'Giữ đến', 'Ghi chú gốc'], ...list.map(c => { const h = held(c) || {}; return [c.brand, c.model, c.vin, c.engine, c.cname, c.code, +c.year || c.year, c.unit, c.state, c.place || c.dest, c.recv ? dmy(new Date(c.recv + 'T00:00')) : '', c.days ?? '', c.cust, h.by || '', h.to ? h.to.split('-').reverse().join('/') : '', c.snote]; })], [13, 44, 20, 20, 14, 9, 8, 12, 17, 24, 12, 14, 26, 20, 12, 30], 'Danh sách xe');
    add([['Loại xe', 'Màu', 'Mã màu', ...U, 'Tổng', 'Sẵn kho'], ...groups(list).map(o => [o.model, o.cname, o.code, ...U.map(u => o.n[u] || 0), o.t, o.ready])], [44, 14, 9, 11, 11, 11, 11, 11, 8, 9], 'Gộp dòng xe màu');
    XLSX.writeFile(wb, `Ton kho xe ${todayS()}.xlsx`);
    $('xmsg').textContent = 'Đã xuất danh sách đang lọc.';
  } catch (e) { $('xmsg').textContent = 'Chưa xuất được file.'; }
};

/* ---------- Nguồn dữ liệu ---------- */
function build(r) {
  const t0 = new Date(todayS() + 'T00:00');
  for (const c of r.cars) if (c.recv) c.days = Math.max(0, Math.round((t0 - new Date(c.recv + 'T00:00')) / 864e5));
  for (const c of r.cars) for (const k of ['model', 'engine', 'cname', 'code', 'color', 'year', 'state', 'dest', 'place', 'order', 'plan', 'snote', 'inner', 'kind', 'fam', 'cust']) c[k] = c[k] || '';
  const stock = r.cars.filter(c => c.free);
  return { cars: r.cars, stock, by: new Map(r.cars.map(c => [c.vin, c])), wait: r.wait.map(h => ({ ...h, date: h.date ? new Date(h.date + 'T00:00') : null })), issues: r.checks.filter(x => x.kind === 'xe'), diff: r.checks.filter(x => x.kind === 'tk'), tk: r.sync && r.sync.tk };
}
const clock = s => { const d = new Date(s); return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')} ngày ${dmy(d)}`; };
async function load() {
  const r = await rpc('tk_data', { p_sold: soldLoaded && mgr() });
  holds = Object.fromEntries(r.holds.map(h => [h.vin, h])); M = build(r); $('pend').textContent = r.pending ? ` (${r.pending})` : '';
  const s = r.sync || {}; $('src').textContent = s.at ? `Số liệu Google Sheets lúc ${clock(s.at)}.` + (s.err ? ` Lần cập nhật ${clock(s.err_at)} bị lỗi${mgr() ? ': ' + s.err : ''}.` : '') : 'Chưa có số liệu.';
  if (view() !== 'tai-khoan' && view() !== 'huong-dan') render(); else nav();
}
$('reload').onclick = async () => { if (loading) return; loading = true; $('reload').disabled = true; $('src').textContent = 'Đang lấy số liệu mới từ Google Sheets…'; try { await api('tk-sync', {}); await load(); } catch (e) { await load().catch(() => {}); $('src').textContent = e.message + '.'; } finally { loading = false; $('reload').disabled = false; } };
const poll = () => { if (me && !document.hidden && !$('dlg').open) load().catch(() => {}); };
setInterval(poll, 300000); let seen = Date.now(); document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - seen > 60000) poll(); seen = Date.now(); });

/* ---------- Đăng nhập, đăng ký ---------- */
const mail = u => u.trim().toLowerCase() + '@tonkho.example.com', gate = (t, bad) => { $('g-msg').textContent = t || ''; $('g-msg').className = bad ? 'err' : ''; };
let setup = false;
function pane(reg) { $('f-login').hidden = reg; $('f-reg').hidden = !reg; gate(''); if (reg) { $('r-codeb').hidden = !setup; $('r-unitb').hidden = $('r-brands').hidden = $('to-login').hidden = setup; $('r-go').textContent = setup ? 'Tạo tài khoản Admin' : 'Gửi đăng ký'; } }
$('r-unit').innerHTML = '<option value="">Chọn showroom</option>' + unitOpts(false); boxes('r-brands', []);
$('to-reg').onclick = () => pane(true); $('to-login').onclick = () => pane(false);
async function enter() {
  const w = await rpc('tk_whoami');
  if (!w || w.status !== 'ok') { await db.auth.signOut({ scope: 'local' }); gate(!w ? 'Tài khoản không còn tồn tại.' : w.status === 'cho' ? 'Tài khoản đang chờ TP/PP hoặc Admin duyệt.' : 'Tài khoản đã bị khóa, vui lòng liên hệ Admin.', true); return; }
  me = w; $('who').textContent = `${me.name}, ${ROLE[me.role]}${me.unit ? ', ' + me.unit : ''}`;
  document.querySelectorAll('.mgr').forEach(x => { x.hidden = !mgr(); if (x.tagName === 'OPTION') x.disabled = !mgr(); }); $('reload').hidden = $('xls').hidden = !mgr();
  $('gate').hidden = true; $('app').hidden = false; render(); await load().catch(e => { $('src').textContent = e.message + '.'; });
}
$('f-login').onsubmit = async e => { e.preventDefault(); gate('Đang đăng nhập…'); try { const { error } = await db.auth.signInWithPassword({ email: mail($('l-user').value), password: $('l-pass').value }); if (error) throw new Error(error.status === 400 ? 'Tên đăng nhập hoặc mật khẩu không đúng' : 'Chưa đăng nhập được, vui lòng thử lại'); $('l-pass').value = ''; await enter(); } catch (x) { gate(x.message + '.', true); } };
$('f-reg').onsubmit = async e => { e.preventDefault(); gate('Đang gửi…'); try { await api('tk-users', { op: setup ? 'setup' : 'register', name: $('r-name').value, username: $('r-user').value, password: $('r-pass').value, unit: $('r-unit').value, brands: picked('r-brands'), code: $('r-code').value }); const was = setup, u = $('r-user').value; setup = false; $('f-reg').reset(); pane(false); $('l-user').value = u; gate(was ? 'Đã tạo tài khoản Admin. Anh/chị đăng nhập để bắt đầu.' : 'Đã gửi đăng ký. Anh/chị đăng nhập được sau khi TP/PP hoặc Admin duyệt.'); } catch (x) { gate(x.message + '.', true); } };
$('logout').onclick = async () => { await db.auth.signOut({ scope: 'local' }); location.reload(); };
db.auth.onAuthStateChange(ev => { if (ev === 'SIGNED_OUT' && me) location.reload(); });
(async () => {
  const { data } = await db.auth.getSession();
  if (data.session) { gate('Đang mở…'); try { await enter(); } catch (e) { gate(e.message + '.', true); } return; }
  try { setup = (await api('tk-users', { op: 'state' })).setup; if (setup) pane(true); } catch {}
})();
}
