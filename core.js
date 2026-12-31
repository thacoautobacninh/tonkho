// Hằng số và hàm dùng chung
const SB = { url: 'https://mattzetjywavmzfxsibg.supabase.co', key: 'sb_publishable_Kmr6XxZzRG9rXGx41Rk3bg_K8342PPf' }; // khóa công khai
const UNITS = ['Bắc Ninh', 'Bắc Giang', 'Lạng Sơn', 'Cao Bằng'];
const BRANDS = ['KIA', 'MAZDA', 'PEUGEOT', 'BMW - MINI'];
const S = x => x == null ? '' : String(x).replace(/\s+/g, ' ').trim();
const fold = s => S(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
const COLORS = [['Trắng', /trang|white|okenite|25d|gwp|a4d|kwe/, '#ffffff'], ['Đỏ', /do\b|red|46v|cr5|m6my/, '#c4161c'], ['Đen', /den|black|41w|fsb|ktv/, '#16181d'],
  ['Xanh', /xanh|blue|green|42m/, '#1f5f8b'], ['Xám', /xam|grey|gray|46g|52c|klg/, '#7c8087'], ['Bạc', /bac|silver|m8s/, '#c3c7cc'], ['Nâu', /nau|brown/, '#6d4a34'], ['Vàng', /vang|gold|yellow|47s|\b3v/, '#c99a2e']];
