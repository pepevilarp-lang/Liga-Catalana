// Envía notificaciones push a los jugadores (Firebase Cloud Messaging).
// Solo pueden llamarla quienes gestionan ese equipo: gestión del club, sus capitanes o, si el equipo se gestiona
// entre todos (rules.teamManage), sus jugadores. Mismos criterios que firestore.rules (api/_auth.js).
// Necesita en Vercel la variable de entorno FIREBASE_SERVICE_ACCOUNT con el JSON de la cuenta de servicio.
const { needTeam, sendErr } = require('./_auth.js');
const { deliver, sedeOf } = require('./_deliver.js');
// Marcador escrito rápido: «61 62» → «6-1 6-2», «6/4» → «6-4», «76(5)» → «7-6(5)», «108» → «10-8» (súper tie-break)
function normScore(str) { return String(str||'').trim().split(/[\s,;]+/).filter(Boolean).map(x=>{
  x=x.replace(/(\d)[\/:.](\d)/g,'$1-$2'); if(/^\d{1,2}-\d{1,2}(\(\d{1,2}\))?$/.test(x)) return x;
  const m=x.match(/^(\d{2,4})(\(\d{1,2}\))?$/); if(!m) return x; const d=m[1], tb=m[2]||'';
  if(d.length===2) return d[0]+'-'+d[1]+tb;
  if(d.length===4) return d.slice(0,2)+'-'+d.slice(2)+tb;
  return (d[0]==='1'? d.slice(0,2)+'-'+d[2] : d[0]+'-'+d.slice(1))+tb; }).join(' '); }
