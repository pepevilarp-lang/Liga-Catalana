
/* ===================== CRÓNICA DE LA ELIMINATORIA (la voz de la sección) =====================
   Tras cada eliminatoria, el capitán puede publicar una crónica con foto: la IA propone el texto a partir de los
   resultados confirmados y el capitán lo revisa antes de publicarlo. Se ve dentro de la jornada (no ocupa pestañas
   ni pantallas nuevas) y se comparte como imagen vertical (9:16) para WhatsApp o Instagram.
   Datos: tie(j).story = {kicker, title, text, pub, ai, at, by}. Foto: photos[storyPid(j)] (Vercel Blob o Firestore). */
var storyDraft={};                  // borradores del editor, por jornada (sobreviven a los repintados)
function storyPid(j){ return ('_m-'+String(SEASON_PATH.split('/')[1]||'t')+'-'+j).replace(/[^\w-]/g,'').slice(0,60); }
function storyOf(j){ const s=tie(j)?.story; return s && s.title? s : null; }
function storyPub(j){ const s=storyOf(j); return s && s.pub? s : null; }
function storyCoverId(j,draft){ const d=draft? storyDraft[j] : null, c=(d&&d.photo!==undefined)? d.photo : storyOf(j)?.photo; return c && photos[c]? c : storyPid(j); }
function storyPhoto(j,draft){ const p=photos[storyCoverId(j,draft)]; return p? (p.d||p.t) : null; }
function storyCut(s,n){ s=String(s||'').replace(/\s+/g,' ').trim(); return s.length>n? s.slice(0,n-1).replace(/\s+\S*$/,'')+'…' : s; }

/* ---- Hechos de la jornada: lo único que la IA puede usar ---- */
function polePos(upto){ const r=standings(upto,true).find(x=>x.id===POLO); return r && r.pj? r.pos : null; }
function storyFacts(j, nota){
  const f=poloFix(j), p=persp(f), t=tie(j)||blankTie(), tr=tieFromRubbers(j)||{}, pub=S.published[jid(j)]||{};
  const partidos=t.rubbers.map((r,i)=>({r,i,c:rubberCalc(r)})).filter(x=>x.c.res).map(({r,i,c})=>({
    partido:RUBBERS[i].label, jugadores:(r.polo||[]).map(pname), resultado:c.res==='W'?'gana':'pierde',
    marcador:c.sets.map(s=>s.join('-')).join(' ')||null, tres_sets:c.three, remontada:c.comeback, nota:r.note||null }));
  const seq=S.fixtures.filter(x=>(x.home===POLO||x.away===POLO)&&isPlayed(x)&&x.j<=j).sort((a,b)=>a.j-b.j).map(x=>{ const q=persp(x); return q.ps>q.rs?'W':'L'; });
  let racha=0; for(let i=seq.length-1;i>=0&&seq[i]===seq.at(-1);i--) racha++;
  return { club:CLUB.name, equipo:curTeam()?.name||US, nombre_corto:US, rival:clubName(p.rival), jornada:j, fecha:f.date,
    lugar:p.home?'en casa':'fuera, en las pistas del rival', resultado:`${p.ps}-${p.rs}`, gana:p.ps>p.rs,
    dobles_decisivo:!!tr.needsDoubles, partidos, mvp:pub.mvp? pname(pub.mvp) : null,
    clasificacion:{ antes:j>1? polePos(j-1) : null, despues:polePos(j), equipos:S.teams.length },
    racha:seq.length? {tipo:seq.at(-1)==='W'?'victorias':'derrotas', seguidas:racha} : null,
    nota_del_capitan:nota? storyCut(nota,300) : null,
    frases_del_equipo:momentsOf(j).filter(m=>m.t).slice(-6).map(m=>({autor:m.pid? pname(m.pid) : 'el club', frase:storyCut(m.t,160)})) };
}
// Sin IA (vista previa, IA sin configurar o error): texto sobrio a partir de la crónica automática
function storyLocal(j){
  const f=poloFix(j), p=persp(f), c=cronica(j), tr=tieFromRubbers(j)||{}, t=tie(j)||blankTie(), win=p.ps>p.rs, rv=clubName(p.rival);
  const cb=t.rubbers.some(r=>rubberCalc(r).comeback), dbl=t.rubbers.find(r=>r.type==='D'), dRes=dbl? rubberCalc(dbl).res : null;
  const kicker= tr.needsDoubles&&dRes? 'Decidido en el dobles' : cb&&win? 'Remontada' : p.rs===0? 'Pleno del equipo' : win? (p.home?'Victoria en casa':'Victoria fuera') : 'Jornada exigente';
  const title= win? (p.home? `El ${US} suma en casa frente al ${rv}` : `El ${US} gana en las pistas del ${rv}`) : `El ${rv} se lleva una eliminatoria disputada`;
  return {kicker, title:storyCut(title,70), text:storyCut(c?.txt||'',420), ai:false};
}
async function storyAI(j){
  storySync(j); const d=storyDraft[j]||{};
  if(B.mode!=='firebase'){ Object.assign(d,storyLocal(j)); storyDraft[j]=d; renderQuiet(); return toast('Vista previa: texto de ejemplo sin IA'); }
  ui.storyBusy=j; renderQuiet();
  try{ const tok=await B.idToken(); const r=await fetch('/api/extract',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+tok},body:JSON.stringify({kind:'cronica',facts:storyFacts(j,d.nota)})});
    const x=await r.json().catch(()=>({})); if(!r.ok) throw new Error(x.error||('Error '+r.status));
    Object.assign(d,{kicker:x.data.kicker, title:x.data.title, text:x.data.text, ai:true}); storyDraft[j]=d; toast('Propuesta lista: revísala antes de publicar');
  }catch(e){ Object.assign(d,storyLocal(j)); storyDraft[j]=d; toast('La IA no ha respondido: te dejamos un texto base para editar'); }
  ui.storyBusy=null; renderQuiet();
}

