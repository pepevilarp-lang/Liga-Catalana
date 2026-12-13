/* ===================== CENTRO DE AUTOMATIZACIÓN DEL CAPITÁN =====================
   Lo que la app hace sola para cada jornada (servidor: api/remind.js, dos veces al día) y lo que el capitán comparte
   en el grupo de WhatsApp del equipo. Sin integraciones simuladas: los avisos automáticos llegan por notificación
   de la app y, a quien no la tiene, por correo. WhatsApp: mensajes preparados + enlace del grupo (ver docs/WHATSAPP.md).
   Configuración del equipo en la temporada: S.auto (la edita el capitán) y S.wa = { group, mode }.
   Registro de envíos automáticos: S.autoLog.<jornada> (lo escribe el servidor). */
const AUTO_DEF = { on: false, every: 1, firstAfterH: 24, lastCallH: 48, max: 3, dayBefore: true, sched: true, result: true, email: true, autoReq: 0, slot: 'both', dayWhen: 'prev', survey: 'result' };   // igual que api/remind.js
const CRON_UTC = [8, 16];   // horas (UTC) de las dos ejecuciones diarias de /api/remind (vercel.json)
const WA_GROUP_RE = /^https:\/\/chat\.whatsapp\.com\/(invite\/)?[A-Za-z0-9]{10,40}\/?$/;
function autoCfg(d) { d = d || S; return { ...AUTO_DEF, ...((d.rules || {}).autoRemind || {}), ...(d.auto || {}) }; }
function waCfg(d) { d = d || S; return { group: '', mode: 'both', ...(d.wa || {}) }; }
// Próxima ejecución de la tarea automática a partir de t (ms)
function nextRun(t) {
  const slot = autoCfg().slot || 'both', hours = slot === 'am' ? [CRON_UTC[0]] : slot === 'pm' ? [CRON_UTC[1]] : CRON_UTC;
  const d = new Date(t); for (let i = 0; i < 4; i++) for (const h of hours) {
    const c = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + i, h, 0); if (c >= t) return c; }
  return t;
}
const axWhen = ms => { const d = new Date(ms), now = new Date(), day = Math.round((new Date(d.toDateString()) - new Date(now.toDateString())) / 864e5);
  const h = d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
  return (day === 0 ? 'hoy' : day === 1 ? 'mañana' : d.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric' })) + ' a las ' + h; };
const AX_KIND = { req: 'Petición de disponibilidad (automática)', survey: 'Encuesta postpartido', avail: 'Recordatorio de disponibilidad', last: 'Último aviso antes del cierre', sched: 'Aviso de cambio de horario', day: 'Recordatorio a los convocados', result: 'Petición del resultado al capitán' };

// Firma de la convocatoria publicada: si cambia después de anunciarla, se ofrece la versión actualizada
function lineupSig(j) { const t = tie(j) || {}; return JSON.stringify([(t.rubbers || []).map(r => [r.type, r.n, r.polo || []]), [...(t.convocados || [])].sort()]); }
function lineupChanged(j) { const t = tie(j) || {}; return !!(t.lineupPub && t.lineupAnnounced && t.lineupSig && t.lineupSig !== lineupSig(j)); }

// Plan de la jornada: qué hará la app y cuándo (estimado con las mismas reglas que el servidor)
function autoPlan(j) {
  const f = poloFix(j), t = tie(j) || blankTie(), a = availFor(j), cfg = autoCfg(), now = Date.now();
  const ko = kickoff(f)?.getTime?.() || new Date(f.date + 'T' + (f.time || '15:00')).getTime(), dl = deadline(j)?.getTime() || ko;
  const log = ((S.autoLog || {})[jid(j)] || []), sent = log.filter(x => x.kind === 'avail' || x.kind === 'last');
  const closed = deadlinePassed(j) || isPlayed(f), items = [];
  // Disponibilidad
  if (!t.availReq && !closed) {
    const reqAt = cfg.autoReq > 0 ? nextRun(Math.max(now, new Date(f.date + 'T00:00:00').getTime() - cfg.autoReq * 864e5)) : null;
    items.push(cfg.on && reqAt && reqAt < ko ? { k: 'req', st: 'auto', t: 'Se pedirá la disponibilidad', d: `La app la pedirá sola ${axWhen(reqAt)} a todo el equipo. Si quieres, pídela antes tú.` }
      : { k: 'req', st: 'todo', t: 'Disponibilidad sin pedir', d: cfg.autoReq ? 'Activa el interruptor «Automático» para que la app la pida sola.' : 'Pídela tú, o elige arriba cuántos días antes la pide la app sola.' });
  }
  else if (t.availReq && !closed) {
    let next = null, who = a.none.length;
    if (cfg.on && who) {
      const first = sent.length ? sent.at(-1).at + cfg.every * 864e5 - 3 * 36e5 : t.availReq.at + cfg.firstAfterH * 36e5 - 3 * 36e5;
      const lastCall = dl - cfg.lastCallH * 36e5, hadLast = log.some(x => x.kind === 'last');
      const cands = [first, hadLast ? Infinity : lastCall].map(x => nextRun(Math.max(now, x))).filter(x => x < dl);
      next = cands.length ? Math.min(...cands) : null;
    }
    items.push({ k: 'rem', st: !who ? 'done' : cfg.on ? (next ? 'auto' : 'wait') : 'off',
      t: !who ? 'Han respondido todos' : `${who} sin responder`,
      d: !who ? 'Ya no se envían más recordatorios.' : !cfg.on ? 'Los recordatorios automáticos están en pausa.' : next ? `Próximo recordatorio ${axWhen(next)} a quien siga sin responder (máximo ${cfg.max} por persona).` : 'No quedan recordatorios antes del cierre.',
      n: sent.reduce((s, x) => s + (x.n || 0), 0) });
    items.push({ k: 'close', st: 'auto', t: 'Cierre de la disponibilidad', d: `${fmtDT(new Date(dl))}. A partir de ahí se dejan de enviar recordatorios.` });
  } else if (!isPlayed(f)) items.push({ k: 'close', st: 'done', t: 'Disponibilidad cerrada', d: `${a.answered} de ${a.total} respondieron.` });
  // Convocatoria y recordatorio a los convocados
  if (!isPlayed(f)) {
    if (!t.lineupPub) items.push({ k: 'conv', st: 'todo', t: 'Convocatoria pendiente de preparar', d: 'Decides tú quién juega. Al publicarla se avisa a los convocados y se prepara el mensaje y el cartel.' });
    else {
      items.push({ k: 'conv', st: lineupChanged(j) ? 'warn' : 'done', t: lineupChanged(j) ? 'La convocatoria ha cambiado desde que la anunciaste' : 'Convocatoria publicada', d: lineupChanged(j) ? 'Comparte la versión actualizada en el grupo.' : t.lineupAnnounced ? 'Anunciada ' + relTime(t.lineupAnnounced) + '.' : 'Aún no la has compartido en el grupo.' });
      const dayAt = log.find(x => x.kind === 'day');
      const dayStart = cfg.dayWhen === 'same' ? new Date(f.date + 'T00:00:00').getTime() : new Date(f.date + 'T00:00:00').getTime() - 864e5;
      if (cfg.dayBefore) items.push({ k: 'day', st: dayAt ? 'done' : cfg.on ? 'auto' : 'off', t: cfg.dayWhen === 'same' ? 'Aviso el día del partido' : 'Recordatorio el día antes', d: dayAt ? 'Enviado ' + relTime(dayAt.at) + '.' : cfg.on ? `A los convocados, ${axWhen(nextRun(Math.max(now, dayStart)))}.` : 'En pausa.' });
    }
    if (cfg.sched) items.push({ k: 'sched', st: cfg.on ? 'auto' : 'off', t: 'Cambios de fecha u hora', d: 'Si la jornada se mueve, la app avisa sola a los afectados.' });
  }
  // Después del partido
  if (cfg.survey && cfg.survey !== 'off') { const sv = log.find(x => x.kind === 'survey');
    items.push({ k: 'survey', st: sv ? 'done' : cfg.on ? 'auto' : 'off', t: 'Encuesta postpartido', d: sv ? 'Enviada ' + relTime(sv.at) + ' a los que jugaron individual.' : cfg.on ? (cfg.survey === 'next' ? 'A la mañana siguiente del partido, a los que jugaron individual.' : 'Al cargar el resultado, a los que jugaron individual.') : 'En pausa.' }); }
  if (cfg.result) {
    const asked = log.find(x => x.kind === 'result');
    if (!isPlayed(f)) items.push({ k: 'result', st: asked ? 'done' : cfg.on ? 'auto' : 'off', t: 'Pedir el resultado', d: asked ? 'Te lo pedimos ' + relTime(asked.at) + '.' : `Si a las 3 horas del partido no hay resultado, te avisamos (${axWhen(nextRun(Math.max(now, ko + 3 * 36e5)))}).` });
  }
  return { items, log, cfg, next: items.filter(x => x.st === 'auto' && /Próximo|Saldrá|avisamos/.test(x.d)) };
}

// Controles a la vista: el capitán decide cuándo y cada cuánto sin abrir los ajustes
const axSel = (k, opts, cur) => `<select class="ax-isel" data-ax="${k}">${opts.map(([v, l]) => `<option value="${v}" ${String(cur) === String(v) ? 'selected' : ''}>${l}</option>`).join('')}</select>`;
function axCtl(k) {
  const c = autoCfg();
  if (k === 'day') return `<div class="ax-inl">Recordar a los convocados ${axSel('dayWhen', [['prev', 'el día antes'], ['same', 'el mismo día'], ['off', 'nunca']], c.dayBefore === false ? 'off' : c.dayWhen || 'prev')}</div>`;
  if (k === 'survey') return `<div class="ax-inl">Enviarla ${axSel('survey', [['result', 'con el resultado'], ['next', 'al día siguiente'], ['off', 'yo, a mano']], c.survey || 'result')}</div>`;
  return '';
}
// Disponibilidad: cuándo pedirla y cada cuánto recordar, siempre visible
function axInline(j, P) {
  const c = autoCfg(), t = tie(j) || {}, a = availFor(j), f = poloFix(j), closed = deadlinePassed(j) || isPlayed(f);
  if (closed) return '';
  const req = t.availReq ? `<span class="ax-ok">Pedida ${relTime(t.availReq.at)}${t.availReq.by === 'auto' ? ' (automática)' : ''}</span>`
    : axSel('autoReq', [[0, 'la pido yo'], [3, '3 días antes'], [5, '5 días antes'], [7, '7 días antes'], [10, '10 días antes']], c.autoReq || 0);
  return `<div class="ax-dispo">
    <div class="ax-dh"><b>Disponibilidad</b>${t.availReq ? `<span class="ax-cnt"><b>${a.answered}</b> de ${a.total} han respondido</span>` : ''}</div>
    <div class="ax-inl">Pedirla ${req}</div>
    <div class="ax-inl">Recordar a quien no responda ${axSel('every', [[1, 'cada día'], [2, 'cada 2 días'], [3, 'cada 3 días']], c.every)}, como mucho ${axSel('max', [[1, '1 vez'], [2, '2 veces'], [3, '3 veces'], [4, '4 veces'], [5, '5 veces']], c.max)}</div>
    <div class="ax-inl">Último aviso ${axSel('lastCallH', [[24, '24 h antes del cierre'], [48, '48 h antes del cierre'], [72, '72 h antes del cierre'], [0, 'no']], c.lastCallH)}</div>
    <p class="ax-smart">✓ Quien ya ha respondido no recibe más avisos de disponibilidad. Solo se insiste a los que faltan${t.availReq && a.none.length ? `: ahora ${a.none.length} (${a.none.slice(0, 4).map(p => esc(pname(p).split(' ')[0])).join(', ')}${a.none.length > 4 ? '…' : ''})` : ''}.</p>
  </div>`;
}

function autoCenter(j) {
  if (!canManage || !poloFix(j)) return '';
  ensureMsgCss();   // estilos del interruptor (.sw)
  const P = autoPlan(j), cfg = P.cfg, wa = waCfg(), open = !!ui.axOpen, t = tie(j) || {};
  const ic = { done: svgi('check', 14, 2.6), auto: svgi('clock', 14, 2.2), todo: '•', wait: '…', off: '‖', warn: '!' };
  const logRows = [...P.log].reverse().slice(0, 6).map(x => `<li><b>${esc(AX_KIND[x.kind] || x.kind)}</b><span>${relTime(x.at)} · ${x.n} ${x.n === 1 ? 'persona' : 'personas'}: ${x.push || 0} por notificación${x.email ? ', ' + x.email + ' por correo' : ''}${x.none ? ', ' + x.none + ' sin canal' : ''}</span></li>`).join('');
  return `<section class="sec ax" id="ax-${j}"><div class="ax-card ${cfg.on ? 'on' : 'off'}">
    <div class="ax-head"><div><span class="ax-k">${cfg.on ? 'Automático' : 'En pausa'}</span><h3>Lo que la app gestiona por ti</h3></div>
      <label class="sw" title="${cfg.on ? 'Pausar' : 'Activar'} las automatizaciones del equipo"><input type="checkbox" data-ax="on" ${cfg.on ? 'checked' : ''}><i></i></label></div>
    ${axInline(j, P)}
    <ol class="ax-list">${P.items.map(x => `<li class="st-${x.st}"><span class="ax-ic">${ic[x.st] || '•'}</span><div><b>${esc(x.t)}</b><small>${esc(x.d)}</small>${axCtl(x.k)}</div>${x.n ? `<em>${x.n} enviados</em>` : ''}</li>`).join('')}</ol>
    <div class="ax-wa">${wa.group ? `<span>${svgi('mega', 15)} Grupo de WhatsApp vinculado</span><a class="btn ghost sm" href="${esc(wa.group)}" target="_blank" rel="noopener">Abrir el grupo</a>` : `<span class="muted small">Vincula el grupo de WhatsApp del equipo para abrirlo desde aquí con el mensaje copiado.</span><button class="btn ghost sm" data-ax="open">Vincular grupo</button>`}</div>
    <div class="row ax-acts"><button class="btn ghost sm" data-act="ar-now">Ejecutar ahora</button><button class="btn ghost sm" data-ax="open">${open ? 'Ocultar ajustes' : 'Ajustes'}</button>${logRows ? `<button class="btn ghost sm" data-ax="log">${ui.axLog ? 'Ocultar historial' : 'Historial'}</button>` : ''}</div>
    ${ui.axLog && logRows ? `<ul class="ax-log">${logRows}</ul>` : ''}
    ${open ? autoSettings() : ''}
    <p class="ax-foot">Los avisos automáticos llegan como notificación de la app y, a quien no la tenga activada, por correo. Los mensajes para el grupo de WhatsApp los compartes tú: la app los deja preparados.</p>
  </div></section>`;
}

function autoSettings() {
  const c = autoCfg(), wa = waCfg(), sel = (k, opts) => `<select data-ax="${k}">${opts.map(([v, l]) => `<option value="${v}" ${String(c[k]) === String(v) ? 'selected' : ''}>${l}</option>`).join('')}</select>`;
  const chk = (k, l) => `<label class="ax-c"><input type="checkbox" data-ax="${k}" ${c[k] ? 'checked' : ''}> ${l}</label>`;
  const row = (t, d, ctl) => `<div class="ax-row"><div><b>${t}</b>${d ? `<small>${d}</small>` : ''}</div>${ctl}</div>`;
  const dayV = c.dayBefore === false ? 'off' : c.dayWhen || 'prev';
  return `<div class="ax-set">
    <h4>Disponibilidad</h4>
    ${row('Pedirla', 'Sin pulsar nada: la app avisa a todo el equipo.', sel('autoReq', [[0, 'La pido yo'], [3, '3 días antes'], [5, '5 días antes'], [7, '7 días antes'], [10, '10 días antes']]))}
    ${row('Primer recordatorio', 'A quien no ha respondido.', sel('firstAfterH', [[12, 'A las 12 h'], [24, 'Al día siguiente'], [48, 'A los 2 días']]))}
    ${row('Después', '', sel('every', [[1, 'Cada día'], [2, 'Cada 2 días'], [3, 'Cada 3 días']]))}
    ${row('Último aviso', 'Antes de cerrar la disponibilidad.', sel('lastCallH', [[24, '24 h antes'], [48, '48 h antes'], [72, '72 h antes'], [0, 'No']]))}
    ${row('Máximo por persona', '', sel('max', [[1, '1'], [2, '2'], [3, '3'], [4, '4']]))}
    <h4>Día del partido</h4>
    ${row('Recordar a los convocados', '', `<select data-ax="dayWhen">${[['prev', 'El día antes'], ['same', 'El mismo día por la mañana'], ['off', 'No']].map(([v, l]) => `<option value="${v}" ${dayV === v ? 'selected' : ''}>${l}</option>`).join('')}</select>`)}
    ${row('Si cambia la fecha o la hora', '', `<label class="sw sm"><input type="checkbox" data-ax="sched" ${c.sched ? 'checked' : ''}><i></i></label>`)}
    <h4>Después del partido</h4>
    ${row('Encuesta', 'A los que jugaron individual.', sel('survey', [['result', 'Con el resultado'], ['next', 'Al día siguiente'], ['off', 'La envío yo']]))}
    ${row('Pedirme el resultado', 'Si a las 3 horas no está.', `<label class="sw sm"><input type="checkbox" data-ax="result" ${c.result ? 'checked' : ''}><i></i></label>`)}
    <h4>Cuándo y cómo llegan</h4>
    ${row('Hora de los envíos', 'Los automáticos salen en estas franjas.', sel('slot', [['both', 'Mañana y tarde'], ['am', 'Mañana (9-10 h)'], ['pm', 'Tarde (17-18 h)']]))}
    ${row('Correo de respaldo', 'Para quien no tiene activadas las notificaciones.', `<label class="sw sm"><input type="checkbox" data-ax="email" ${c.email ? 'checked' : ''}><i></i></label>`)}
    ${axTest()}
    <h4>Grupo de WhatsApp del equipo</h4>
    <div class="row ax-grp"><input type="url" id="ax-group" placeholder="https://chat.whatsapp.com/…" value="${esc(wa.group)}" autocomplete="off"><button class="btn sm" data-ax="group-save">Guardar</button>${wa.group ? '<button class="btn sm ghost" data-ax="group-del">Quitar</button>' : ''}</div>
    <p class="muted small" style="margin:6px 0 10px">En WhatsApp: grupo, «Invitar mediante enlace», «Copiar enlace». La app no lee ni escribe en el grupo: lo abre con el mensaje ya copiado.</p>
  </div>`;
}

// Probar los avisos: el mismo aviso real, solo a quien elijas (por defecto, tú y el otro capitán o Joan)
function axTestDefault() {
  const list = S.players.filter(p => p.active !== false), ids = new Set([me].filter(Boolean));
  (S.captains || []).forEach(x => ids.add(x)); const joan = list.find(p => /^joan\b/i.test(p.name)); if (joan) ids.add(joan.id);
  return [...ids].filter(id => list.some(p => p.id === id)).slice(0, 3);
}
function axTest() {
  const list = S.players.filter(p => p.active !== false), to = ui.axTo || (ui.axTo = axTestDefault());
  const next = nextPoloFix(), last = playedJornadas().slice(-1)[0];
  return `<h4>Probar los avisos</h4>
    <p class="muted small" style="margin:0 0 8px">Llega el aviso real (notificación, y correo si no la tiene activada), marcado como prueba, solo a quien elijas.</p>
    <div class="ax-to">${list.map(p => `<button type="button" class="chip" data-ax="to" data-id="${esc(p.id)}" aria-pressed="${to.includes(p.id)}">${esc((n => n[0] + (n[1] ? ' ' + n[1][0] + '.' : ''))(p.name.split(' ')))}${p.id === me ? ' (tú)' : ''}</button>`).join('')}</div>
    <div class="row" style="margin-top:10px">
      ${next ? `<button class="btn sm" data-ax="test" data-type="avail" data-j="${next.j}">Disponibilidad</button><button class="btn sm ghost" data-ax="test" data-type="lineup" data-j="${next.j}">Convocatoria</button>` : ''}
      ${last ? `<button class="btn sm ghost" data-ax="test" data-type="survey" data-j="${last}">Encuesta</button>` : ''}</div>
    <p class="muted small" style="margin:6px 0 0">${next ? `Disponibilidad y convocatoria: jornada ${next.j}. ` : ''}${last ? `Encuesta: jornada ${last}. ` : ''}Si respondéis la disponibilidad de prueba, cuenta como vuestra respuesta real a esa jornada.</p>`;
}

// Etiquetas para la supervisión del gestor (Equipos del club)
function autoBadges(d) {
  const c = autoCfg(d), wa = waCfg(d);
  return `<span class="ccb ${c.on ? 'act-ok' : 'act-idle'}">${c.on ? 'Avisos automáticos' : 'Avisos en pausa'}</span><span class="ccb ${wa.group ? 'act-ok' : 'act-idle'}">${wa.group ? 'Grupo de WhatsApp' : 'Sin grupo'}</span>`;
}

function axSave(patch, msg) { S.auto = { ...(S.auto || {}), ...patch }; saveState(msg || 'Ajustes guardados'); }
document.addEventListener('change', e => {
  const el = e.target.closest('[data-ax]'); if (!el || !canManage) return; const k = el.dataset.ax;
  if (k === 'on') { if (el.checked && !S.auto) S.auto = { ...autoCfg(), on: true }; axSave({ on: el.checked }, el.checked ? 'Automatizaciones activadas' : 'Automatizaciones en pausa'); }
  else if (['every', 'firstAfterH', 'lastCallH', 'max', 'autoReq'].includes(k)) axSave({ [k]: +el.value });
  else if (k === 'slot' || k === 'survey') axSave({ [k]: el.value });
  else if (k === 'dayWhen') axSave(el.value === 'off' ? { dayBefore: false } : { dayBefore: true, dayWhen: el.value });
  else if (['dayBefore', 'sched', 'result', 'email'].includes(k)) axSave({ [k]: el.checked });
  else if (k === 'mode') { S.wa = { ...waCfg(), mode: el.value }; saveState('Preferencia guardada'); }
});
document.addEventListener('click', e => {
  const el = e.target.closest('button[data-ax]'); if (!el) return; const k = el.dataset.ax;
  if (k === 'open') { ui.axOpen = !ui.axOpen; renderQuiet(); if (ui.axOpen) setTimeout(() => $('#ax-group')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 60); }
  else if (k === 'log') { ui.axLog = !ui.axLog; renderQuiet(); }
  else if (k === 'group-save') {
    const v = String($('#ax-group')?.value || '').trim();
    if (!WA_GROUP_RE.test(v)) return toast('Pega el enlace de invitación del grupo: empieza por https://chat.whatsapp.com/');
    S.wa = { ...waCfg(), group: v }; saveState('Grupo vinculado');
  } else if (k === 'group-del') { S.wa = { ...waCfg(), group: '' }; saveState('Grupo desvinculado'); }
  else if (k === 'to') { const id = el.dataset.id, cur = ui.axTo || []; ui.axTo = cur.includes(id) ? cur.filter(x => x !== id) : [...cur, id].slice(-5); renderQuiet(); }
  else if (k === 'test') { if (!(ui.axTo || []).length) return toast('Elige al menos a una persona'); notify(el.dataset.type, +el.dataset.j, { test: true, to: ui.axTo }); }
  else if (k === 'req-app') { const j = +el.dataset.j; logSend('req', j); notify('avail', j); }
});
