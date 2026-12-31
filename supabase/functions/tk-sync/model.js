// Cấu trúc các tab nguồn và cách tính tồn.
// head: [dòng tiêu đề, cột số khung] để phát hiện khi bố cục tab bị đổi
const TABS = [
  { tab: 'KIA BG', gid: 431147260, kind: 'car', brand: 'KIA', unit: 'Bắc Giang', head: [1, 4] },
  { tab: 'KIA LS', gid: 1385489916, kind: 'car', brand: 'KIA', unit: 'Lạng Sơn', head: [0, 4] },
  { tab: 'KIA CB', gid: 107228742, kind: 'car', brand: 'KIA', unit: 'Cao Bằng', head: [0, 4] },
  { tab: 'MAZDA BG', gid: 1877852389, kind: 'car', brand: 'MAZDA', unit: 'Bắc Giang', head: [1, 4] },
  { tab: 'MAZDA BN', gid: 998321731, kind: 'car', brand: 'MAZDA', unit: 'Bắc Ninh', head: [0, 4] },
  { tab: 'MAZDA LS', gid: 883894652, kind: 'car', brand: 'MAZDA', unit: 'Lạng Sơn', head: [1, 4] },
  { tab: 'MAZDA CB', gid: 516512181, kind: 'car', brand: 'MAZDA', unit: 'Cao Bằng', head: [0, 4] },
  { tab: 'PEUGEOT- chuẩn', gid: 1610440210, kind: 'pg', brand: 'PEUGEOT', head: [0, 4] },
  { tab: 'BMW', gid: 1469723625, kind: 'bmw', brand: 'BMW - MINI', head: [1, 5] },
  { tab: 'Trang tính73', gid: 307359660, kind: 'age', head: [6, 4] },
  { tab: 'HĐ TỒN BN', gid: 763229115, kind: 'hd', unit: 'Bắc Ninh', head: [2, 6] },
  { tab: 'HĐ TỒN LS', gid: 1834606140, kind: 'hd', unit: 'Lạng Sơn', head: [1, 9] },
  { tab: 'HĐ TỒN CB', gid: 1401916412, kind: 'hd', unit: 'Cao Bằng', head: [0, 9] },
  { tab: 'TK Kia', gid: 2012661122, kind: 'tk', brand: 'KIA', units: { 'Bắc Giang': [3, 8], 'Lạng Sơn': [9, 14], 'Cao Bằng': [15, 20] } },
  { tab: 'TK Mazda', gid: 865290412, kind: 'tk', brand: 'MAZDA', units: { 'Bắc Giang': [3, 6], 'Lạng Sơn': [7, 10], 'Cao Bằng': [11, 14], 'Bắc Ninh': [15, 18] } },
];
const UNITS = ['Bắc Ninh', 'Bắc Giang', 'Lạng Sơn', 'Cao Bằng'];
const BRANDS = ['KIA', 'MAZDA', 'PEUGEOT', 'BMW - MINI'];
const CODE = { BG: 'Bắc Giang', BN: 'Bắc Ninh', LS: 'Lạng Sơn', CB: 'Cao Bằng' };