/* ---- Editor (panel del capitán, pestaña «Postpartido») ---- */
function storySync(j){ const box=document.querySelector(`.st-ed[data-j="${j}"]`); if(!box) return; const d=storyDraft[j]||(storyDraft[j]={});
  box.querySelectorAll('[data-f]').forEach(el=>{ d[el.dataset.f]=el.value; }); }
document.addEventListener('input',e=>{ const el=e.target.closest?.('.st-ed [data-f]'); if(!el) return; const j=+el.closest('.st-ed').dataset.j; (storyDraft[j]||(storyDraft[j]={}))[el.dataset.f]=el.value; });
function storyEditor(j){
  const s=storyOf(j), d=storyDraft[j]||(storyDraft[j]=s? {...s} : {}), ph=storyPhoto(j,true), busy=ui.storyBusy===j, has=!!(d.title||d.text);
  const state= s?.pub? `<span class="st-pill on">Publicada</span>` : s? `<span class="st-pill">Borrador</span>` : '';
  return `<div class="st-ed" data-j="${j}">
    <div class="st-ed-ph ${ph?'has':''}">${ph? `<img src="${esc(ph)}" alt="Foto de la eliminatoria">` : `<span>Foto de la eliminatoria</span>`}
      <button class="btn sm ${ph?'ghost st-on-ph':'brass'}" data-act="story-photo" data-j="${j}">${ph?'Subir otra':'Añadir foto'}</button></div>
    ${coverPicker(j)}
    <div class="st-ed-b">
      <div class="row" style="justify-content:space-between"><b>Crónica de la jornada</b>${state}</div>
      <label class="f">Algo a destacar <span class="muted">(opcional)</span></label>
      <input type="text" data-f="nota" maxlength="300" value="${esc(d.nota||'')}" placeholder="Debut de Marc en individuales, último partido de la temporada en casa…">
      <button class="btn ${has?'ghost':'brass'} st-ai" data-act="story-ai" data-j="${j}" ${busy?'disabled':''}>${busy? '<span class="st-dots">Escribiendo</span>' : has? 'Volver a escribir con IA' : 'Escribir con IA'}</button>
      ${has? `<div class="st-fields">
        <label class="f">Antetítulo</label><input type="text" data-f="kicker" maxlength="40" value="${esc(d.kicker||'')}">
        <label class="f">Titular</label><input type="text" data-f="title" maxlength="80" value="${esc(d.title||'')}">
        <label class="f">Texto</label><textarea data-f="text" maxlength="600" rows="4">${esc(d.text||'')}</textarea></div>
      <div class="row" style="margin-top:14px;flex-wrap:wrap"><button class="btn brass" data-act="story-save" data-j="${j}">${s?.pub? 'Guardar cambios' : 'Publicar'}</button>
        <button class="btn ghost" data-act="story-open" data-j="${j}" data-draft="1">Ver la story</button>
        ${s?.pub? `<button class="btn ghost sm" data-act="story-hide" data-j="${j}">Retirar</button>` : ''}</div>` : ''}
      <p class="muted small" style="margin:12px 0 0">La IA solo usa los resultados de la jornada. Nada se publica hasta que lo revises.</p>
    </div></div>`;
}
function storySave(j){
  storySync(j); const d=storyDraft[j]||{}, title=storyCut(d.title,80), text=storyCut(d.text,600);
  if(!title) return toast('Falta el titular'); if(!text) return toast('Falta el texto');
  const t=ensureTie(j), was=t.story?.pub; t.story={kicker:storyCut(d.kicker,40), title, text, photo:storyCoverId(j,true), pub:true, ai:!!d.ai, at:Date.now(), by:me||null};
  storyDraft[j]={...t.story, nota:d.nota}; saveState(was? 'Crónica actualizada' : 'Crónica publicada');
}
function storyHide(j){ const t=ensureTie(j); if(t.story){ t.story={...t.story,pub:false}; saveState('Crónica retirada'); } }
function storyAct(a,el){
  const j=+el.dataset.j; if(!j) return false;
  if(a==='story-ai') storyAI(j);
  else if(a==='story-save') storySave(j);
  else if(a==='story-hide') storyHide(j);
  else if(a==='story-photo'){ storySync(j); (storyDraft[j]||(storyDraft[j]={})).photo=storyPid(j); openCropper(storyPid(j), true); }
  else if(a==='story-cover'){ storySync(j); (storyDraft[j]||(storyDraft[j]={})).photo=el.dataset.id; renderQuiet(); }
  else if(a==='story-mom-add') openMomentModal(j);
  else if(a==='story-mom-pick') $('.mom-file')?.click();
  else if(a==='story-mom-post') momentPost(j);
  else if(a==='story-mom-view') openMomentView(j, el.dataset.id);
  else if(a==='story-mom-del') momentDel(j, el.dataset.id);
  else if(a==='story-open'){ if(el.dataset.draft) storySync(j); openStoryModal(j, !!el.dataset.draft); }
  else if(a==='story-dl'||a==='story-share') storyExport(j, a==='story-share'?'share':'dl', $('.pmodal canvas'));
  else return false;
  return true;
}

