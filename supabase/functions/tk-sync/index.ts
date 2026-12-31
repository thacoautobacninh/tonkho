// tk-sync: đọc Google Sheets (chỉ đọc), tính tồn, ghi vào Supabase. Gọi theo lịch (x-tk-key) hoặc bởi Admin, TP/PP.
import { createClient } from 'jsr:@supabase/supabase-js@2';
import { build, csv, pack, TABS } from './model.js';
const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
const cors = { 'Access-Control-Allow-Origin': 'https://thacoautobacninh.github.io', 'Access-Control-Allow-Headers': 'authorization, content-type, apikey, x-client-info' };
const out = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, 'content-type': 'application/json' } });
const cfg = async (k: string) => (await db.from('tk_cfg').select('v').eq('k', k).maybeSingle()).data?.v;
Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const src = await cfg('source');
  if (!src || req.headers.get('x-tk-key') !== src.key) {
    const { data } = await db.auth.getUser((req.headers.get('authorization') ?? '').replace(/^Bearer /i, ''));
    const { data: u } = data.user ? await db.from('tk_users').select('role').eq('id', data.user.id).eq('status', 'ok').maybeSingle() : { data: null };
    if (!u || u.role === 'nv') return out({ error: 'Không có quyền' }, 403);
    const s = await cfg('sync'); if (s?.at && Date.now() - +new Date(s.at) < 60000) return out({ ok: true, fresh: true });
  }
  try {
    const raw: Record<string, string[][]> = {}, Q = [...TABS];
    await Promise.all([1, 2, 3, 4].map(async () => { for (let t; (t = Q.shift());) {
      const r = await fetch(`https://docs.google.com/spreadsheets/d/${src.sheet}/export?format=csv&gid=${t.gid}`, { signal: AbortSignal.timeout(40000) });
      if (!r.ok || !(r.headers.get('content-type') ?? '').includes('csv')) { await r.body?.cancel(); throw new Error(`Không đọc được tab "${t.tab}" (${r.status}). Có thể file đã đổi quyền chia sẻ`); }
      raw[t.tab] = csv(await r.text());
    } }));
    const m = build(raw), { error } = await db.rpc('tk_ingest', { p: pack(m) });
    if (error) throw new Error(error.message);
    return out({ ok: true, cars: m.cars.length, stock: m.stock.length, wait: m.wait.length, issues: m.issues.length, diff: m.diff.length });
  } catch (e) {
    const msg = (e as Error).message; console.error(msg);
    const s = await cfg('sync') ?? {}; await db.from('tk_cfg').upsert({ k: 'sync', v: { ...s, err: msg, err_at: new Date().toISOString() } });
    return out({ error: msg }, 502);
  }
});
