/* ===================== LA PISTA: portada de Inicio =====================
   La próxima eliminatoria se ve como una pista de tierra desde arriba: el rival al otro lado de la red, nosotros en el
   nuestro. Cuando se publica la convocatoria, los jugadores aparecen en su lado. Debajo, lo que te toca a ti: responder
   la disponibilidad de un toque o ver qué partido juegas. Estilos en styles.css, apartado «La pista». */
// Medidas reales de una pista (23,77 × 10,97 m): pasillos de dobles, líneas de saque a 6,40 m de la red y línea central
function pistaLines(wide){
  const a=12.5, b=87.5, s1=23.1, s2=76.9, L=(x1,y1,x2,y2)=> wide? `M${y1} ${x1}L${y2} ${x2}` : `M${x1} ${y1}L${x2} ${y2}`;
  const d=[L(0,0,100,0),L(100,0,100,100),L(100,100,0,100),L(0,100,0,0),L(a,0,a,100),L(b,0,b,100),L(a,s1,b,s1),L(a,s2,b,s2),L(50,s1,50,s2),L(50,0,50,1.6),L(50,98.4,50,100)].join('');
  return `<svg class="pista-l ${wide?'w':'n'}" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="${d}"/></svg>`;
}
const ordinal = n => n+'.º';
function pistaTeam(id){ const r=standings().find(x=>x.id===id); return r&&(r.pj||r.off)? `${ordinal(r.pos)} con ${r.pts} puntos` : ''; }
function pistaTurn(f){
  if(!me) return ''; const j=f.j, t=tie(j)||{}, av=avOf(me,j), open=availOpen(f);
  const box=(cls,b,s,act='')=>`<div class="turno ${cls}"><div><b>${b}</b>${s?`<span>${s}</span>`:''}</div>${act}</div>`;
  if(t.lineupPub){ const ri=(t.rubbers||[]).map((r,i)=>(r.polo||[]).includes(me)? i : -1).filter(i=>i>=0), go=`<a class="btn" href="#jornada-${j}">Ver la jornada</a>`;
    if(ri.length) return box('hit','Juegas '+ri.map(i=>i<4? 'el individual '+(i+1) : 'el dobles').join(' y '),'La convocatoria ya está publicada',go);
    if((t.convocados||[]).includes(me)||(t.subs||[]).includes(me)) return box('hit','Estás convocado como suplente','La convocatoria ya está publicada',go);
    return box('','Esta vez no estás convocado','La convocatoria ya está publicada',go); }
  if(open && !av) return `<div class="turno ask"><div><b>¿Puedes jugar?</b><span>Responde antes del ${esc(fmtDT(deadline(j)))}</span></div>
    <div class="turno-b"><button class="btn yes" data-act="avail" data-j="${j}" data-v="yes">Puedo</button><button class="btn" data-act="avail" data-j="${j}" data-v="maybe">No lo sé</button><button class="btn" data-act="avail" data-j="${j}" data-v="no">No puedo</button></div></div>`;
  if(av) return box('', {yes:'Has dicho que puedes jugar',no:'Has dicho que no puedes jugar',maybe:'Aún tienes que confirmarlo'}[av.s]||AV_LABEL[av.s]||'', open? 'Falta que el capitán publique la convocatoria' : 'Plazo cerrado', open? `<a class="btn" href="#disponibilidad-${j}">Cambiar</a>` : '');
  return box('', deadlinePassed(j)? 'El plazo para responder ha terminado' : 'Aún no se ha pedido la disponibilidad', deadlinePassed(j)? 'Si puedes jugar, habla con el capitán' : 'Te avisaremos cuando se abra');
}
function pistaHero(f){
  if(!f) return `<section class="pista solo"><div class="wrap"><h1>${esc(teamLabel())}</h1><p>${S.fixtures.length? 'No quedan jornadas por jugar esta temporada.' : 'El calendario aparecerá aquí en cuanto se cargue.'}</p></div></section>`;
  const p=persp(f), j=f.j;
  const day=fdate(f,{weekday:'long',day:'numeric',month:'long'});
  return `<section class="pista"><div class="wrap">
    <h1 class="sr">${esc(teamLabel())}: jornada ${j} contra ${esc(clubName(p.rival))}</h1>
    <div class="pista-h"><b>Jornada ${j}</b><span>${esc(day[0].toUpperCase()+day.slice(1))} ${movedTag(f)}</span></div>
    ${pistaCourt(f)}
    ${pistaTurn(f)}</div></section>`;
}
// La pista sola: también es la cabecera de una jornada por jugar
function pistaCourt(f){
  const p=persp(f), j=f.j, t=tie(j)||{}, sd=sedeOf(f), tr=tieFromRubbers(j), live=tr&&tr.decided;
  const names=t.lineupPub? (t.rubbers||[]).filter(r=>r.type==='S'&&(r.polo||[]).length) : [];
  const yes=me && !t.lineupPub && (avOf(me,j)||{}).s==='yes';   // «Puedo»: tu pelota queda dentro de la pista
  const drop=Date.now()-(ui.bola||0);   // si se repinta a media caída (al guardarse), sigue por donde iba
  return `<a class="cancha" href="#jornada-${j}" aria-label="Ver la jornada ${j}">${pistaLines(false)}${pistaLines(true)}
      <span class="lado riv">${crest(p.rival)}<b>${esc(team(p.rival).short)}</b><small>${esc(pistaTeam(p.rival))}</small></span>
      <span class="red"><b>${live? tr.w+'-'+tr.l : esc(f.time)}</b><small>${live? 'En juego' : esc(countdown(f))}</small></span>
      <span class="lado us">${names.length? `<span class="once">${names.map(r=>`<i class="${r.polo.includes(me)?'yo':''}"><em>${r.n}</em>${esc(pname(r.polo[0]))}</i>`).join('')}</span>` : crest(POLO)}<b>${esc(teamLabel())}</b><small>${esc(pistaTeam(POLO))}</small>${yes? `<i class="bola ${drop<950?'cae':''}" style="animation-delay:-${Math.min(drop,950)}ms" aria-hidden="true"></i>` : ''}</span>
    </a>
    <p class="pista-f"><span>${p.home? 'En casa' : 'Fuera, en '+esc(clubName(p.rival))}</span><a href="${esc(sd.url)}" target="_blank" rel="noopener">Cómo llegar</a></p>`;
}