/* ---- Vista: dentro de la jornada, bajo el marcador ---- */
function storyCard(j){
  const s=storyPub(j); if(!s) return ''; const ph=storyPhoto(j), mvp=S.published[jid(j)]?.mvp;
  return `<article class="story ${ph?'has-ph':''}">
    ${ph? `<div class="story-ph"><img src="${esc(ph)}" alt="Foto de la eliminatoria" loading="lazy"></div>` : ''}
    <div class="story-b">${s.kicker? `<span class="story-k">${esc(s.kicker)}</span>` : ''}
      <h2 class="story-t">${esc(s.title)}</h2><p class="story-x">${esc(s.text)}</p>
      <div class="story-f">${mvp? `<span class="story-mvp">MVP · ${esc(pname(mvp))}</span>` : '<span></span>'}
        <span class="row">${canManage? `<button class="textlink" data-act="go-admin" data-j="${j}" data-t="post">Editar</button>` : ''}<button class="btn sm brass" data-act="story-open" data-j="${j}">Compartir</button></span></div>
      <small class="story-src">${s.ai? 'Escrita con IA a partir de los resultados y revisada por el capitán.' : 'Crónica del capitán.'}</small></div></article>`;
}

/* ---- Imagen vertical 1080×1920 para stories ---- */
function wrapLines(g,txt,maxW,maxL){ const words=String(txt||'').split(/\s+/).filter(Boolean), out=[]; let cur='';
  words.forEach(w=>{ const t=cur? cur+' '+w : w; if(g.measureText(t).width<=maxW || !cur) cur=t; else { out.push(cur); cur=w; } }); if(cur) out.push(cur);
  if(out.length>maxL){ out.length=maxL; out[maxL-1]=out[maxL-1].replace(/\s+\S*$/,'')+'…'; } return out; }
