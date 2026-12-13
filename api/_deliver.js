// Entrega de avisos a jugadores por los canales que de verdad existen hoy:
//   1. Notificación push (Firebase Cloud Messaging) a quien la tiene activada.
//   2. Correo, como respaldo, a quien no la tiene (si el equipo lo permite y el correo está configurado en Vercel).
// WhatsApp no se envía desde aquí: no hay integración oficial con los grupos de los equipos (ver docs/WHATSAPP.md).
// El capitán comparte en su grupo los mensajes que prepara la app; cuando haya WhatsApp Business Platform,
// será un tercer canal en esta misma función, sin tocar el resto.
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const BAD = ['messaging/registration-token-not-registered', 'messaging/invalid-registration-token', 'messaging/invalid-argument'];

// doc(path) devuelve la referencia real (traduce la ruta del club). pids: fichas destino.
// data: lo común a todos; per(pid): lo propio de cada jugador (p. ej. su enlace de respuesta). Todo texto.
async function pushTo(A, doc, pids, data, per) {
  const tokens = [], owner = {};
  const docs = await Promise.all(pids.map(p => doc('pushTokens/' + p).get()));
  docs.forEach((d, i) => (d.exists ? d.data().tokens || [] : []).forEach(t => { tokens.push(t); owner[t] = pids[i]; }));
  const bad = [], ok = new Set();
  const webpush = { headers: { Urgency: 'high', TTL: '86400' } };
  for (let i = 0; i < tokens.length; i += 500) {
    const chunk = tokens.slice(i, i + 500);
    const r = per ? await A.messaging().sendEach(chunk.map(token => ({ token, data: { ...data, ...per(owner[token]) }, webpush })))
                  : await A.messaging().sendEachForMulticast({ tokens: chunk, data, webpush });
    r.responses.forEach((x, n) => { if (x.success) ok.add(owner[chunk[n]]); else if (BAD.includes(x.error && x.error.code)) bad.push(chunk[n]); });
  }
  await Promise.all(bad.map(t => doc('pushTokens/' + owner[t]).update({ tokens: A.firestore.FieldValue.arrayRemove(t) }).catch(() => {})));
  return ok;
}

// Correo del jugador: el de la cuenta con la que vinculó su ficha (claims/<pid>.email)
async function emailsOf(doc, pids) {
  const out = {};
  const snaps = await Promise.all(pids.map(p => doc('claims/' + p).get().catch(() => null)));
  snaps.forEach((s, i) => { const e = s && s.exists && String(s.data().email || '').toLowerCase(); if (e && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)) out[pids[i]] = e; });
  return out;
}

// Sede de un partido: la dirección guardada (del equipo local o del propio partido) o, si no hay, el nombre del club.
// El enlace es una búsqueda de Google Maps: con dirección lleva a la sede exacta; con el nombre, a la ficha del club.
function sedeOf(S, f, cfg) {
  const h = f.home, t = (S.teams || []).find(x => x.id === h) || {};
  const addr = f.venue || t.venue || (h === 'polo' ? (cfg && cfg.venue) || '' : '');
  const name = h === 'polo' ? (cfg && cfg.name) || t.name || 'Club' : t.name || 'el club rival';
  const q = addr || (name + ' tenis ' + (h === 'polo' ? (cfg && cfg.town) || '' : '')).trim();
  return { name, addr, txt: addr ? (addr.startsWith(name) ? addr.slice(name.length).replace(/^[,\s·]+/, '') : addr) : '', url: 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(q).replace(/%20/g, '+').replace(/%2C/g, ',') };
}

function mailHtml({ title, lines, cta, url, team, color, links }) {
  return `<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.5;color:#13241e;max-width:520px">
    <div style="height:6px;background:${color || '#0B3D2E'};border-radius:3px;margin-bottom:16px"></div>
    <p style="margin:0 0 4px;font-size:12px;letter-spacing:.1em;text-transform:uppercase;color:#6b7a73">${esc(team)} · Lliga Catalana</p>
    <h2 style="margin:0 0 10px;font-size:21px">${esc(title)}</h2>
    ${lines.map(l => `<p style="margin:0 0 8px">${esc(l)}</p>`).join('')}
    <p style="margin:18px 0"><a href="${esc(url)}" style="background:${color || '#0B3D2E'};color:#fff;text-decoration:none;padding:12px 20px;border-radius:999px;font-weight:bold">${esc(cta)}</a></p>
    ${(links || []).map(l => `<p style="margin:0 0 8px">📍 <a href="${esc(l.url)}" style="color:${color || '#0B3D2E'};font-weight:bold">${esc(l.t)}</a></p>`).join('')}
    <p style="margin:0;color:#6b7a73;font-size:12px">Te llega por correo porque no tienes activadas las notificaciones de la app. Actívalas en «Yo» y dejarás de recibir estos correos.</p></div>`;
}