/* Gestión del capitán en Inicio: en qué paso está la jornada y el botón del siguiente. El partido ya se ve arriba. */
function opsCard(){
  if(!canManage || !S.fixtures.length) return ''; const j=adminJ(); const f=j&&poloFix(j); if(!f) return '';
  const ph=phases(j), idx=ph.findIndex(x=>x.st!=='done'), a=availFor(j), na= idx<0? null : nextAction(j), urgent=!!pendingAction();
  return `<section class="sec"><div class="ops ${urgent?'urgent':''}" data-home-j="${j}">
    <div class="ops-h"><h2>Gestión de la jornada ${j}</h2><a href="#admin" data-act="go-admin" data-j="${j}" data-t="${idx<0?'post':ph[idx].k}">Abrir gestión</a></div>
    <ol class="ops-s" aria-label="Pasos de la jornada">${ph.map((x,i)=>`<li class="${x.st} ${i===idx?'now':''}" title="${esc(x.l)}: ${esc(x.d)}"><span class="sr">${esc(x.s)}: ${x.st==='done'?'hecho':'pendiente'}</span></li>`).join('')}</ol>
    ${na? `<div class="ops-n"><div><small>Paso ${idx+1} de ${ph.length}: ${esc(ph[idx].s.toLowerCase())}</small><b>${esc(na.t)}</b><p>${esc(na.d)}</p></div><div class="row">${na.b}</div></div>`
         : `<div class="ops-n"><div><b>Jornada completada</b><p>Estadísticas, clasificación y perfiles al día.</p></div></div>`}
    ${idx>0&&idx<4? `<div class="ops-a">${availBar(a)}<p><b>${a.yes.length}</b> pueden, <b>${a.maybe.length}</b> por confirmar, <b>${a.no.length}</b> no pueden y <b>${a.none.length}</b> sin responder</p></div>` : ''}
  </div></section>`;
}
function availBar(a){ return `<div class="avbar" aria-hidden="true">${['yes','maybe','no','none'].map(k=>a[k].length? `<i class="${k}" style="flex:${a[k].length}"></i>` : '').join('')}</div>`; }

/* Tus números */
function myStatsBlock(){
  if(!me || !player(me)) return ''; const s=playerStats(me), d=playerStats(me,null,'D'), mv=mvpCount(me);
  if(!s.pj && !d.pj) return `<section class="sec"><div class="sec-h"><h2>Tus números</h2></div><div class="nums-0"><p>Tu temporada empieza en tu primer partido. Aquí verás tus victorias, tu racha, tus dobles y tus MVP.</p><a class="btn ghost" href="#mi-ficha">Completar mi ficha</a></div></section>`;
  const seq=(s.seq||[]).slice(-5);
  return `<section class="sec"><div class="sec-h"><h2>Tus números</h2><a href="#jugador-${esc(me)}">Tu perfil</a></div>
    <dl class="nums"><div class="big"><dt>Individuales</dt><dd>${count(s.w)}<i>-</i>${s.l}</dd><p>${s.pj? pct(s.w,s.pj)+' % ganados' : 'Sin jugar todavía'}</p></div>
      <div><dt>Últimos</dt><dd class="seq">${seq.length? seq.map(x=>`<i class="${x==='W'?'w':'l'}"><span class="sr">${x==='W'?'Ganado':'Perdido'}</span></i>`).join('') : '–'}</dd></div>
      <div><dt>Dobles</dt><dd>${count(d.w)}<i>-</i>${d.l}</dd></div>
      <div><dt>MVP</dt><dd>${count(mv)}</dd></div></dl></section>`;
}
