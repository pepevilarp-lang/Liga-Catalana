/* =====================================================================
   ENCUESTA POSTPARTIDO · pantalla completa, una pregunta por pantalla (como en La Americana Legends Cup)
   - Primero la ficha de cada partido que ha jugado (individual o dobles): rival, cómo juega, cómo te viste,
     tus golpes, su juego, cómo compite, tu físico y qué decidió. Después la pista y el tiempo.
   - 10 preguntas en total: 8 sobre su individual y su rival, y 2 de condiciones (pista y tiempo).
   - Mismos datos que antes: se guarda en seasons/<temp>/ballots/<pid>.j.<jornada> = {a, x, at}.
     Los informes (scout.js) no cambian.
   - Las valoraciones de 1 a 5 y de 1 a 10 avanzan solas al elegir.
   ===================================================================== */
let ES=null;
const ES_SCALE5 = new Set(['rend','cab','fis']);
const ES_EYE = {riv:'Tu rival', est:'Tu rival', rend:'Tú', mine:'Tu juego', his:'Tu rival', cab:'Tu rival', fis:'Tú', fac:'El partido', pista:'La pista', clima:'El tiempo'};
const ES_TEAM_EYE = {team:'El equipo', self:'Tú · privado', open:'Para acabar · privado'};

function esSteps(j, onlyX){
  const st=[];
  ixMyRubbers(j).forEach(({i})=>['riv','est','rend','mine','his','cab','fis','fac'].forEach(k=>st.push({k,i})));
  if(st.length) st.push({k:'pista'},{k:'clima'});
  // Sin preguntas del equipo: 8 sobre su partido y su rival + pista y tiempo = 10
  return st;
}
function esOpen(j, onlyX){
  if(!me) return;
  const steps=esSteps(j, onlyX); if(!steps.length) return;
  const k=jid(j);
  ES={j, onlyX, steps, step:0, a:{...(myBallot?.j?.[k]?.a||{})}, x:ixInit(j), dir:''};
  let ov=document.getElementById('es-ov');
  if(!ov){ ov=document.createElement('div'); ov.id='es-ov'; ov.className='es'; ov.setAttribute('role','dialog'); ov.setAttribute('aria-modal','true'); ov.setAttribute('aria-label','Encuesta del partido'); document.body.appendChild(ov); }
  document.body.classList.add('es-locked'); try{ sessionStorage.setItem('lc-es-'+k,'1'); }catch(e){}
  esRender();
}
function esClose(){ const ov=document.getElementById('es-ov'); if(ov) ov.remove(); document.body.classList.remove('es-locked'); ES=null; render(); }

/* ---------- helpers ---------- */
const esM = i => (ES.x.m[i] ||= {});
const esHas = (tgt,f,v) => ixArr(tgt[f]).includes(v);
function esValid(s){
  if(s.k==='q') return true;   // las del equipo se pueden saltar (como antes)
  if(s.k==='pista'||s.k==='clima') return ixArr(ES.x[s.k]).length>0;
  const m=esM(s.i);
  if(s.k==='riv') return !!String(m.riv||'').trim();
  if(s.k==='mine') return ixArr(m.mc).length+ixArr(m.lc).length>0;
  if(s.k==='his') return ixArr(m.rd).length+ixArr(m.rw).length>0;
  if(s.k==='est'||s.k==='fac') return ixArr(m[s.k]).length>0;
  return !!m[s.k];
}
function esHead(i){
  const t=tie(ES.j), R=t?.rubbers?.[i]; if(!R) return '';
  const m=esM(i), c=rubberCalc(R), won=c.res==='W', dbl=R.type==='D', club=persp(poloFix(ES.j)).rival;
  const mate=dbl? (R.polo||[]).find(p=>p!==me) : null, riv=String(m.riv||'').trim();
  const ini=(riv||clubName(club)).split(/[\s/]+/).filter(Boolean).map(w=>w[0]).slice(0,2).join('').toUpperCase();
  return `<div class="es-match"><span class="es-av">${esc(ini||'?')}</span>
    <div class="es-mt"><small>${esc(RUBBERS[i].label)}${mate? ' con '+esc(pname(mate).split(' ')[0]) : ''} · Jornada ${ES.j}</small><b>${esc(riv || clubName(club))}</b></div>
    ${c.res? `<div class="es-res ${won?'w':'l'}"><em>${won?'Victoria':'Derrota'}</em><b>${esc(String(R.score||'').replace(/ /g,'  '))}</b></div>` : ''}</div>`;
}
const esChip = (f,v,tgt,r,multi,dis) => { const on=esHas(tgt,f,v);
  return `<button type="button" class="es-o ${v.length>16?'full ':''}${on?'on':''}" data-es="${multi?'tog':'one'}" data-f="${f}" data-r="${r??''}" data-v="${esc(v)}" aria-pressed="${on}" ${dis?'disabled':''}><span>${esc(v)}</span><i aria-hidden="true"></i></button>`; };