// WhatsApp (api/_wa.js): a quien no le ha llegado la notificación y ha aceptado WhatsApp en «Yo» (phones/<pid>.wa).
// La disponibilidad («avail-…», «availRem-…») va con botones «Puedo / No puedo» que responden sin abrir la app.
async function waTo(doc, pids, msg, opts) {
  const W = require('./_wa.js'), ok = new Set(); if (!W.configured() || !pids.length) return ok;
  const snaps = await Promise.all(pids.map(p => doc('phones/' + p).get().catch(() => null)));
  const m = /^(avail|availRem)-j(\d+)$/.exec(msg.tag || ''), wa = opts.wa || {};
  for (const [i, s] of snaps.entries()) {
    const d = s && s.exists ? s.data() : null, to = d && d.wa === true ? W.e164(d.phone) : ''; if (!to) continue;
    try {
      if (m && wa.season) await W.sendDispo(to, { team: opts.team || 'Tu equipo', text: msg.body }, v => W.availPayload(wa.club, wa.season, +m[2], pids[i], v));
      else await W.sendAviso(to, msg);
      ok.add(pids[i]);
    } catch (e) { /* plantilla no aprobada, número no válido…: sigue por correo */ }
  }
  return ok;
}

// msg = { title, body, url (absoluta), tag, cta, lines? }   opts = { email: bool, team, color, names: {pid: nombre}, wa: {club, season} }
async function deliver(A, doc, pids, msg, opts = {}) {
  pids = [...new Set(pids.filter(Boolean))];
  const res = { recipients: pids.length, push: 0, whatsapp: 0, email: 0, none: 0, failed: [] };
  if (!pids.length) return res;
  // Disponibilidad («avail-jN», «availRem-jN»): cada jugador recibe su código para responder en un toque, sin iniciar
  // sesión (api/_reply.js). En la notificación, botones «Puedo / No puedo» (Android y ordenador); el enlace abre la
  // pantalla de respuesta (reply.js), también en el correo.
  const av = /^(avail|availRem)-j(\d+)$/.exec(msg.tag || ''), wa = opts.wa || {};
  const tok = av && wa.season ? (p => require('./_reply.js').token(wa.club, wa.season, +av[2], p)) : null;
  const urlFor = p => { if (!tok) return msg.url; const u = String(msg.url || ''), h = u.indexOf('#'), b = h < 0 ? u : u.slice(0, h);
    return b.replace(/\/?$/, '/') + '?r=' + tok(p) + (h < 0 ? '' : u.slice(h)); };
  const reached = await pushTo(A, doc, pids, { title: msg.title, body: msg.body, url: msg.url, tag: msg.tag || 'aviso' },
    tok ? (p => ({ url: urlFor(p), act: 'avail', t: tok(p), j: av[2] })) : null).catch(() => new Set());
  res.push = reached.size;
  const waOk = await waTo(doc, pids.filter(p => !reached.has(p)), msg, opts).catch(() => new Set());
  res.whatsapp = waOk.size;
  const rest = pids.filter(p => !reached.has(p) && !waOk.has(p));
  const mail = require('./_mail.js');
  if (opts.email && rest.length && mail.via()) {
    const em = await emailsOf(doc, rest);
    for (const p of rest) {
      if (!em[p]) { res.none++; continue; }
      const first = String((opts.names || {})[p] || '').split(' ')[0];
      try {
        await mail.sendMail({ to: [em[p]], fromName: (opts.team || 'Lliga Catalana') + ' · Lliga Catalana', subject: msg.title,
          text: [first ? `Hola ${first},` : 'Hola,', '', msg.body, ...(msg.lines || []), '', (msg.cta || 'Abrir en la app') + ': ' + urlFor(p), ...(msg.links || []).map(l => l.t + ': ' + l.url)].join('\n'),
          html: mailHtml({ title: msg.title, lines: [first ? `Hola ${first},` : 'Hola,', msg.body, ...(msg.lines || [])], cta: msg.cta || 'Abrir en la app', url: urlFor(p), team: opts.team || 'Lliga Catalana', color: opts.color, links: msg.links }) });
        res.email++;
      } catch (e) { res.failed.push(p); }
    }
  } else res.none = rest.length;
  return res;
}

module.exports = { deliver, pushTo, emailsOf, sedeOf };
