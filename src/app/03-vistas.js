/* ===================== VISTAS ===================== */
/* ---------- Portada por perfiles: diseño propio, con su estilo incluido en la app ---------- */
const IC={pin:'M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21zM12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5',cal:'M7 3v3M17 3v3M4 9h16M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z',
  mega:'M3 11v2a1 1 0 0 0 1 1h2l5 4V6L6 10H4a1 1 0 0 0-1 1zM15 9a4 4 0 0 1 0 6M18 6a8 8 0 0 1 0 12',
  lock:'M6 11h12v9H6zM8 11V8a4 4 0 0 1 8 0v3', team:'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20c.6-3.4 3.3-5.5 6.5-5.5s5.9 2.1 6.5 5.5M16.5 4.3a3.4 3.4 0 0 1 0 6.4M18 14.6c2 .7 3.3 2.6 3.6 5.4',
  score:'M4 5h16v14H4zM12 5v14M4 12h16', trophy:'M8 4h8v5a4 4 0 0 1-8 0zM8 6H5a3 3 0 0 0 3 3M16 6h3a3 3 0 0 1-3 3M12 13v4M8 20h8M10 17h4',
  check:'M5 12.5l4.5 4.5L19 7.5', x:'M6 6l12 12M18 6L6 18', clock:'M12 7v5l3 2M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z', list:'M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01',
  phone:'M8 3h8a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM11 18h2', bell:'M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0', doc:'M6 2h9l5 5v15H6zM14 2v6h6',
  vote:'M4 13l4 4 12-12M4 21h16', ball:'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM5.6 5.6c3.5 3.5 3.5 9.3 0 12.8M18.4 5.6c-3.5 3.5-3.5 9.3 0 12.8', arrow:'M5 12h14M13 6l6 6-6 6'};
const svgi=(k,s=20,w=1.9)=>`<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${IC[k]}"/></svg>`;
function teamEvents(){ const ev=[];
  S.fixtures.filter(f=>f.home===POLO||f.away===POLO).forEach(f=>{ const j=f.j, t=tie(j)||{}, k=jid(j), p=persp(f), riv=clubName(p.rival);
    if(isPlayed(f)){ const w=p.ps>p.rs; ev.push({at:new Date(f.date+'T'+(f.time||'15:00')).getTime()+3*36e5, ic:w?'win':'loss', i:'score', t:`${w?'Victoria':'Derrota'} ${p.ps}-${p.rs} contra ${riv}`, s:`Jornada ${j}${f.status==='official'?'':', pendiente de validar'}`, href:'#jornada-'+j}); }
    (t.msgLog||[]).forEach(m=>ev.push({at:m.at, ic:'info', i:'mega', t:'Mensaje del equipo: '+m.text.slice(0,70)+(m.text.length>70?'…':''), s:`Jornada ${j}, ${m.ch==='push'?'notificación':'WhatsApp'}`, href:'#jornada-'+j}));
    if(t.availReq?.at) ev.push({at:t.availReq.at, ic:'info', i:'mega', t:`Disponibilidad abierta para la jornada ${j}`, s:`Contra ${riv}`, href:'#disponibilidad-'+j});
    if(t.lineupPub && t.lineupPubAt) ev.push({at:t.lineupPubAt, ic:'info', i:'team', t:`Convocatoria publicada, jornada ${j}`, s:`${(t.convocados||[]).length} convocados contra ${riv}`, href:'#jornada-'+j});
    if(S.mvp?.[k]?.openedAt) ev.push({at:S.mvp[k].openedAt, ic:'gold', i:'vote', t:`Votación del MVP abierta, jornada ${j}`, s:'Un voto por jugador', href:'#mvp-'+j});
    if(S.published?.[k]?.mvp && S.published[k].at) ev.push({at:S.published[k].at, ic:'gold', i:'trophy', t:`${pname(S.published[k].mvp)}, MVP de la jornada ${j}`, s:`Contra ${riv}`, href:'#jornada-'+j, pid:S.published[k].mvp}); });
  return ev.filter(e=>e.at<=Date.now()+6e4).sort((a,b)=>b.at-a.at).slice(0,6); }