async function drawStory(cv,j,draft){
  const W=1080,H=1920,M=80; cv.width=W; cv.height=H; const g=cv.getContext('2d');
  try{ await Promise.all([document.fonts.load('800 80px Archivo'),document.fonts.load('600 40px Archivo')]); }catch(e){}
  const s=draft? {...(storyOf(j)||{}),...(storyDraft[j]||{})} : (storyPub(j)||storyLocal(j)), f=poloFix(j), p=persp(f), mvp=S.published[jid(j)]?.mvp, win=p.ps>p.rs;
  const native='fontStretch' in g, font=(w,sz,cond)=>{ g.font=`${w} ${sz}px Archivo, Arial, sans-serif`; if(native) g.fontStretch=cond?'condensed':'normal'; };
  // Composición de abajo arriba: pie, titular, antetítulo, rival, marcador
  const footY=H-M; font(800,76,true); const tl=wrapLines(g,s.title,W-M*2,3), lh=84, tY=footY-118, t0=tY-lh*(tl.length-1);
  const kY=t0-112, rY=kY-96, sY=rY-78, eY=sY-262;
  g.fillStyle='#0A2A20'; g.fillRect(0,0,W,H);
  const im=await loadImg(storyPhoto(j));
  if(im){ const ph=Math.min(H,eY+260); coverImg(g,im,0,0,W,ph,.5,.4);
    let gr=g.createLinearGradient(0,ph*.45,0,ph); gr.addColorStop(0,'rgba(10,42,32,0)'); gr.addColorStop(1,'rgba(10,42,32,1)'); g.fillStyle=gr; g.fillRect(0,0,W,ph);
    gr=g.createLinearGradient(0,0,0,300); gr.addColorStop(0,'rgba(6,24,18,.7)'); gr.addColorStop(1,'rgba(6,24,18,0)'); g.fillStyle=gr; g.fillRect(0,0,W,300); }
  else { let rg=g.createRadialGradient(W*.2,H*.12,0,W*.2,H*.12,W); rg.addColorStop(0,'rgba(42,122,95,.5)'); rg.addColorStop(1,'rgba(42,122,95,0)'); g.fillStyle=rg; g.fillRect(0,0,W,H);
    g.save(); g.strokeStyle='rgba(226,196,124,.14)'; g.lineWidth=3; const cx=M, cy=M*2.4, cw=W-M*2, ch=eY-cy-80; g.strokeRect(cx,cy,cw,ch); g.strokeRect(cx+cw*.12,cy,cw*.76,ch);
    g.beginPath(); g.moveTo(cx+cw*.12,cy+ch*.3); g.lineTo(cx+cw*.88,cy+ch*.3); g.moveTo(cx+cw*.12,cy+ch*.7); g.lineTo(cx+cw*.88,cy+ch*.7); g.moveTo(W/2,cy+ch*.3); g.lineTo(W/2,cy+ch*.7); g.stroke(); g.restore(); }
  // Cabecera: escudo y club
  const ci=await loadImg(ASSET.crestSm); let hx=M; if(ci){ const h=84, w=h*ci.width/ci.height; g.drawImage(ci,M,M-10,w,h); hx=M+w+22; }
  dtext(g,String(CLUB.name||'').toUpperCase(),hx,M+26,{size:26,weight:700,color:'#E2C47C',maxW:W-hx-M,ls:3});
  dtext(g,'Sección de tenis',hx,M+62,{size:26,weight:500,color:'#D9E3DD',maxW:W-hx-M});
  // Marcador
  dtext(g,`LLIGA CATALANA · JORNADA ${j}`,M,eY,{size:28,weight:700,color:'#E2C47C',ls:5,maxW:W-M*2});
  dtext(g,`${p.ps}–${p.rs}`,M-6,sY,{size:250,weight:800,cond:true,color:win?'#F1F4EF':'#D9E3DD'});
  dtext(g,`${US} contra ${clubName(p.rival)} · ${p.home?'En casa':'Fuera'}`,M,rY,{size:38,weight:600,color:'#A9BDB3',maxW:W-M*2});
  // Antetítulo en píldora
  if(s.kicker){ font(700,30,false); if('letterSpacing' in g) g.letterSpacing='2px'; const k=String(s.kicker).toUpperCase(), kw=Math.min(W-M*2,g.measureText(k).width+48), kh=56;
    g.fillStyle='#E2C47C'; rrect(g,M,kY-kh+12,kw,kh,kh/2); g.fill(); if('letterSpacing' in g) g.letterSpacing='0px';
    dtext(g,k,M+24,kY-6,{size:30,weight:700,color:'#0A2A20',ls:2,maxW:kw-48}); }
  // Titular
  font(800,76,true); g.fillStyle='#FFFFFF'; g.textAlign='left'; g.textBaseline='alphabetic'; tl.forEach((l,i)=>g.fillText(l,M,t0+i*lh));
  // Pie
  g.fillStyle='rgba(226,196,124,.35)'; g.fillRect(M,footY-64,W-M*2,2);
  dtext(g,fdate(f,{day:'numeric',month:'long',year:'numeric'}),M,footY,{size:28,weight:500,color:'#A9BDB3'});
  if(mvp) dtext(g,'MVP · '+pname(mvp),W-M,footY,{size:30,weight:700,color:'#E2C47C',align:'right',maxW:(W-M*2)*.6});
}
function openStoryModal(j,draft){
  let m=$('.pmodal'); if(!m){ m=document.createElement('div'); m.className='pmodal'; m.setAttribute('role','dialog'); m.setAttribute('aria-modal','true'); document.body.appendChild(m); }
  m.innerHTML=`<div class="pmbox st-modal"><div class="row" style="justify-content:space-between"><b>Story de la jornada ${j}</b><button class="iconbtn" data-act="pm-close" aria-label="Cerrar">✕</button></div>
    <canvas class="pcanvas" style="margin-top:12px"></canvas><div class="row" style="margin-top:12px"><button class="btn brass" data-act="story-dl" data-j="${j}">Descargar</button>${navigator.share?`<button class="btn" data-act="story-share" data-j="${j}">Compartir</button>`:''}</div>
    ${draft&&!storyPub(j)? '<p class="muted small" style="margin:10px 0 0">Vista previa del borrador: aún no está publicada.</p>' : ''}</div>`;
  m.classList.add('on'); document.body.style.overflow='hidden'; drawStory(m.querySelector('canvas'),j,draft);
}
async function storyExport(j,how,cv){
  if(!cv){ cv=document.createElement('canvas'); await drawStory(cv,j); }
  const blob=await posterBlob(cv); if(!blob) return toast('No se ha podido generar la imagen');
  const name=`cronica-${slug(US)}-j${j}.png`, file=new File([blob],name,{type:'image/png'});
  if(how==='share' && navigator.canShare && navigator.canShare({files:[file]})){ try{ await navigator.share({files:[file],title:storyPub(j)?.title||('Jornada '+j)}); }catch(e){} return; }
  const url=URL.createObjectURL(blob), a=document.createElement('a'); a.href=url; a.download=name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(url),4000);
  if(how==='share') toast('Este navegador no comparte imágenes: se ha descargado');
}

