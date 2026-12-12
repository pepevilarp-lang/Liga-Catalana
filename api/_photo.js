// Fotos de jugadores y del equipo, fuera de la base de datos: se guardan en Vercel Blob (CDN) y en Firestore solo
// queda su dirección (photos/<id> = { d: foto, t: miniatura }). Así la app ya no descarga las fotos de todo el
// equipo en cada visita: las listas usan la miniatura (pocos KB) y la foto grande solo donde se ve grande.
// Necesita BLOB_READ_WRITE_TOKEN en Vercel (se pone solo al conectar un almacén Blob al proyecto). Sin él responde
// 501 y la app guarda la foto (ya reducida) en Firestore como antes.
// Permisos, los mismos que firestore.rules para photos/<id>: la propia persona, capitanes y gestión.
const { caller, sendErr, httpErr } = require('./_auth.js');
const configured = () => !!process.env.BLOB_READ_WRITE_TOKEN;
function fromDataUrl(s, max) {
  const m = /^data:(image\/(?:webp|jpeg|png));base64,([A-Za-z0-9+/=]+)$/.exec(String(s || ''));
  if (!m) throw httpErr(400, 'Imagen no válida');
  const buf = Buffer.from(m[2], 'base64'); if (buf.length > max) throw httpErr(413, 'Imagen demasiado grande');
  return { buf, type: m[1], ext: m[1] === 'image/jpeg' ? 'jpg' : m[1].split('/')[1] };
}
// ===== Momentos de la jornada: fotos y frases que publica cualquier jugador del equipo =====
// Van por el servidor para que no dependa de que el jugador gestione el equipo: se guardan en la temporada
// (moments.j<N> = [{id, pid, t, ph, at}]) y la foto en photos/<id> (Vercel Blob si está configurado; si no, reducida en
// Firestore). Puede publicar cualquier miembro del equipo; borra su autor, los capitanes o la gestión.
const MAX_PER_J = 40, MAX_PER_PLAYER = 12;
const cleanText = s => String(s || '').replace(/[\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 160);
async function storeImage(ctx, id, full, thumb) {
  if (configured()) {
    const { put } = require('@vercel/blob'), base = `photos/${ctx.clubId || 'club'}/${id}`;
    const [F, T] = await Promise.all([
      put(`${base}.${full.ext}`, full.buf, { access: 'public', contentType: full.type, addRandomSuffix: true, cacheControlMaxAge: 31536000 }),
      put(`${base}-t.${thumb.ext}`, thumb.buf, { access: 'public', contentType: thumb.type, addRandomSuffix: true, cacheControlMaxAge: 31536000 })]);
    return { d: F.url, t: T.url, blob: true };
  }
  return { d: `data:${full.type};base64,${full.buf.toString('base64')}`, t: `data:${thumb.type};base64,${thumb.buf.toString('base64')}` };
}
async function moment(req, res, b) {
  const { needTeam } = require('./_auth.js');
  const j = +b.j; if (!(j >= 1 && j <= 40)) throw httpErr(400, 'Jornada no válida');
  const ctx = await needTeam(req, b.season, 'canRead'), jk = 'j' + j, FV = ctx.A.firestore.FieldValue;
  if (!ctx.pid && !ctx.isStaff) throw httpErr(403, 'Solo jugadores del equipo');
  const list = ((ctx.S.moments || {})[jk]) || [];
  if (b.kind === 'moment-del') {
    const m = list.find(x => x.id === String(b.id || '')); if (!m) throw httpErr(404, 'Ya no existe');
    if (!(m.pid === ctx.pid || ctx.role.canPrivate)) throw httpErr(403, 'Solo su autor o el capitán pueden borrarlo');
    await ctx.ref.update({ ['moments.' + jk]: FV.arrayRemove(m) });
    if (m.ph) { const pr = ctx.cdb.doc('photos/' + m.ph), old = (await pr.get()).data() || {}; await pr.delete().catch(() => {});
      const urls = [old.d, old.t].filter(u => /^https:\/\/[\w.-]+\.blob\.vercel-storage\.com\//.test(String(u || '')));
      if (urls.length && configured()) await require('@vercel/blob').del(urls).catch(() => {}); }
    return res.status(200).json({ ok: true });
  }
  const text = cleanText(b.text);
  if (!text && !b.full) throw httpErr(400, 'Añade una foto o una frase');
  if (list.length >= MAX_PER_J) throw httpErr(429, 'Esta jornada ya tiene muchos momentos');
  if (list.filter(x => x.pid === ctx.pid).length >= MAX_PER_PLAYER) throw httpErr(429, 'Ya has publicado muchos momentos en esta jornada');
  const id = '_p-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  let ph = null;
  if (b.full) {
    const full = fromDataUrl(b.full, 600 * 1024), thumb = fromDataUrl(b.thumb, 60 * 1024);
    await ctx.cdb.doc('photos/' + id).set({ ...(await storeImage(ctx, id, full, thumb)), at: Date.now(), by: ctx.email, moment: true });
    ph = id;
  }
  const m = { id, pid: ctx.pid || null, t: text, ph, at: Date.now() };
  await ctx.ref.update({ ['moments.' + jk]: FV.arrayUnion(m) });
  return res.status(200).json(m);
}

module.exports = async (req, res) => {
  if (req.method === 'GET') return res.status(200).json({ blob: configured() });
  if (req.method !== 'POST') return res.status(405).end();
  try {
    const b = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    if (b.kind === 'moment' || b.kind === 'moment-del') return await moment(req, res, b);
    if (!configured()) return res.status(501).json({ error: 'sin-almacen' });
    const id = String(b.id || ''); if (!/^[\w-]{1,60}$/.test(id)) throw httpErr(400, 'Foto no válida');
    const ctx = await caller(req);
    const captain = !!(ctx.pid && ((ctx.meta || {}).captainPids || []).includes(ctx.pid));
    if (!(ctx.isStaff || captain || (ctx.pid && ctx.pid === id))) throw httpErr(403, 'No puedes cambiar esta foto');
    const full = fromDataUrl(b.full, 900 * 1024), thumb = fromDataUrl(b.thumb, 60 * 1024);
    const { put, del } = require('@vercel/blob');
    const base = `photos/${ctx.clubId || 'club'}/${id}`;
    const [F, T] = await Promise.all([
      put(`${base}.${full.ext}`, full.buf, { access: 'public', contentType: full.type, addRandomSuffix: true, cacheControlMaxAge: 31536000 }),
      put(`${base}-t.${thumb.ext}`, thumb.buf, { access: 'public', contentType: thumb.type, addRandomSuffix: true, cacheControlMaxAge: 31536000 })]);
    const ref = ctx.cdb.doc('photos/' + id), old = (await ref.get()).data() || {};
    const doc = { d: F.url, t: T.url, at: Date.now(), by: ctx.email, blob: true };
    await ref.set(doc);
    // Las anteriores, si también estaban en Blob, se borran
    const prev = [old.d, old.t].filter(u => /^https:\/\/[\w.-]+\.blob\.vercel-storage\.com\//.test(String(u || '')));
    if (prev.length) await del(prev).catch(() => {});
    return res.status(200).json(doc);
  } catch (e) { return sendErr(res, e); }
};