const won = sc => { const s = normScore(sc).split(/[\s,;]+/).map(x => x.match(/^(\d{1,2})[-\/](\d{1,2})(?:\(\d{1,2}\))?$/)).filter(Boolean); let a = 0, b = 0; s.forEach(m => { if (+m[1] > +m[2]) a++; else if (+m[2] > +m[1]) b++; }); return s.length >= 2 && a !== b; };

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'method' });
  if (!process.env.FIREBASE_SERVICE_ACCOUNT) return res.status(501).json({ error: 'not-configured' });
  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const { type, season, j, origin } = body;
    const { A, db, P, S, clubId, cfg } = await needTeam(req, season, 'canEdit'); const US = (cfg && cfg.teamShort) || 'Polo';

    const k = 'j' + j, tie = (S.ties || {})[k] || {};
    const fix = (S.fixtures || []).find(f => +f.j === +j && (f.home === 'polo' || f.away === 'polo'));
    const rivalId = fix ? (fix.home === 'polo' ? fix.away : fix.home) : null;
    const rival = ((S.teams || []).find(t => t.id === rivalId) || {}).name || 'el rival';
    const fecha = fix ? new Date(fix.date + 'T12:00:00').toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' }) : '';
    const active = (S.players || []).filter(p => p.active !== false).map(p => p.id);
    const base = String(origin || '').replace(/\/$/, '') || process.env.APP_URL || ('https://' + (req.headers['x-forwarded-host'] || req.headers.host || 'lliga.vercel.app'));
    let pids = [], title = '', text = '', url = '/';

    if (type === 'avail') { pids = active; title = `¿Juegas la jornada ${j}?`; text = `${US} contra ${rival}, ${fecha} a las ${fix?.time || ''}. Responde en la app.`; url = `/#disponibilidad-${j}`; }
    else if (type === 'availRem') {
      const snap = await db.collection(P(`seasons/${season}/avail`)).get(); const done = new Set();
      snap.forEach(d => { if ((d.data().j || {})[k]) done.add(d.id); });
      pids = active.filter(p => !done.has(p)); title = 'Falta tu disponibilidad'; text = `¿Puedes jugar contra ${rival} el ${fecha}? Responde en un toque.`; url = `/#disponibilidad-${j}`;
    }
    else if (type === 'lineup') {
      const set = new Set([...(tie.convocados || []), ...(tie.subs || []), ...((tie.rubbers || []).flatMap(r => r.polo || []))]);
      pids = [...set]; title = `Convocado para la jornada ${j}`; text = `${US} contra ${rival}, ${fecha}. Mira el orden de juego.`; url = `/#jornada-${j}`;
    }
    else if (type === 'survey') {
      const set = new Set(); (tie.rubbers || []).forEach(r => { if (r.type === 'S' && !r.wo && (r.res || won(r.score))) (r.polo || []).forEach(p => set.add(p)); });   // de momento, solo individuales
      pids = [...set]; title = `Encuesta de la jornada ${j}`; text = `Has jugado contra ${rival}. Cuéntanos qué tal: 2 minutos.`; url = `/#encuesta-${j}`;
    }
    else if (type === 'mvp') { pids = active; title = `🏆 Vota al MVP de la jornada ${j}`; text = `${US} contra ${rival}. Un voto por jugador.`; url = `/#mvp-${j}`; }
    else if (type === 'awards') { pids = active; title = `🏆 MVP de la jornada ${j}`; text = 'Ya tenemos MVP. Entra a descubrirlo.'; url = `/#jornada-${j}`; }
    else if (type === 'custom') {
      // Mensaje libre del capitán: a todos, solo a quien no ha respondido, o solo a los convocados
      const aud = ['pending', 'convoked'].includes(body.aud) ? body.aud : 'all';
      const msg = String(body.text || '').replace(/\s+/g, ' ').trim().slice(0, 220);
      if (msg.length < 3) return res.status(400).json({ error: 'text' });
      title = String(body.title || '').replace(/\s+/g, ' ').trim().slice(0, 60) || `Jornada ${j}: mensaje del equipo`;
      text = msg; url = `/#jornada-${j}`;
      const lg = db.doc('remLog/' + (clubId && clubId !== 'rcpb' ? clubId + '_' : '') + season), cur = (await lg.get()).data() || {};
      if (cur.lastCustom && Date.now() - cur.lastCustom < 30000) return res.status(429).json({ error: 'espera-unos-segundos' });
      await lg.set({ lastCustom: Date.now() }, { merge: true });
      if (aud === 'pending') {
        const snap = await db.collection(P(`seasons/${season}/avail`)).get(); const done = new Set();
        snap.forEach(d => { if ((d.data().j || {})[k]) done.add(d.id); });
        pids = active.filter(p => !done.has(p));
      } else if (aud === 'convoked') {
        pids = [...new Set([...(tie.convocados || []), ...(tie.subs || []), ...((tie.rubbers || []).flatMap(r => r.polo || []))])];
      } else pids = active;
    }
    else return res.status(400).json({ error: 'type' });

    // Prueba: el mismo aviso, solo a las personas elegidas (p. ej. el capitán y otro jugador), marcado como prueba
    if (body.test) {
      const roster = new Set((S.players || []).map(p => p.id)), to = (Array.isArray(body.to) ? body.to : []).filter(p => roster.has(p)).slice(0, 5);
      if (!to.length) return res.status(400).json({ error: 'to' });
      const lg = db.doc('remLog/' + (clubId && clubId !== 'rcpb' ? clubId + '_' : '') + season), cur = (await lg.get()).data() || {};
      if (cur.lastTest && Date.now() - cur.lastTest < 15000) return res.status(429).json({ error: 'espera-unos-segundos' });
      await lg.set({ lastTest: Date.now() }, { merge: true });
      pids = to; title = '🧪 Prueba · ' + title;
    }

    // Push a quien la tiene activada y, para disponibilidad y convocatoria, correo de respaldo al resto (si el equipo no lo ha desactivado)
    const auto = { email: true, ...((S.rules || {}).autoRemind || {}), ...(S.auto || {}) };
    const withEmail = ['avail', 'availRem', 'lineup'].includes(type) && auto.email !== false;
    const names = Object.fromEntries((S.players || []).map(p => [p.id, p.name]));
    const cta = { avail: 'Dar mi disponibilidad', availRem: 'Dar mi disponibilidad', lineup: 'Ver la convocatoria' }[type] || 'Abrir en la app';
    const sd = fix ? sedeOf(S, fix, cfg) : null, where = sd && ['avail', 'availRem', 'lineup'].includes(type) ? { lines: [`Dónde: ${sd.name}${sd.txt ? ', ' + sd.txt : ''}`], links: [{ t: 'Cómo llegar (Google Maps)', url: sd.url }] } : {};
    const r = await deliver(A, x => db.doc(P(x)), pids, { title, body: text, url: base + url, tag: type === 'custom' ? `custom-${Date.now()}` : `${type}-${k}`, cta, ...where },
      { email: withEmail, team: US, color: cfg && cfg.colors && cfg.colors.primary, names, wa: { club: clubId || '', season } });
    return res.status(200).json({ recipients: r.recipients, reached: r.push, sent: r.push, whatsapp: r.whatsapp, email: r.email, none: r.none });
  } catch (e) {
    return sendErr(res, e);
  }
};