/* ===================== MOMENTOS DEL EQUIPO: fotos y frases de los jugadores =====================
   Cualquier jugador del equipo publica fotos y frases de la jornada (por /api/photo, que comprueba que es del equipo).
   Se ven en la jornada; el capitán puede usar una foto como portada de la crónica y la IA puede citar sus frases.
   Datos: S.moments['j<N>'] = [{id, pid, t, ph, at}], foto en photos/<ph>. Borran su autor, los capitanes o la gestión. */
var momDraft=null;
function momentsOf(j){ const l=(S.moments||{})[jid(j)]; return Array.isArray(l)? l.slice().sort((a,b)=>a.at-b.at) : []; }
function canMoment(){ return !!(me && ((S.memberIds||[]).includes(me) || canManage)); }
function momentOpen(f){ return !!f && (isPlayed(f) || Date.now()>kickoff(f).getTime()-3*3600e3); }
function coverPicker(j){
  const cur=storyCoverId(j,true), list=momentsOf(j).filter(m=>m.ph && photos[m.ph]); if(!list.length) return '';
  const own=photos[storyPid(j)]? [{ph:storyPid(j),pid:null}] : [];
  return `<div class="st-covers"><span class="muted small">Portada: fotos del equipo</span><div class="st-cv-row">${[...own,...list].map(m=>`<button class="st-cv ${m.ph===cur?'on':''}" data-act="story-cover" data-j="${j}" data-id="${esc(m.ph)}" aria-pressed="${m.ph===cur}" aria-label="Usar esta foto de portada"><img src="${esc(photos[m.ph].t||photos[m.ph].d)}" alt=""></button>`).join('')}</div></div>`;
}
function momentsBlock(j){
  const f=poloFix(j); if(!momentOpen(f)) return ''; const list=momentsOf(j), can=canMoment();
  if(!list.length && !can) return '';
  const card=m=>{ const ph=m.ph&&photos[m.ph], who=m.pid? esc(pname(m.pid).split(' ')[0]) : 'Club';
    return ph? `<button class="mom" data-act="story-mom-view" data-j="${j}" data-id="${esc(m.id)}"><img src="${esc(ph.t||ph.d)}" alt="${esc(m.t||'Foto de la jornada')}" loading="lazy">${m.t? `<span class="mom-q">${esc(m.t)}</span>` : ''}<span class="mom-a">${who}</span></button>`
      : `<button class="mom txt" data-act="story-mom-view" data-j="${j}" data-id="${esc(m.id)}"><span class="mom-qm" aria-hidden="true">“</span><span class="mom-q">${esc(m.t)}</span><span class="mom-a">${who}</span></button>`; };
  return `<section class="sec"><div class="sec-h"><h2>Momentos del equipo</h2>${can? `<button class="textlink" data-act="story-mom-add" data-j="${j}">Añadir</button>` : ''}</div>
    ${list.length? `<div class="mom-grid stagger">${list.map(card).join('')}</div>` : `<button class="mom-empty" data-act="story-mom-add" data-j="${j}"><b>Comparte la jornada</b><span>Una foto, una frase del vestuario, lo que se vivió en la pista.</span></button>`}</section>`;
}
function openMomentModal(j){
  momDraft={j, full:null, thumb:null, prev:null};
  let m=$('.pmodal'); if(!m){ m=document.createElement('div'); m.className='pmodal'; m.setAttribute('role','dialog'); m.setAttribute('aria-modal','true'); document.body.appendChild(m); }
  m.innerHTML=`<div class="pmbox mom-modal"><div class="row" style="justify-content:space-between"><b>Momento de la jornada ${j}</b><button class="iconbtn" data-act="pm-close" aria-label="Cerrar">✕</button></div>
    <button class="mom-drop" data-act="story-mom-pick" data-j="${j}"><span>Añadir una foto</span><small>Opcional</small></button><input type="file" accept="image/*" class="mom-file" hidden>
    <label class="f">Una frase <span class="muted">(opcional)</span></label><textarea class="mom-text" maxlength="160" rows="3" placeholder="El dobles se jugó con la pista llena…"></textarea>
    <p class="muted small" style="margin:8px 0 0">Lo verá todo el equipo. Habla siempre con respeto de compañeros y rivales.</p>
    <div class="row" style="margin-top:14px"><button class="btn brass" data-act="story-mom-post" data-j="${j}">Publicar</button><button class="btn ghost" data-act="pm-close">Cancelar</button></div></div>`;
  m.classList.add('on'); document.body.style.overflow='hidden';
}
document.addEventListener('change',async e=>{ const el=e.target; if(!el.classList?.contains('mom-file')||!momDraft) return; const f=el.files?.[0]; if(!f) return;
  const url=URL.createObjectURL(f), im=await loadImg(url); if(!im) return toast('No se ha podido abrir la imagen');
  const k=Math.min(1,1600/Math.max(im.width,im.height)), c=document.createElement('canvas'); c.width=Math.round(im.width*k); c.height=Math.round(im.height*k); const g=c.getContext('2d'); g.imageSmoothingQuality='high'; g.drawImage(im,0,0,c.width,c.height);
  momDraft.full=encImg(c,420000); momDraft.thumb=encImg(scaledCanvas(c,480),40000);
  const d=$('.mom-drop'); if(d){ d.classList.add('has'); d.innerHTML=`<img src="${momDraft.thumb}" alt=""><small>Cambiar</small>`; } });