const esChips = (f,list,tgt,r,multi) => `<div class="es-opts">${list.map(v=>esChip(f,v,tgt,r,multi)).join('')}</div>`;
const esScale = (f,list,tgt,r) => `<div class="es-scale">${list.map((v,n)=>{ const on=tgt[f]===v; return `<button type="button" class="es-sc s${n+1} ${on?'on':''}" data-es="scale" data-f="${f}" data-r="${r??''}" data-v="${esc(v)}" aria-pressed="${on}"><b>${n+1}</b><span>${esc(v)}</span></button>`; }).join('')}</div>`;
const esPair = (fa,fb,ta,tb,tgt,r) => { const g=(f,o)=>IX.shots.map(v=>esChip(f,v,tgt,r,true,esHas(tgt,o,v))).join('');
  return `<div class="es-grp good"><h4><span>▲</span>${ta}</h4><div class="es-opts">${g(fa,fb)}</div></div><div class="es-grp bad"><h4><span>▼</span>${tb}</h4><div class="es-opts">${g(fb,fa)}</div></div>`; };

function esRender(){
  const ov=document.getElementById('es-ov'); if(!ov||!ES) return;
  const s=ES.steps[ES.step], n=ES.steps.length, st=ES.step, last=st===n-1;
  const R=s.i!=null? tie(ES.j)?.rubbers?.[s.i] : null, dbl=R?.type==='D', m=s.i!=null? esM(s.i) : null;
  let q='', hint='', body='', eye='', rv=false;
  if(s.k==='q'){
    const Q=s.q, a=ES.a[Q.id]; q=Q.text; eye=ES_TEAM_EYE[Q.scope]||'El equipo';
    if(Q.type==='scale') body=`<div class="es-scale ten">${Array.from({length:10},(_,i)=>`<button type="button" class="es-sc t${i+1} ${a===i+1?'on':''}" data-es="ans" data-q="${Q.id}" data-v="${i+1}" aria-pressed="${a===i+1}"><b>${i+1}</b></button>`).join('')}</div><div class="es-ends"><span>Muy mal</span><span>Excelente</span></div>`;
    else if(Q.type==='player'){ const list=participants(ES.j).map(player).filter(Boolean).filter(p=>p.id!==me);
      body=`<div class="es-pick">${list.map(p=>`<button type="button" class="es-o ${a===p.id?'on':''}" data-es="ans" data-q="${Q.id}" data-v="${esc(p.id)}" aria-pressed="${a===p.id}">${avatar(p,'sm')}<span>${esc(p.name)}</span><i aria-hidden="true"></i></button>`).join('')}</div>`; }
    else { const v=String(a||''); body=`<div class="es-ta"><textarea id="es-txt" data-q="${Q.id}" maxlength="400" placeholder="Escribe aquí…">${esc(v)}</textarea><div class="es-cc"><span id="es-cc">${v.length}</span>/400</div></div>${Q.scope!=='team'?'<p class="es-lock">🔒 Privado: solo lo ves tú (y los capitanes, para preparar las jornadas).</p>':''}`; hint='Opcional. Puedes seguir sin escribir nada.'; }
  } else if(s.k==='riv'){
    rv=true; q=dbl? '¿Contra qué pareja jugasteis?' : '¿Contra quién jugaste?';
    const club=persp(poloFix(ES.j)).rival, known=Object.values(ixRivals()).filter(a=>a.club===club).map(ixName).slice(0,6);
    body=`<input id="es-riv" class="es-in" type="text" autocomplete="off" maxlength="60" data-r="${s.i}" value="${esc(m.riv||'')}" placeholder="${dbl?'Ej.: Marc Puig / Pol Serra':'Nombre y apellido, como en el acta'}">
      ${known.length? `<p class="es-hint" style="margin-top:14px">¿Era alguno de estos? Ya tienen informe:</p><div class="es-opts">${known.map(nm=>`<button type="button" class="es-o ${ixNorm(nm)===ixNorm(m.riv)?'on':''}" data-es="riv" data-r="${s.i}" data-v="${esc(nm)}"><span>${esc(nm)}</span><i aria-hidden="true"></i></button>`).join('')}</div>` : ''}
      ${dbl? '' : `<h4 class="es-sub">¿Diestro o zurdo?</h4><div class="es-opts">${['Diestro','Zurdo'].map(v=>esChip('hand',v,m,s.i,false)).join('')}</div>`}`;
  } else if(s.k==='est'){ rv=true; q=dbl? '¿Cómo jugaban?' : '¿Cómo juega?'; hint='Puedes marcar varias.'; body=esChips('est',IX.estilo,m,s.i,true); }
  else if(s.k==='rend'){ q='¿Cómo valorarías tu rendimiento?'; body=esScale('rend',IX.rend,m,s.i); }
  else if(s.k==='mine'){ q='¿Qué golpes te funcionaron?'; hint='Marca los que quieras en cada bloque. Un golpe no puede estar en los dos.'; body=esPair('mc','lc','Con más confianza','Con menos confianza',m,s.i); }
  else if(s.k==='his'){ rv=true; q=dbl? 'El juego de la pareja rival' : 'El juego de tu rival'; hint='Alimenta el informe del rival del equipo, siempre en cifras agregadas.'; body=esPair('rd','rw',dbl?'Sus golpes fuertes':'Sus golpes fuertes','Su punto débil',m,s.i); }
  else if(s.k==='cab'){ rv=true; q=dbl? '¿Cómo competían de cabeza?' : '¿Cómo compite de cabeza?'; hint='En los puntos importantes y cuando va por detrás.'; body=esScale('cab',IX.cab,m,s.i); }
  else if(s.k==='fis'){ q='¿Cómo te encontraste físicamente?'; body=esScale('fis',IX.fis,m,s.i); }
  else if(s.k==='fac'){ q='¿Qué decidió el partido?'; hint='Puedes marcar varias.'; body=esChips('fac',IX.factor,m,s.i,true); }
  else if(s.k==='pista'){ q='¿Cómo estaba la pista?'; hint='Puedes marcar varias.'; body=esChips('pista',IX.pista,ES.x,'',true); }
  else if(s.k==='clima'){ q='¿Qué condiciones hubo?'; hint='Puedes marcar varias.'; body=esChips('clima',IX.clima,ES.x,'',true); }
  if(!eye) eye=ES_EYE[s.k]||'';
  const riv=rv&&m? String(m.riv||'').trim() : '';
  const firstOfRubber = s.i!=null && (st===0 || ES.steps[st-1].i!==s.i);
  const showHead = s.i!=null && (firstOfRubber || rv);
  const ok=esValid(s), skippable=s.k==='q';
  const goLbl = ok? (skippable && (ES.a[s.q.id]==null||ES.a[s.q.id]==='')? 'Saltar' : 'Siguiente') : s.k==='riv'? 'Escribe su nombre' : ES_SCALE5.has(s.k)? 'Elige una opción' : 'Marca al menos una';
  ov.innerHTML=`<div class="es-box">
    <header class="es-head">
      <div class="es-hrow"><span class="es-brand"><i></i>Encuesta postpartido · Jornada ${ES.j}</span><span class="es-num"><b>${st+1}</b>/${n}</span><button type="button" class="es-x" data-es-nav="later" aria-label="Seguir más tarde">✕</button></div>
      <div class="es-seg" style="grid-template-columns:repeat(${n},1fr)">${ES.steps.map((_,i)=>`<i class="${i<st?'d':i===st?'c':''}"></i>`).join('')}</div>
    </header>
    ${showHead? esHead(s.i) : ''}
    <main class="es-main ${ES.dir==='b'?'in-b':ES.dir==='f'?'in-f':''}">
      <div class="es-eye ${rv?'rv':''}">${esc(eye)}${riv? ' · '+esc(riv) : ''}</div>
      <h3 class="es-q">${esc(q)}</h3>
      ${hint? `<p class="es-hint">${esc(hint)}</p>` : ''}
      <div class="es-body">${body}</div>
      ${st===0? `<p class="es-note">Un par de minutos. Con tus respuestas se construyen tu informe de jugador y el informe del rival para el equipo, siempre en cifras agregadas.</p>` : ''}
    </main>
    <footer class="es-nav">
      ${st>0? `<button type="button" class="es-back" data-es-nav="back" aria-label="Atrás">←</button>` : ''}
      ${last? `<button type="button" class="es-go" data-es-nav="send" ${ok?'':'disabled'}>Enviar encuesta</button>`
            : `<button type="button" class="es-go" data-es-nav="next" ${ok?'':'disabled'}>${goLbl}</button>`}
    </footer></div>`;
  ES.dir='';
  ov.scrollTop=0;
  const inp=ov.querySelector('#es-riv'); if(inp && !inp.value && !matchMedia('(pointer:coarse)').matches) setTimeout(()=>inp.focus(),60);
}
function esDone(more){
  const ov=document.getElementById('es-ov'); if(!ov) return;
  ov.innerHTML=`<div class="es-box es-done">
    <div class="es-ok"><svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="52" class="c"/><path d="M38 62 L54 77 L84 45" class="k"/></svg></div>
    <h3>Encuesta enviada</h3>
    <p>${more? `Te queda ${more===1?'otra jornada':more+' jornadas'} por responder. Va rápido.` : 'Tu informe de jugador y el informe del rival se actualizan con lo que acabas de contar.'}</p>
    <button type="button" class="es-go" data-es-nav="${more?'nextsv':'close'}">${more?'Siguiente encuesta':'Volver a la app'}</button>
    ${more? '' : `<a class="es-link" href="#informe-${esc(me)}" data-es-nav="close">Ver mi informe</a>`}
  </div>`;
}
async function esSend(btn){
  const k=jid(ES.j), xr=ixClean(ES.x), a={...ES.a};
  Object.keys(a).forEach(q=>{ if(a[q]==null||a[q]==='') delete a[q]; });
  const body={j:{...(myBallot?.j||{}),[k]:{a,...(xr&&Object.keys(xr.m).length? {x:xr} : {}),at:Date.now()}}};
  btn.disabled=true; btn.textContent='Enviando…';
  try{ await trackWrite(B.set(SEASON_PATH+'/ballots/'+me,body)); myBallot=body; }
  catch(err){ btn.disabled=false; btn.textContent='Enviar encuesta'; toast('No se ha podido enviar. Revisa la conexión y pulsa otra vez.'); return; }
  try{ navigator.vibrate?.([10,40,14]); }catch(e){}
  ES.sent=true; esDone(pendingSurveys().length);
}

