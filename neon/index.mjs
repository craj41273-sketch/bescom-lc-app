import { Pool } from 'pg';

const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 5 });
pool.on('error', () => {}); // idle clients reclaimed by Neon's pooler

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Content-Type': 'application/json; charset=utf-8',
};

const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: CORS });
const val = (v) => String(v ?? '').trim();

function nowIST() {
  const d = new Date(Date.now() + 330 * 60000);
  const dd = String(d.getUTCDate()).padStart(2, '0');
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  const yyyy = d.getUTCFullYear();
  const h = d.getUTCHours();
  return `${dd}/${mm}/${yyyy}, ${String(h % 12 || 12).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
}

const SEED_OPS = [
  ['Ravi Kumar', 'BES-10482', 'BESCOM', '1310E0574 — MELUR_66'],
  ['Anjina Reddy', 'BES-10491', 'BESCOM', '1310E0574 — MELUR_66'],
  ['Narayanaswamachari G.R', 'BES-10503', 'BESCOM', '1310E0574 — MELUR_66'],
  ['Dhakshiyani M', 'BES-10617', 'BESCOM', '1103E0468 — WIDIA_66'],
  ['Raghu Mb', 'BES-10624', 'BESCOM', '1103E0468 — WIDIA_66'],
  ['Ananya Rao', 'KPT-20841', 'KPTCL', '2201K0421 — HOSKOTE_220'],
  ['Prakash Gowda', 'KPT-20855', 'KPTCL', '2201K0421 — HOSKOTE_220'],
];
const SEED_FDS = [
  ['F01-MELUR MAIN', '1310E0574 — MELUR_66', 'BESCOM', 'Charged'],
  ['F02-JAYANAGAR', '1310E0574 — MELUR_66', 'BESCOM', 'To be charged'],
  ['F03-INDIRANAGAR', '1310E0574 — MELUR_66', 'BESCOM', 'Charged'],
  ['F04-MALLESHWARAM', '1310E0574 — MELUR_66', 'BESCOM', 'LC pending'],
  ['F05-WHITEFIELD', '1103E0468 — WIDIA_66', 'BESCOM', 'To be charged'],
  ['F06-HEBBAL', '1103E0468 — WIDIA_66', 'BESCOM', 'LC pending'],
  ['K01-HOSKOTE 220KV', '2201K0421 — HOSKOTE_220', 'KPTCL', 'Charged'],
];
const SEED_REQS = [
  ['BES-LCLT-2026-001', 'LC / LT', 'F02-JAYANAGAR', 'Ravi Kumar', '1310E0574 — MELUR_66', '24/12/2026, 09:15 AM', 'Line clear for feeder maintenance', 'Awaiting KPTCL', ''],
  ['BES-LCLT-2026-002', 'LT', 'F05-WHITEFIELD', 'Anjina Reddy', '1310E0574 — MELUR_66', '24/12/2026, 10:40 AM', 'LT supply for maintenance work', 'Awaiting KPTCL', ''],
  ['BES-LCLT-2026-003', 'LC', 'F03-INDIRANAGAR', 'Ravi Kumar', '1310E0574 — MELUR_66', '22/12/2026, 02:20 PM', 'LC for transformer work', 'Provided', '22/12/2026, 03:05 PM'],
];

async function readState() {
  const [operators, feeders, requests] = await Promise.all([
    pool.query('SELECT id, name, userid, panel, station FROM operators ORDER BY id'),
    pool.query('SELECT id, name, station, panel, state FROM feeders ORDER BY id'),
    pool.query('SELECT id, type, feeder, operator, station, requested, reason, status, provided FROM requests ORDER BY id'),
  ]);
  return { operators: operators.rows, feeders: feeders.rows, requests: requests.rows };
}

async function handle(path, body) {
  const f = new URLSearchParams(body);
  const v = (k) => val(f.get(k));

  if (path === '/health') return json({ ok: true });
  if (path === '/state') return json(await readState());

  if (path === '/reset') {
    await pool.query('TRUNCATE operators, feeders, requests RESTART IDENTITY');
    for (const row of SEED_OPS) await pool.query('INSERT INTO operators (name, userid, panel, station) VALUES ($1,$2,$3,$4)', row);
    for (const row of SEED_FDS) await pool.query('INSERT INTO feeders (name, station, panel, state) VALUES ($1,$2,$3,$4)', row);
    for (const row of SEED_REQS) await pool.query('INSERT INTO requests (id,type,feeder,operator,station,requested,reason,status,provided) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)', row);
    return json(await readState());
  }

  if (path === '/operators') {
    const item = { name: v('opname'), userid: v('opid'), panel: v('oppanel'), station: v('opstation') };
    if (!item.name || !item.userid || !item.panel || !item.station) return json({ error: 'All operator fields are required' }, 400);
    const id = v('id') || v('index');
    if (/^\d+$/.test(id)) await pool.query('UPDATE operators SET name=$1, userid=$2, panel=$3, station=$4 WHERE id=$5', [...Object.values(item), +id]);
    else await pool.query('INSERT INTO operators (name, userid, panel, station) VALUES ($1,$2,$3,$4)', Object.values(item));
    return json(await readState());
  }

  if (path === '/feeders') {
    const item = { name: v('fdname'), station: v('fdstation'), panel: v('fdpanel'), state: v('fdstate') };
    if (!item.name || !item.station || !item.panel || !item.state) return json({ error: 'All feeder fields are required' }, 400);
    const id = v('id') || v('index');
    if (/^\d+$/.test(id)) await pool.query('UPDATE feeders SET name=$1, station=$2, panel=$3, state=$4 WHERE id=$5', [...Object.values(item), +id]);
    else await pool.query('INSERT INTO feeders (name, station, panel, state) VALUES ($1,$2,$3,$4)', Object.values(item));
    return json(await readState());
  }

  if (path === '/requests') {
    const fields = ['reqtype', 'feeder', 'reqby', 'station', 'reqdate', 'reason'];
    if (fields.some(k => !v(k))) return json({ error: 'All request fields are required' }, 400);
    const { rows } = await pool.query("SELECT id FROM requests WHERE id LIKE 'BES-LCLT-2026-%' ORDER BY id DESC LIMIT 1");
    const num = 1 + (parseInt((rows[0]?.id || '').split('-').pop(), 10) || 0);
    const id = `BES-LCLT-2026-${String(num).padStart(3, '0')}`;
    const d = v('reqdate');
    const requested = /^\d{4}-\d{2}-\d{2}$/.test(d)
      ? `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}, ${nowIST().split(', ')[1]}`
      : d;
    await pool.query('INSERT INTO requests (id,type,feeder,operator,station,requested,reason,status,provided) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)',
      [id, v('reqtype'), v('feeder'), v('reqby'), v('station'), requested, v('reason'), 'Awaiting KPTCL', '']);
    return json(await readState());
  }

  if (path === '/provide') {
    const { rowCount } = await pool.query("UPDATE requests SET status='Provided', provided=$1 WHERE id=$2 AND status='Awaiting KPTCL'", [nowIST(), v('id')]);
    if (!rowCount) return json({ error: 'Request not found or already provided' }, 404);
    return json(await readState());
  }

  return json({ error: 'Not found' }, 404);
}

export default {
  async fetch(req) {
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    const path = new URL(req.url).pathname.replace(/\/$/, '') || '/';
    try {
      const body = req.method === 'POST' ? await req.text() : '';
      return await handle(path, body);
    } catch (err) {
      return json({ error: String(err?.message || err) }, 500);
    }
  },
};