function activityBlock(){ const ev=teamEvents(); if(!ev.length) return '';
  return `<section class="sec"><div class="sec-h"><h2>Actividad del equipo</h2></div><ol class="feed">${ev.map(e=>`<li><a href="${e.href}"><i class="${e.ic}">${e.pid? avatar(player(e.pid),'sm') : svgi(e.i,17)}</i><div><b>${esc(e.t)}</b><span>${esc(e.s)}</span></div><time>${relTime(e.at)}</time></a></li>`).join('')}</ol></section>`; }
const CSS_VERSION='20261225';
function checkCssVersion(){ if(ui.cssChecked) return; ui.cssChecked=true; try{ const v=getComputedStyle(document.documentElement).getPropertyValue('--polo-css').trim().replace(/["']/g,''); if(v!==CSS_VERSION && (isAdmin||canManage)) setTimeout(()=>toast('Aviso para el administrador: falta subir el styles.css nuevo a GitHub; algunas pantallas pueden verse sin diseño.'),1500); }catch(e){} }

function vInicio(){
  const nx=nextPoloFix(), last=lastPoloPlayed(), st=standings(), mine=st.find(r=>r.id===POLO);
  let h=pistaHero(nx)+'<div class="wrap">';
  // 1) la pista y tu respuesta  2) tareas del jugador  3) gestión del capitán  4) resultados  5) clasificación  6) tus números  7) actividad
  ui.homeMyj=true; const co=callouts(nx); ui.homeMyj=false;
  h+=(co? `<section class="sec"><div class="sec-h"><h2>Te toca</h2></div><div class="tasks">${co}</div></section>` : '')+opsCard()+appsNudge();
  if(last){ const c=cronica(last.j);
    h+=`<section class="sec"><div class="sec-h"><h2>Último resultado</h2><a href="#jornada-${last.j}">Ver jornada ${last.j}</a></div>
    <div class="split"><div>${scoreboard(last,true)}</div><div><p class="cronica" style="margin-top:0">${esc(c.txt)}${c.partial?'<small>Faltan los resultados individuales; la crónica se completará cuando se carguen.</small>':''}</p>${S.published[jid(last.j)]?.mvp? mvpCard(last.j) : ''}</div></div></section>`; }
  h+=`<div class="duo-c"><section class="sec"><div class="sec-h"><h2>Clasificación</h2><a href="#clasificacion">${(mine.pj||mine.off)? mine.pos+'º, '+mine.pts+' puntos' : 'Liga completa'}</a></div>${standingsTable(st,true)}<p class="source">${standingsSource()}</p></section>`;
  h+=myStatsBlock()+'</div>'+(nx? `<section class="sec">${ixJornadaCta(nx.j)}</section>` : '')+(photos._team?.d? `<figure class="teamph"><img src="${esc(photos._team.d)}" alt="Equipo del ${esc(CLUB.medium)}" loading="lazy"></figure>` : '')+activityBlock()+`</div>`;
  return h;
}
function leadersBlock(){
  const rows=S.players.filter(p=>p.active!==false).map(p=>({p,st:playerStats(p.id)})).filter(x=>x.st.pj).sort((a,b)=>(b.st.w-b.st.l)-(a.st.w-a.st.l)||b.st.w/b.st.pj-a.st.w/a.st.pj).slice(0,5);
  if(!rows.length) return '';
  return `<section class="sec"><div class="sec-h"><h2>Líderes en individuales</h2><a href="#stats" data-act="stats-go" data-v="jugadores">Todas las estadísticas</a></div><div class="leaders stagger">${rows.map((x,i)=>`<button class="leader press" data-player="${esc(x.p.id)}"><span class="lp">${i+1}</span>${avatar(x.p)}<span class="ln">${esc(x.p.name)}<small>${x.st.pj} ${x.st.pj===1?'individual':'individuales'}</small></span><span class="lw">${pct(x.st.w,x.st.pj)}%<small>${x.st.w}-${x.st.l}</small></span></button>`).join('')}</div>
    <p class="source">Solo individuales. Por balance (victorias menos derrotas) y, si empatan, por %.</p></section>`;
}
function standingsSource(){ const lastJ=Math.max(0,...playedJornadas()), O=S.official, rules=`Victoria ${S.rules.win} puntos, derrota ${S.rules.loss}.`;
  if(O && Array.isArray(O.order) && O.asOf>0){
    if(O.asOf===lastJ) return `Orden oficial FCT tras la jornada ${O.asOf}. ${rules}`;
    if(O.asOf>lastJ) return `Clasificación oficial FCT tras la jornada ${O.asOf}. En la app solo hay resultados hasta la jornada ${lastJ||'ninguna'}: los partidos jugados, ganados y perdidos se completarán al registrar los que faltan.`;
    return `Calculada con los resultados introducidos. La clasificación oficial subida es de la jornada ${O.asOf}, anterior a tus últimos resultados. ${rules}`; }
  return `Calculada con los resultados introducidos. ${rules}`; }
function pendingAction(){
  if(!(isCaptain||isAdmin) || !S.fixtures.length) return null;
  const j=adminJ(); const f=j&&poloFix(j); if(!f) return null;
  const ph=phases(j), idx=ph.findIndex(x=>x.st!=='done'); if(idx<0) return null;
  const start=new Date(f.date+'T'+(f.time||'15:00')+':00').getTime(), days=(start-Date.now())/864e5, a=availFor(j), t=tie(j)||{};
  const ok=[ days<=(+S.rules.availDays||6)+2,                       // confirmar calendario: solo cuando se acerca
             availOpen(f),                                              // pedir disponibilidad: ventana abierta
             !a.none.length && a.total>0,                               // cerrar: solo si ya han respondido todos
             deadlinePassed(j) || days<=2,                              // convocatoria: plazo cerrado o partido muy cerca
             Date.now()>start+2*36e5,                                   // resultados: tras el partido
             !!mvpState(j) && !mvpOpen(j) && !S.published[jid(j)]?.mvp  // MVP: votación cerrada sin publicar
           ][idx];
  return ok? {j, idx, na:nextAction(j)} : null;
}
function captainNote(){ const p=pendingAction(); if(!p) return '';
  return `<section class="sec"><div class="nextcard capnote" data-home-j="${p.j}"><div><span class="nk">Gestión, jornada ${p.j}: siguiente paso</span><b>${esc(p.na.t)}</b><p>${esc(p.na.d)}</p></div><div class="row">${p.na.b}</div></div></section>`; }
function callouts(nx){
  let h=''; const ps=pendingSurveys();
  pendingMvp().forEach(j=>{ h+=`<div class="callout"><div><b>Vota al MVP de la jornada ${j}</b><span>Un voto por jugador. Abierta hasta el ${esc(fmtDT(new Date(mvpState(j).deadline)))}.</span></div><div class="row"><a class="btn light" href="#mvp-${j}">Votar</a></div></div>`; });
  // En Inicio, solo la encuesta más reciente; el resto espera en «Yo»
  const psNow= ui.homeMyj? ps.slice(-1) : ps, psMore=ps.length-psNow.length;
  psNow.forEach(j=>{ h+= ixFichaPending(j)
    ? `<div class="callout"><div><b>Completa la ficha de tu partido, jornada ${j}</b><span>Ya respondiste la encuesta. Falta la ficha contra ${esc(clubName(persp(poloFix(j)).rival))} para tu informe de jugador. Un minuto.</span></div><div class="row"><a class="btn light" href="#encuesta-${j}">Completar</a></div></div>`
    : `<div class="callout"><div><b>Encuesta de la jornada ${j}</b><span>Jugaste contra ${esc(clubName(persp(poloFix(j)).rival))}. Tardas dos minutos.</span></div><div class="row"><a class="btn light" href="#encuesta-${j}">Responder</a></div></div>`; });
  S.fixtures.filter(f=>(f.home===POLO||f.away===POLO)&&availOpen(f)).forEach(f=>{ if(!me || avOf(me,f.j) || (nx && f.j===nx.j && ui.homeMyj)) return; const p=persp(f);
    h+=`<div class="callout"><div><b>¿Puedes jugar el ${esc(fdate(f,{weekday:'long',day:'numeric'}))}?</b><span>Jornada ${f.j} contra ${esc(clubName(p.rival))}. Responde antes del ${esc(fmtDT(deadline(f.j)))}.</span></div><div class="row"><a class="btn light" href="#disponibilidad-${f.j}">Responder</a></div></div>`; });
  if(psMore>0) h+=`<a class="textlink more" href="#yo">${psMore===1? 'Tienes otra encuesta pendiente' : 'Tienes otras '+psMore+' encuestas pendientes'}</a>`;
  return h;
}
function availSummary(j,{compact=false}={}){
  const a=availFor(j); const seg=(k,c)=>a[k].length? `<i style="flex:${a[k].length};background:${c}" title="${AV_LABEL[k]}: ${a[k].length}"></i>`:'';
  return `<div class="avsum"><div class="avbar">${seg('yes','var(--win)')}${seg('maybe','var(--maybe)')}${seg('no','var(--loss)')}${seg('none','var(--surface2)')}</div>
    <div class="avlegend"><span class="yes"><b>${a.yes.length}</b> disponibles</span><span class="maybe"><b>${a.maybe.length}</b> por confirmar</span><span class="no"><b>${a.no.length}</b> no disponibles</span><span><b>${a.none.length}</b> sin responder</span><span class="pc">Disponibilidad <b>${dec(a.pct*100)} %</b></span></div></div>`;
}
function availBlock(f){
  const j=f.j, a=availFor(j), mine=me? avOf(me,j) : null, open=availOpen(f), dl=deadline(j);
  let h=`<div class="panel"><div class="row" style="justify-content:space-between;align-items:baseline"><span class="muted small">${open? 'Plazo hasta el '+esc(fmtDT(dl)) : deadlinePassed(j)? 'Plazo cerrado' : 'Se abre cuando el capitán la solicite'}</span></div>
    ${availSummary(j)}
    ${me && (open||mine)? `<div class="row" style="margin:6px 0 4px"><span class="small">Tu respuesta: <b>${mine? AV_LABEL[mine.s] : 'sin responder'}</b></span>${open?`<a class="btn sm ${mine?'ghost':'brass'}" href="#disponibilidad-${j}">${mine?'Cambiar':'Responder'}</a>`:''}</div>`:''}
    <div class="avail stagger" style="margin-top:10px">${['yes','maybe','no'].flatMap(k=>a[k].map(id=>`<span class="${k}">${avatar(player(id),'sm')}${esc(pname(id))}</span>`)).join('')}</div></div>`;
  return h;
}
const mvpState = j => S.mvp?.[jid(j)] || null;
function mvpOpen(j){ const m=mvpState(j); return !!(m && m.open && Date.now()<(+m.deadline||0) && !S.published[jid(j)]?.mvp); }
const mvpCandidates = j => participants(j);
function pendingMvp(){ if(!me) return []; return playedJornadas().filter(j=>poloFix(j) && mvpOpen(j) && !myVotes[jid(j)]); }
function mvpCard(j){
  const f=poloFix(j), p=S.published[jid(j)];
  if(!p?.mvp){ if(!f||!isPlayed(f)) return '';
    if(mvpOpen(j)) return `<a class="mvpvote press" href="#mvp-${j}"><span class="mv-ic">${svgi('trophy',26)}</span><span><b>${myVotes[jid(j)]? 'Ya has votado al MVP' : 'Vota al MVP de la jornada'}</b><small>Abierta hasta el ${esc(fmtDT(new Date(mvpState(j).deadline)))}</small></span><span class="mv-go">${myVotes[jid(j)]?'✓':'Votar'}</span></a>`;
    return `<p class="source">MVP de la jornada: ${mvpState(j)? 'votación cerrada, pendiente de publicar.' : 'la votación se abre al cargar el resultado.'}</p>`; }
  const pl=player(p.mvp), rv=persp(f).rival, open=ui.revealed[j], ph=photos[p.mvp]?.d;
  return `<button class="mvphero press ${open?'open':''}" data-act="reveal" data-j="${j}">
    <span class="mh-photo">${ph?`<img src="${esc(ph)}" alt="">`:`<i>${esc((pl?.name||'?').split(' ').map(x=>x[0]).slice(0,2).join(''))}</i>`}</span>
    <span class="mh-txt"><span class="mh-k">MVP de la jornada ${j}</span><span class="mh-n hid">${esc(pl?.name||'')}</span>
      <span class="mh-m hid">${p.votes} ${p.votes===1?'voto':'votos'}${p.voters?' de '+p.voters:''}${p.manual?' (decisión del capitán)':''}</span>
      <span class="mh-r">Contra ${esc(clubName(rv))}, ${esc(fdate(f,{day:'numeric',month:'long'}))}</span><span class="tap">Toca para revelarlo</span></span></button>`;
}
function momentsList(){
  const items=[];
  playedJornadas().slice().reverse().forEach(j=>{ if(!poloFix(j)) return; const c=cronica(j), p=S.published[jid(j)], t=tie(j);
    if(t?.moment) items.push({j,t:t.moment,s:'Momento de la jornada'}); if(p?.mvp) items.push({j,t:`${pname(p.mvp)}, MVP de la jornada ${j}.`,s:'Votación del equipo'}); const st=storyPub(j); if(st) items.push({j,t:st.title,s:'Crónica'}); else if(c) items.push({j,t:c.txt,s:'Crónica automática'}); });
  if(!items.length) return `<div class="empty">Aquí aparecerán las crónicas, los MVP y los momentos de cada jornada.</div>`;
  return `<ul class="insights stagger">${items.slice(0,6).map(i=>`<li><a href="#jornada-${i.j}" style="text-decoration:none">${esc(i.t)}</a><small>J${i.j}, ${esc(i.s)}</small></li>`).join('')}</ul>`;
}
function rubberRow(r,i,f){
  const c=rubberCalc(r), tr=tieFromRubbers(f.j); const skip = r.type==='D' && !c.res && dblDecider() && !(tr&&tr.needsDoubles) && !(r.polo||[]).length;
  const who=(r.polo||[]).length? r.polo.map(id=>plink(id)).join(' y ') : '<span class="muted">Por designar</span>';
  return `<div class="rubber ${skip?'skip':''}"><span class="rn">${r.type==='D'?'D':r.n}</span><div><div class="p">${who}</div><div class="r">${RUBBERS[i].label} contra ${esc(clubName(persp(f).rival))}${skip?'. Solo si hay 2-2':''}</div></div>
  <div class="sets">${c.sets.length? c.sets.map(s=>s.join('-')).join('  ') : '–'}${r.note?`<small>${esc(r.note)}</small>`:''}<div style="margin-top:4px">${resBadge(c.res)}</div></div></div>`;
}

function ligaLede(){
  const g=esc(S.comp.group||S.comp.name);
  return S.teams.length<2||!NJ()? g+'. Calendario pendiente de cargar.' : g+'.';
}
function ligaCalendar(){ return svCalendar(); }   // season-views.js
function ligaTable(){
  const st=standings(), evo=playedJornadas().map(j=>({j,v:standings(j).find(r=>r.id===POLO).pos}));
  return `<section class="sec">${standingsTable(st)}<p class="source">${standingsSource()}</p></section>
  <section class="sec"><div class="sec-h"><h2>Evolución del ${esc(teamLabel())}</h2></div>${evo.length? lineChart(evo,{invert:true,min:1,max:S.teams.length,unit:'º'}) : '<div class="empty">Sin jornadas disputadas.</div>'}</section>`;
}
// view: 'liga' (todo junto, como antes), 'clasificacion' o 'calendario' (pestañas separadas de la barra)
function vLiga(view='liga'){
  const title=view==='clasificacion'?'Clasificación':view==='calendario'?'Calendario':'La liga';
  return `<div class="wrap"><div class="pagehead"><h1>${title}</h1><p class="lede">${ligaLede()}</p></div>${view!=='calendario'? ligaTable() : ''}${view!=='clasificacion'? ligaCalendar() : ''}</div>`;
}

function vJornada(j){
  if(!(j>=1&&j<=NJ())) return vNotFound();
  const fs=S.fixtures.filter(f=>f.j===j), pf=fs.find(f=>f.home===POLO||f.away===POLO);
  let h=`<div class="wrap"><div class="pagehead"><div class="row" style="justify-content:space-between"><a class="textlink" href="#calendario">Calendario</a><span class="row">${j>1?`<a class="chip" href="#jornada-${j-1}">J${j-1}</a>`:''}${j<NJ()?`<a class="chip" href="#jornada-${j+1}">J${j+1}</a>`:''}</span></div>
    <h1 style="margin-top:14px">Jornada ${j}</h1><p class="lede cap1">${esc(fdate(poloFix(j)||fs[0],{weekday:'long',day:'numeric',month:'long',year:'numeric'}))}, ${esc((poloFix(j)||fs[0]).time)} h ${movedTag(poloFix(j))}</p></div>`;
  if(!pf) h+=`<section class="sec"><div class="empty">El ${US} descansa en esta jornada.</div></section>`;
  else { const p=persp(pf), c=cronica(j), t=tie(j);
    h+=`<section class="sec">${!isPlayed(pf) && !(tieFromRubbers(j)||{}).decided? `<div class="pista caja">${pistaCourt(pf)}</div>` : scoreboard(pf,true)}${storyPub(j)? storyCard(j) : c?`<p class="cronica">${esc(c.txt)}<small>Crónica generada a partir de los resultados confirmados.${c.partial?' Faltan los resultados individuales.':''}</small></p>`:''}</section>`;
    const pst=posters(j), cartel=lineupVisible(j) && lineupList(j).length? `<div class="row" style="margin-top:16px"><button class="btn ghost" data-act="poster-open" data-j="${j}">Ver el cartel</button></div>` : '';
    if(isPlayed(pf)) {
      h+=`<section class="sec"><div class="sec-h"><h2>Partidos</h2></div>${pst? pst : '<div class="empty">Faltan los resultados de cada partido.</div>'}${cartel}</section>`;
      h+=momentsBlock(j); }
    if(isPlayed(pf)) h+=`<section class="sec">${mvpCard(j)}${t?.moment?`<p class="cronica" style="font-size:1rem"><b>Momento de la jornada.</b> ${esc(t.moment)}</p>`:''}</section>`;
    if(!isPlayed(pf) && lineupVisible(j) && lineupList(j).length) h+=`<section class="sec"><div class="sec-h"><h2>Convocatoria</h2>${canManage&&!t.lineupPub?'<span class="muted small">Borrador, solo la ven los administradores</span>':''}</div>${pst? pst+((t.subs||[]).length? `<p class="suplentes">Suplentes: ${t.subs.map(x=>esc(pname(x))).join(', ')}</p>` : '') : lineupStrip(j)}<div class="row" style="margin-top:14px"><button class="btn" data-act="poster-open" data-j="${j}">Ver el cartel</button>${canManage?`<button class="btn ghost sm" data-act="go-admin" data-j="${j}" data-t="conv">Editar</button>`:''}</div></section>`;
    else if(!isPlayed(pf)) h+=`<section class="sec"><div class="sec-h"><h2>Partidos</h2></div>${pst? pst : '<div class="empty">El orden de juego aparecerá cuando el capitán publique la convocatoria.</div>'}</section>`;
    if(!isPlayed(pf)) h+=`<section class="sec"><div class="sec-h"><h2>Disponibilidad</h2>${canManage?`<button class="textlink" data-act="go-admin" data-j="${j}" data-t="disp">Panel del capitán</button>`:''}</div>${availBlock(pf)}</section>`;
    if(pendingSurveys().includes(j)) h+=`<section class="sec"><div class="callout"><div><b>${ixFichaPending(j)? 'Falta la ficha de tu partido' : 'Tu encuesta de esta jornada'}</b><span>${ixFichaPending(j)? 'Con ella se construye tu informe de jugador.' : 'Solo la responden quienes jugaron.'}</span></div><div class="row"><a class="btn light" href="#encuesta-${j}">${ixFichaPending(j)? 'Completar' : 'Responder'}</a></div></div></section>`;
    const hist=teamStats().vs[p.rival];
    h+=`<section class="sec">${ixJornadaCta(j)}</section>`;
    h+=`<section class="sec"><div class="sec-h"><h2>Contra ${esc(clubName(p.rival))}</h2></div><div class="contra">${crest(p.rival,'')}${hist? `<p>Esta temporada: ${hist.w} ${hist.w===1?'victoria':'victorias'} y ${hist.l} ${hist.l===1?'derrota':'derrotas'}, ${hist.rw}-${hist.rl} en partidos.</p>`:'<p class="muted">Primer enfrentamiento de la temporada.</p>'}</div></section>`; }
  h+=`<section class="sec"><div class="sec-h"><h2>Resto de la jornada</h2></div><table><tbody>${fs.filter(f=>f!==pf).map(f=>`<tr><td>${esc(team(f.home).name)} <span class="muted">contra</span> ${esc(team(f.away).name)}</td><td>${isPlayed(f)?`<b>${f.hs}-${f.as}</b>`:'<span class="muted">Pendiente</span>'}</td></tr>`).join('')}</tbody></table><p class="source">Fuente: FCT.</p></section></div>`;
  return h;
}
const PORRA_OPTS=[[4,0],[3,1],[3,2],[2,3],[1,3],[0,4]];
function porraBlock(f){
  const k=jid(f.j), locked=Date.now()>=kickoff(f).getTime(), p=persp(f), mine=me? picks[me]?.j?.[k] : null;
  const all=Object.entries(picks).map(([pid,v])=>({pid,pk:v.j?.[k]})).filter(x=>x.pk);
  let h='';
  if(!locked && me) h+=`<p class="muted small">¿Cómo acabará? Se cierra al empezar la jornada.</p><div class="chips" style="margin:10px 0">${PORRA_OPTS.map(([a,b])=>`<button class="chip" data-act="pick" data-j="${f.j}" data-p="${a}" data-r="${b}" aria-pressed="${mine&&mine.p===a&&mine.r===b}">${US} ${a}-${b}</button>`).join('')}</div>`;
  if(all.length) h+=`<table class="stagger" style="margin-top:6px"><tbody>${all.map(x=>{ let pts=''; if(isPlayed(f)){ const s=porraPoints(x.pk,p); pts=`<b>${s} ${s===1?'punto':'puntos'}</b>`; } return `<tr><td>${plink(x.pid)}</td><td>${US} ${x.pk.p}-${x.pk.r}</td><td>${pts}</td></tr>`; }).join('')}</tbody></table>`;
  else h+=`<p class="muted small">Todavía no hay pronósticos.</p>`;
  return h;
}
function porraPoints(pk,p){ if(!p.played) return 0; if(pk.p===p.ps&&pk.r===p.rs) return 3; if((pk.p>pk.r)===(p.ps>p.rs)) return 1; return 0; }

function vEquipo(){
  const cap=S.players.find(p=>p.captain);
  return `<div class="wrap"><div class="pagehead"><h1>El equipo</h1><p class="lede">${S.players.filter(p=>p.active!==false).length} jugadores en la temporada ${esc(S.seasonId||viewSeason)}.${cap? ' Capitán: '+esc(S.players.filter(p=>p.captain).map(p=>p.name).join(' y '))+'.' : ''}</p></div>
  <section class="sec"><div class="pgrid stagger">${S.players.filter(p=>p.active!==false).sort((a,b)=>a.order-b.order).map(p=>{ const st=playerStats(p.id);
    return `<button class="pcard" data-player="${esc(p.id)}">${avatar(p)}<span><span class="nm">${esc(p.name)}${p.captain?'<span class="cap">Capitán</span>':''}</span><span class="sub">Nº ${p.order}, ${esc(p.cat)}</span></span><span class="rec">${(()=>{ const o=attrs(p.id).ovr; return o==null? '<span class="muted small">0 PJ</span>' : `<span class="ovrchip">${o}</span>`; })()}<small class="muted" style="display:block;font-size:.72rem">${st.pj? st.w+'-'+st.l+' ind.' : ''}</small></span></button>`; }).join('')}</div>
  <p class="source">Fuente: listado FCT del equipo. Índice y balance calculados con sus individuales.</p></section></div>`;
}