/* ---------- eventos ---------- */
document.addEventListener('click', e=>{
  if(!ES) return;
  const o=e.target.closest('[data-es]'), nav=e.target.closest('[data-es-nav]');
  if(o && !o.disabled){
    const mode=o.dataset.es, f=o.dataset.f, r=o.dataset.r, v=o.dataset.v, tgt= r!==''&&r!=null? esM(r) : ES.x, cur=ES.steps[ES.step];
    if(mode==='ans'){ const Q=surveyQuestions().find(x=>x.id===o.dataset.q); ES.a[o.dataset.q]= Q?.type==='scale'? +v : v; }
    else if(mode==='scale'||mode==='one') tgt[f]= mode==='one'&&tgt[f]===v? null : v;
    else if(mode==='tog'){ const arr=ixArr(tgt[f]).slice(), i=arr.indexOf(v); if(i>=0) arr.splice(i,1); else { arr.push(v); const op=IX_PAIR[f]; if(op&&tgt[op]) tgt[op]=ixArr(tgt[op]).filter(z=>z!==v); } tgt[f]=arr; }
    else if(mode==='riv') tgt.riv=v;
    esRender();
    // una sola respuesta (valoraciones, jugador): pasa sola a la siguiente
    const auto = mode==='scale' || (mode==='ans' && cur.k==='q' && cur.q.type!=='text');
    if(auto && ES.step<ES.steps.length-1){ const at=ES.step; clearTimeout(ES.tm); ES.tm=setTimeout(()=>{ if(ES && ES.step===at){ ES.step++; ES.dir='f'; esRender(); } },320); }
    return;
  }
  if(!nav) return;
  clearTimeout(ES.tm); const k=nav.dataset.esNav;
  if(k==='back'){ ES.step=Math.max(0,ES.step-1); ES.dir='b'; esRender(); }
  else if(k==='next'){ ES.step++; ES.dir='f'; esRender(); }
  else if(k==='send') esSend(nav);
  else if(k==='nextsv'){ const nx=pendingSurveys()[0]; if(nx!=null) esOpen(nx, !!myBallot?.j?.[jid(nx)]); else esClose(); }
  else if(k==='later'||k==='close'){ if(k==='later' && !ES.sent && !confirm('¿Seguir más tarde? Lo que has marcado no se guarda.')) return; esClose(); }
});
document.addEventListener('input', e=>{
  if(!ES) return; const el=e.target;
  if(el.id==='es-riv'){ esM(el.dataset.r).riv=el.value.slice(0,60); const go=document.querySelector('.es-go'); const ok=!!el.value.trim(); if(go&&go.dataset.esNav==='next'){ go.disabled=!ok; go.textContent=ok?'Siguiente':'Escribe su nombre'; } if(go&&go.dataset.esNav==='send') go.disabled=!ok;
    const hb=document.querySelector('.es-match .es-mt b'); if(hb) hb.textContent=el.value.trim()||clubName(persp(poloFix(ES.j)).rival); }
  else if(el.id==='es-txt'){ ES.a[el.dataset.q]=el.value.slice(0,400); const c=document.getElementById('es-cc'); if(c) c.textContent=ES.a[el.dataset.q].length;
    const go=document.querySelector('.es-go[data-es-nav=next]'); if(go) go.textContent=el.value.trim()? 'Siguiente' : 'Saltar'; }
});
document.addEventListener('keydown', e=>{ if(ES && e.key==='Enter' && e.target.id==='es-riv'){ e.preventDefault(); document.querySelector('.es-go:not([disabled])')?.click(); } });

/* Al abrir la app: si hay una encuesta pendiente, se abre sola (una vez por sesión y jornada) */
function esAutoOpen(){
  if(ES || !me || !authUser || document.querySelector('.pmodal.on, #lc-reply')) return;
  const r=route(); if(/^(encuesta-|admin|gestion|club)/.test(r)) return;
  const j=pendingSurveys()[0]; if(j==null) return;
  try{ if(sessionStorage.getItem('lc-es-'+jid(j))) return; }catch(e){}
  esOpen(j, !!myBallot?.j?.[jid(j)]);
}
setInterval(()=>{ if(!ES && typeof pendingSurveys==='function') { try{ esAutoOpen(); }catch(e){} } }, 4000);