async function momentPost(j){
  const text=String($('.mom-text')?.value||'').replace(/\s+/g,' ').trim().slice(0,160); if(!text && !momDraft?.full) return toast('Añade una foto o una frase');
  const btn=$('[data-act=story-mom-post]'); if(btn){ btn.disabled=true; btn.textContent='Publicando…'; }
  if(B.mode!=='firebase'){ const id='_p-'+Date.now().toString(36); let ph=null; if(momDraft?.full){ ph=id; photos[id]={d:momDraft.full,t:momDraft.thumb}; }
    (S.moments ||= {}); (S.moments[jid(j)] ||= []).push({id,pid:me||null,t:text,ph,at:Date.now()}); closePosterModal(); renderQuiet(); return toast('Momento publicado'); }
  try{ const tok=await B.idToken(); const r=await fetch('/api/photo',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+tok,'X-Club':CLUB.id},
      body:JSON.stringify({kind:'moment', season:SEASON_PATH.split('/')[1], j, text, full:momDraft?.full||null, thumb:momDraft?.thumb||null})});
    const x=await r.json().catch(()=>({})); if(!r.ok) throw new Error(x.error||('Error '+r.status));
    if(x.ph && momDraft?.full) photos[x.ph]=photos[x.ph]||{d:momDraft.full,t:momDraft.thumb};
    (S.moments ||= {}); const l=(S.moments[jid(j)] ||= []); if(!l.some(m=>m.id===x.id)) l.push(x);
    closePosterModal(); renderQuiet(); toast('Momento publicado');
  }catch(e){ toast('No se ha podido publicar: '+(e.message||e)); if(btn){ btn.disabled=false; btn.textContent='Publicar'; } }
}
function openMomentView(j,id){
  const mo=momentsOf(j).find(x=>x.id===id); if(!mo) return; const ph=mo.ph&&photos[mo.ph], mine=mo.pid&&mo.pid===me, del=mine||canPrivate||isManager;
  let m=$('.pmodal'); if(!m){ m=document.createElement('div'); m.className='pmodal'; m.setAttribute('role','dialog'); m.setAttribute('aria-modal','true'); document.body.appendChild(m); }
  m.innerHTML=`<div class="pmbox mom-view"><div class="row" style="justify-content:space-between"><b>${mo.pid? esc(pname(mo.pid)) : 'Club'}</b><button class="iconbtn" data-act="pm-close" aria-label="Cerrar">✕</button></div>
    ${ph? `<img class="mom-big" src="${esc(ph.d||ph.t)}" alt="${esc(mo.t||'Foto de la jornada')}">` : ''}${mo.t? `<p class="mom-say">${esc(mo.t)}</p>` : ''}
    <div class="row" style="justify-content:space-between;margin-top:12px"><span class="muted small">Jornada ${j} · ${esc(relTime(mo.at))}</span>${del? `<button class="btn ghost sm" data-act="story-mom-del" data-j="${j}" data-id="${esc(id)}">Borrar</button>` : ''}</div></div>`;
  m.classList.add('on'); document.body.style.overflow='hidden';
}
async function momentDel(j,id){
  const drop=()=>{ const l=(S.moments||{})[jid(j)]; if(l) S.moments[jid(j)]=l.filter(m=>m.id!==id); closePosterModal(); renderQuiet(); };
  if(B.mode!=='firebase'){ drop(); return toast('Momento borrado'); }
  try{ const tok=await B.idToken(); const r=await fetch('/api/photo',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+tok,'X-Club':CLUB.id},body:JSON.stringify({kind:'moment-del', season:SEASON_PATH.split('/')[1], j, id})});
    const x=await r.json().catch(()=>({})); if(!r.ok) throw new Error(x.error||('Error '+r.status)); drop(); toast('Momento borrado');
  }catch(e){ toast('No se ha podido borrar: '+(e.message||e)); }
}