const S = x => x == null ? '' : String(x).replace(/\s+/g, ' ').trim();
const fold = s => S(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
// Tab HĐ TỒN BN ghi lẫn tên TVBH, số hợp đồng và ghi chú trong cột C; chỉ nhận chuỗi giống tên người
const STAFF = /^(?!.*(xe|hủy|lấy|xhđ|đổi))\p{L}+( \p{L}+){0,3}$/iu;
const OFF = /^h[uủ]y|đã h[uủ]y|h[uủ]y h[đd]|nợ xấu/i;
const VIN = /^[A-Z0-9]{17}$/;
function date(s) {
  s = S(s);
  let m = /^(\d{1,2})\/(\d{1,2})\/(\d{4}|\d\d)\b/.exec(s);
  if (m) return new Date(+m[3] < 100 ? 2000 + +m[3] : +m[3], m[2] - 1, +m[1]);
  m = /^(\d{4})-(\d\d)-(\d\d)/.exec(s);
  return m ? new Date(+m[1], m[2] - 1, +m[3]) : null;
}
const FAMILY = [['CX-30', /cx-?\s?30/], ['CX-90', /cx-?\s?90/], ['CX-3', /cx-?\s?3/], ['CX-5', /cx-?\s?5/], ['CX-8', /cx-?\s?8/], ['MX-5', /mx-?\s?5/],
  ['Mazda2', /mazda\s?2/], ['Mazda3', /mazda\s?3/], ['Morning', /morning/], ['Soluto', /soluto/], ['Sonet', /sonet/], ['Seltos', /seltos/], ['Carens', /carens/],
  ['Sportage', /sportage/], ['Sorento', /sorento/], ['Carnival', /carnival/], ['K3', /\bk3/], ['K5', /\bk5/]];
const family = n => { n = fold(n); const f = FAMILY.find(x => x[1].test(n)); return f ? f[0] : 'Khác'; };
const trim = n => (/(signature|premium|luxury|deluxe|\bat\b|\bmt\b)/.exec(fold(n)) || [''])[0];
// Hai mẫu xe có thể thay nhau: cùng phiên bản, cùng loại máy; bản đặc biệt trong hợp đồng thì xe tồn cũng phải có
function sameTrim(want, have) {
  const a = fold(want), b = fold(have), t = trim(want);
  if (t && trim(have) !== t) return false;
  for (const w of ['turbo', 'hev', 'sport ']) if ((a + ' ').includes(w) !== (b + ' ').includes(w)) return false;
  for (const w of ['active', 'exclusive', '1.6', '2.5', '3.3']) if (a.includes(w) && !b.includes(w)) return false;
  return true;
}
const COLORS = [['Trắng', /trang|white|okenite|25d|gwp|a4d|kwe/, '#ffffff'], ['Đỏ', /do\b|red|46v|cr5|m6my/, '#c4161c'], ['Đen', /den|black|41w|fsb|ktv/, '#16181d'],
  ['Xanh', /xanh|blue|green|42m/, '#1f5f8b'], ['Xám', /xam|grey|gray|46g|52c|klg/, '#7c8087'], ['Bạc', /bac|silver|m8s/, '#c3c7cc'], ['Nâu', /nau|brown/, '#6d4a34'], ['Vàng', /vang|gold|yellow|47s|\b3v/, '#c99a2e']];
// Màu hai tông ("đỏ - đen", "trắng đen") lấy màu đứng trước
function color(name, code) {
  for (const t of [name, code]) {
    const s = fold(t); let best = null, at = 1e9;
    for (const c of COLORS) { const m = c[1].exec(s); if (m && m.index < at) { at = m.index; best = c[0]; } }
    if (best) return best;
  }
  return 'Khác';
}
// Đơn vị nội bộ được ghi thay tên khách khi điều chuyển xe
function unitOf(s) {
  s = fold(s);
  if (!/^(tra |xe |dl )*(kia|mazda|peugeot|pg|bac ninh|bac giang|lang son|cao bang)/.test(s)) return '';
  if (/bac ninh|bac ning|\bbn\b/.test(s)) return 'Bắc Ninh';
  if (/bac giang|\bbg\b/.test(s)) return 'Bắc Giang';
  if (/lang son|\bls\b|lson/.test(s)) return 'Lạng Sơn';
  if (/cao bang|\bcb\b/.test(s)) return 'Cao Bằng';
  return '';
}

function checkHead(t, rows) {
  if (t.head && !/khung/i.test(S((rows[t.head[0]] || [])[t.head[1]]))) throw new Error(`Bố cục tab "${t.tab}" đã thay đổi (không thấy cột Số khung ở vị trí cũ)`);
}

// raw: { 'tên tab': [[ô, ô, ...], ...] } bắt đầu từ dòng 1 của tab
function build(raw) {
  const age = new Map(), hd = [], tk = [], rows = [];
  for (const t of TABS) {
    const R = raw[t.tab] || [];
    checkHead(t, R);
    R.forEach((r, i) => {
      if (t.kind === 'age') {
        const v = S(r[4]); if (VIN.test(v)) age.set(v, { recv: date(r[11]), place: S(r[18]) || S(r[17]), cust: S(r[22]) });
      } else if (t.kind === 'car') {
        const vin = S(r[4]); if (!VIN.test(vin)) return;
        rows.push({ vin, brand: t.brand, unit: t.unit, tab: t.tab, row: i + 1, order: S(r[0]), plan: S(r[1]), model: S(r[2]), engine: S(r[5]), cname: S(r[6]), code: S(r[7]),
          dest: S(r[9]), state: S(r[10]) === 'OK' ? 'Sẵn kho' : 'Đang vận chuyển', cust: S(r[11]), year: S(r[13]).replace(/\.0$/, ''), snote: [S(r[12]), S(r[14])].filter(Boolean).join(' · '), free: !S(r[11]), fam: family(r[2]) });
      } else if (t.kind === 'pg') {
        const vin = S(r[4]); if (!i || !VIN.test(vin)) return;
        const st = S(r[12]), free = /^(|CĐV|XE DEMO)$/.test(st);
        rows.push({ vin, brand: t.brand, unit: CODE[S(r[14])] || (S(r[9]) in { 'Bắc Ninh': 1, 'Bắc Giang': 1, 'Lạng Sơn': 1, 'Cao Bằng': 1 } ? S(r[9]) : 'Chưa ghi'), tab: t.tab, row: i + 1, order: S(r[0]), plan: '', model: S(r[2]), engine: S(r[5]), cname: S(r[6]), code: S(r[7]),
          dest: S(r[9]), state: S(r[10]) === 'OK' ? 'Sẵn kho' : 'Đang vận chuyển', cust: S(r[11]) || (free ? '' : st), year: S(r[8]).replace(/\.0$/, ''), snote: [st, S(r[13])].filter(Boolean).join(' · '), free, fam: S(r[1]).replace(/\.0$/, '') });
      } else if (t.kind === 'bmw') {
        const vin = S(r[5]); if (i < 2 || !VIN.test(vin)) return;
        const at = S(r[14]);
        rows.push({ vin, brand: t.brand, unit: CODE[S(r[13])] || CODE[at] || 'Chưa ghi', tab: t.tab, row: i + 1, order: S(r[1]), plan: '', model: S(r[3]), engine: S(r[6]), cname: S(r[9]), code: S(r[8]),
          dest: at, state: at === 'BG' || at === 'BN' ? 'Sẵn kho' : 'Chưa về showroom', cust: S(r[21]), year: S(r[7]).replace(/\.0$/, ''), inner: S(r[11]), kind: /fleet/i.test(S(r[18])) ? 'Fleet' : /xkt/i.test(S(r[18]) + S(r[20])) ? 'XKT' : '', snote: [S(r[0]), S(r[18]) && 'Phân loại: ' + S(r[18]), S(r[19]), S(r[20])].filter(Boolean).join(' · '), free: !S(r[21]), fam: S(r[2]) });
      } else if (t.kind === 'hd') {
        if (i < 4) return;
        const BN = t.unit === 'Bắc Ninh', LS = t.unit === 'Lạng Sơn';
        const cust = S(r[BN ? 3 : 5]); if (!cust) return;
        const h7 = S(r[7]), sale7 = STAFF.test(h7), vin7 = BN && VIN.test(h7) ? h7 : '';
        const note = BN ? [sale7 || vin7 ? '' : h7, /^\d*$/.test(S(r[8])) ? '' : S(r[8])].filter(Boolean).join(' ') : LS ? [S(r[11]), S(r[12])].filter(Boolean).join(' ') : S(r[10]);
        hd.push({ unit: t.unit, tab: t.tab, row: i + 1, no: BN ? S(r[0]) : S(r[2]), date: date(BN ? r[1] : r[3]), cust, model: S(r[BN ? 4 : 6]), cname: S(r[BN ? 5 : 7]), code: BN || LS ? '' : S(r[8]),
          vin: S(r[BN ? 6 : 9]) || vin7, sale: BN ? (sale7 && h7) || (STAFF.test(S(r[2])) ? S(r[2]) : '') : LS ? S(r[10]) : '', note: /^\d*(\.0)?$/.test(note) ? '' : note, off: OFF.test(note) });
      } else if (t.kind === 'tk') {
        if (i < 4 || !S(r[0]) || /^tổng/i.test(S(r[0]))) return;
        for (const u in t.units) { let n = 0; const [a, b] = t.units[u]; for (let c = a; c < b; c++) n += +S(r[c]) || 0; tk.push({ brand: t.brand, unit: u, key: fold(r[0]) + '|' + S(r[2]), model: S(r[0]), code: S(r[2]), n }); }
      }
    });
  }

  const byVin = new Map();
  for (const c of rows) { c.color = color(c.cname, c.code); (byVin.get(c.vin) || byVin.set(c.vin, []).get(c.vin)).push(c); }
  const issues = [], cars = [];
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const hdVin = new Map(); for (const h of hd) if (h.vin && !h.off) (hdVin.get(h.vin) || hdVin.set(h.vin, []).get(h.vin)).push(h);
  const where = c => `${c.tab}, dòng ${c.row}`;
  for (const [vin, L] of byVin) {
    const F = L.filter(c => c.free), c = F[0] || L[L.length - 1];
    c.other = L.filter(x => x !== c);
    const a = age.get(vin);
    if (a) { c.recv = a.recv; c.place = a.place; if (a.recv) c.days = Math.max(0, Math.round((today - a.recv) / 864e5)); }
    if (F.length) c.hd = hdVin.get(vin) || [];
    cars.push(c);
    const add = (type, text) => { issues.push({ type, vin, model: c.model, unit: c.unit, brand: c.brand, text }); c.flag = 1; };
    if (F.length > 1) add('Tồn ở hai nơi', 'Chưa có khách ở cả ' + F.map(where).join(' và ') + '. Web chỉ tính một xe.');
    if (F.length) {
      const bad = L.find(x => !x.free && unitOf(x.cust) !== c.unit);
      if (bad) add('Nơi khác ghi đã xuất', `${where(c)} để trống khách, nhưng ${where(bad)} đã ghi khách hoặc đơn vị khác nhận.`);
      if (c.hd.length) add('Đã có hợp đồng', `${where(c)} để trống khách, nhưng số khung nằm trong ${c.hd.map(where).join('; ')}.`);
      else if (a && a.cust && c.kind !== 'Fleet') add('Đã có khách ở báo cáo kho', `${where(c)} để trống khách, nhưng Trang tính73 đã có tên khách.`);
      if (!c.year) add('Thiếu năm sản xuất', `${where(c)} chưa ghi năm sản xuất nên bảng tổng hợp không đếm xe này.`);
    }
    const seen = {};
    for (const x of L) { if (seen[x.tab]) add('Trùng số khung', `Ghi hai lần trong ${x.tab}: dòng ${seen[x.tab]} và ${x.row}.`); seen[x.tab] = x.row; }
  }
  // So bảng TK với đếm chi tiết (đếm theo dòng, như công thức COUNTIFS của bảng)
  const real = {}, sum = {}, name = {};
  for (const c of rows) if (c.free && (c.brand === 'KIA' || c.brand === 'MAZDA')) { const k = c.brand + '~' + c.unit + '~' + fold(c.model) + '|' + c.code; real[k] = (real[k] || 0) + 1; name[k] = c; }
  for (const t of tk) { const k = t.brand + '~' + t.unit + '~' + t.key; sum[k] = (sum[k] || 0) + t.n; name[k] = name[k] || t; }
  const diff = [];
  if (tk.length) for (const k in name) { const r = real[k] || 0, t = sum[k] || 0; if (r !== t) diff.push({ brand: name[k].brand, unit: name[k].unit, model: name[k].model, code: name[k].code, real: r, tk: t }); }

  const stock = cars.filter(c => c.free);
  const wait = hd.filter(h => !h.vin && !h.off).map(h => {
    const f = family(h.model), k = color(h.cname, h.code);
    return { ...h, fam: f, color: k, match: stock.filter(c => c.fam === f && c.color === k && sameTrim(h.model, c.model)).map(c => c.vin) };
  });
  const tkTotal = {}; for (const t of tk) tkTotal[t.brand] = (tkTotal[t.brand] || 0) + t.n;
  return { cars, stock, wait, issues, diff, tkTotal, by: new Map(cars.map(c => [c.vin, c])) };
}

const iso = d => d ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` : '';
// Gói kết quả để ghi vào cơ sở dữ liệu. Tên khách nằm cột riêng để máy chủ che theo quyền.
function pack(m) {
  const clean = o => { for (const k in o) if (o[k] === '' || o[k] == null) delete o[k]; return o; };
  const src = c => `${c.tab}, dòng ${c.row}`;
  const kia = ['Morning', 'Soluto', 'Sonet', 'Seltos', 'Carens', 'Sportage', 'Sorento', 'Carnival', 'K3', 'K5'];
  return {
    cars: m.cars.map(c => ({ vin: c.vin, brand: c.brand, unit: c.unit, free: c.free, cust: c.cust,
      d: clean({ model: c.model, engine: c.engine, cname: c.cname, code: c.code, color: c.color, year: c.year, state: c.state, dest: c.dest, place: c.place, recv: iso(c.recv), order: c.order, plan: c.plan, snote: c.snote, inner: c.inner, kind: c.kind, fam: c.fam, src: [c, ...c.other].map(src).join('; '), flag: c.flag }) })),
    wait: m.wait.map(h => ({ unit: h.unit, cust: h.cust, brand: h.fam === 'Khác' ? '' : kia.includes(h.fam) ? 'KIA' : 'MAZDA',
      d: clean({ no: h.no, date: iso(h.date), model: h.model, cname: h.cname, code: h.code, color: h.color, sale: h.sale, note: h.note, src: src(h), match: h.match }) })),
    checks: [...m.issues.map(i => ({ kind: 'xe', unit: i.unit, brand: i.brand, d: { type: i.type, vin: i.vin, model: i.model, text: i.text } })),
      ...m.diff.map(x => ({ kind: 'tk', unit: x.unit, brand: x.brand, d: { model: x.model, code: x.code, real: x.real, tk: x.tk } }))],
    tk: m.tkTotal,
  };
}
function csv(s) {
  const R = []; let r = [], c = '', q = false;
  for (let i = 0; i < s.length; i++) {
    const x = s[i];
    if (q) { if (x !== '"') c += x; else if (s[i + 1] === '"') { c += '"'; i++; } else q = false; }
    else if (x === '"') q = true;
    else if (x === ',') { r.push(c); c = ''; }
    else if (x === '\n') { r.push(c); R.push(r); r = []; c = ''; }
    else if (x !== '\r') c += x;
  }
  if (c || r.length) { r.push(c); R.push(r); }
  return R;
}
export { build, csv, pack, TABS };
