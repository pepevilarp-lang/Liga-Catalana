// Respuesta de disponibilidad en un toque, sin iniciar sesión.
// Cada aviso de disponibilidad (notificación, correo) lleva un código personal para ese jugador y esa jornada.
// Con él, y solo con él, se puede marcar «Puedo» o «No puedo» en esa jornada mientras la disponibilidad siga abierta.
//   GET  /api/avail-reply?t=…            → datos para la pantalla de respuesta (equipo, rival, fecha, respuesta actual)
//   POST /api/avail-reply  {t, v:'yes'|'no'} → guarda la respuesta (lo mismo que si la marcara en la app)
// Lo usan la acción «Puedo / No puedo» de la notificación (sw.js) y la pantalla de reply.js.
// Necesita FIREBASE_SERVICE_ACCOUNT (como el resto de la API).
const crypto = require('crypto');
const { getAdmin, clubDbFor, validClub } = require('./_auth.js');

const env = k => String(process.env[k] || '').trim();
const TZ = 'Europe/Madrid';
function key() { return crypto.createHash('sha256').update('lliga-reply:' + (JSON.parse(env('FIREBASE_SERVICE_ACCOUNT') || '{}').private_key || env('REPLY_SECRET'))).digest(); }
const sig = s => crypto.createHmac('sha256', key()).update(s).digest('base64url').slice(0, 22);

// Código: base64url("club|temporada|jornada|jugador") + "." + firma
function token(club, sid, j, pid) {
  const b = Buffer.from([club || '', sid, +j, pid].join('|')).toString('base64url');
  return b + '.' + sig(b);
}
function parse(t) {
  const [b, s] = String(t || '').split('.');
  if (!b || !s || s.length !== 22) return null;
  const exp = sig(b);
  if (!crypto.timingSafeEqual(Buffer.from(exp), Buffer.from(s.padEnd(exp.length).slice(0, exp.length)))) return null;
  const [club, sid, j, pid] = Buffer.from(b, 'base64url').toString('utf8').split('|');
  if (!sid || !pid || !(+j > 0)) return null;
  if (club && !validClub(club)) return null;
  return { club, sid, j: +j, pid };
}

// Hora local de España a milisegundos (igual que api/remind.js)
function madridMs(date, time) {
  const [y, m, d] = String(date).split('-').map(Number), [hh, mm] = String(time || '15:00').split(':').map(Number);
  const guess = Date.UTC(y, m - 1, d, hh, mm || 0);
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: TZ, hour12: false, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(new Date(guess)).map(x => [x.type, x.value]));
  const asUtc = Date.UTC(+parts.year, +parts.month - 1, +parts.day, (+parts.hour) % 24, +parts.minute);
  return guess - (asUtc - guess);
}
const addDays = (date, n) => { const [y, m, d] = date.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10); };
const played = f => f.hs != null && f.as != null && (f.hs + f.as) > 0;

// Lo que hace falta para responder: temporada, partido, jugador y si la disponibilidad sigue abierta
async function load(p) {
  const db = getAdmin().firestore();
  const cdb = await clubDbFor(db, p.club || undefined);
  const S = (await cdb.doc('seasons/' + p.sid).get()).data();
  if (!S) return null;
  const player = (S.players || []).find(x => x.id === p.pid && x.active !== false);
  const f = (S.fixtures || []).find(x => +x.j === p.j && (x.home === 'polo' || x.away === 'polo'));
  if (!player || !f) return null;
  const k = 'j' + p.j, tie = (S.ties || {})[k] || {};
  const dl = tie.deadline ? new Date(tie.deadline).getTime() : (f.date ? madridMs(addDays(f.date, -(+((S.rules || {}).deadlineDays) || 0)), (S.rules || {}).deadlineTime || '21:00') : 0);
  const open = !tie.availClosed && !played(f) && (!dl || Date.now() < dl);
  const teamName = id => ((S.teams || []).find(t => t.id === id) || {}).name || '';
  const ref = cdb.doc('seasons/' + p.sid + '/avail/' + p.pid);
  const cur = (await ref.get()).data() || {};
  const v = (cur.j || {})[k], now = typeof v === 'string' ? v : (v && v.s) || null;
  return { S, f, k, ref, cur, open, info: {
    j: p.j, team: teamName('polo') || (cdb.cfg && cdb.cfg.teamShort) || 'Tu equipo', rival: teamName(f.home === 'polo' ? f.away : f.home) || 'el rival',
    home: f.home === 'polo', date: f.date || '', time: f.time || '', first: String(player.name || '').split(' ')[0], answer: now, open,
    deadline: dl || null } };
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (!process.env.FIREBASE_SERVICE_ACCOUNT) return res.status(501).json({ error: 'not-configured' });
  try {
    const body = req.method === 'POST' ? (typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {})) : {};
    const p = parse(req.method === 'POST' ? body.t : (req.query || {}).t);
    if (!p) return res.status(403).json({ error: 'invalid' });
    const x = await load(p);
    if (!x) return res.status(404).json({ error: 'not-found' });
    if (req.method === 'GET') return res.status(200).json(x.info);
    if (req.method !== 'POST') return res.status(405).json({ error: 'method' });
    const v = body.v;
    if (!['yes', 'no'].includes(v)) return res.status(400).json({ error: 'value' });
    if (!x.open) return res.status(409).json({ error: 'closed', ...x.info });
    // Igual que en la app: se guarda en avail/<jugador>, sin tocar las otras jornadas; repetir la misma respuesta no cambia nada
    if (x.info.answer !== v) await x.ref.set({ j: { ...(x.cur.j || {}), [x.k]: v }, at: Date.now(), via: 'link' }, { merge: true });
    return res.status(200).json({ ok: true, ...x.info, answer: v });
  } catch (e) {
    console.error('[avail-reply]', e && e.message);
    return res.status(500).json({ error: 'server' });
  }
};
module.exports.token = token;
module.exports.parse = parse;
