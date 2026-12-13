/* Respuesta de disponibilidad en un toque (enlace «?r=…» de la notificación o del correo).
   Sin iniciar sesión: el código del enlace solo sirve para que ese jugador responda a esa jornada (api/_reply.js).
   Se muestra encima de la app; «Abrir la app» quita el código y sigue con la app normal. */
(function () {
  var t = null;
  try { t = new URLSearchParams(location.search).get('r'); } catch (e) {}
  if (!t || !/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]{22}$/.test(t)) return;

  var css = '#lc-reply{position:fixed;inset:0;z-index:2147483000;background:#0F3B2E;color:#F1F4EF;display:flex;align-items:center;justify-content:center;padding:24px;padding-top:calc(24px + env(safe-area-inset-top));font-family:Archivo,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;-webkit-font-smoothing:antialiased}'
    + '#lc-reply .rc{width:100%;max-width:380px;text-align:center}'
    + '#lc-reply img{width:64px;height:64px;object-fit:contain;margin:0 auto 18px;display:block}'
    + '#lc-reply .k{font-size:12px;letter-spacing:.14em;text-transform:uppercase;color:#E2C47C;font-weight:700;margin:0 0 10px}'
    + '#lc-reply h1{font-size:28px;line-height:1.15;margin:0 0 8px;font-weight:800;letter-spacing:-.01em}'
    + '#lc-reply .m{color:#A9BDB3;font-size:15px;line-height:1.45;margin:0 0 26px}'
    + '#lc-reply .b{display:block;width:100%;border:0;border-radius:999px;padding:17px 20px;font-family:inherit;font-weight:700;font-size:17px;line-height:1;margin:0 0 12px;cursor:pointer;-webkit-tap-highlight-color:transparent;transition:transform .12s}'
    + '#lc-reply .b:active{transform:scale(.97)}'
    + '#lc-reply .y{background:#E2C47C;color:#13241E}'
    + '#lc-reply .n{background:transparent;color:#F1F4EF;box-shadow:inset 0 0 0 1.5px rgba(241,244,239,.45)}'
    + '#lc-reply .on{box-shadow:0 0 0 3px #F1F4EF}'
    + '#lc-reply .a{display:inline-block;margin-top:14px;color:#A9BDB3;font-size:14px;text-decoration:underline;background:none;border:0;font-family:inherit;cursor:pointer}'
    + '#lc-reply .ok{font-size:54px;line-height:1;margin:0 0 14px}'
    + '#lc-reply .sp{width:28px;height:28px;border-radius:50%;border:3px solid rgba(241,244,239,.25);border-top-color:#E2C47C;margin:30px auto;animation:lcr 0.8s linear infinite}'
    + '@keyframes lcr{to{transform:rotate(360deg)}}';
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  var box = document.createElement('div'); box.id = 'lc-reply'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-live', 'polite');
  box.innerHTML = '<div class="rc"><img src="/img/escudo-sm.webp" alt=""><div class="sp"></div></div>';
  var mount = function () { (document.body || document.documentElement).appendChild(box); };
  if (document.body) mount(); else document.addEventListener('DOMContentLoaded', mount);

  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var openApp = function () { location.replace('/' + (location.hash || '')); };
  var fecha = function (i) {
    if (!i.date) return '';
    var d = new Date(i.date + 'T12:00:00'), s = d.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' });
    return s.charAt(0).toUpperCase() + s.slice(1) + (i.time ? ', ' + i.time + ' h' : '');
  };
  var head = function (i) {
    return '<img src="/img/escudo-sm.webp" alt=""><p class="k">' + esc(i.team) + ' · Jornada ' + esc(i.j) + '</p>'
      + '<h1>' + (i.home ? esc(i.team) + ' – ' + esc(i.rival) : esc(i.rival) + ' – ' + esc(i.team)) + '</h1>'
      + '<p class="m">' + esc(fecha(i)) + (fecha(i) ? ' · ' : '') + (i.home ? 'En casa' : 'Fuera') + '</p>';
  };
  var show = function (html) { box.innerHTML = '<div class="rc">' + html + '</div>'; var a = box.querySelector('[data-open]'); if (a) a.onclick = openApp; };
  var fail = function (msg) { show('<img src="/img/escudo-sm.webp" alt=""><h1>No se ha podido abrir</h1><p class="m">' + esc(msg) + '</p><button class="b y" data-open>Abrir la app</button>'); };

  function ask(i) {
    var hi = i.first ? 'Hola ' + esc(i.first) + ', ¿puedes jugar?' : '¿Puedes jugar?';
    if (!i.open) {
      show(head(i) + '<p class="m">' + (i.answer ? 'Tu respuesta: <b>' + (i.answer === 'yes' ? 'puedes jugar' : 'no puedes') + '</b>. ' : '')
        + 'La disponibilidad de esta jornada ya está cerrada. Si algo cambia, habla con tu capitán.</p><button class="b y" data-open>Abrir la app</button>');
      return;
    }
    show(head(i) + '<p class="m" style="margin-top:-12px;color:#F1F4EF;font-size:17px">' + hi + '</p>'
      + '<button class="b y' + (i.answer === 'yes' ? ' on' : '') + '" data-v="yes">Puedo</button>'
      + '<button class="b n' + (i.answer === 'no' ? ' on' : '') + '" data-v="no">No puedo</button>'
      + (i.answer ? '<p class="m" style="margin:6px 0 0">Ya respondiste: <b>' + (i.answer === 'yes' ? 'puedes' : 'no puedes') + '</b>. Puedes cambiarlo.</p>' : '')
      + '<button class="a" data-open>Abrir la app</button>');
    Array.prototype.forEach.call(box.querySelectorAll('[data-v]'), function (b) {
      b.onclick = function () { send(i, b.getAttribute('data-v')); };
    });
  }
  function send(i, v) {
    show('<img src="/img/escudo-sm.webp" alt=""><div class="sp"></div>');
    fetch('/api/avail-reply', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ t: t, v: v }) })
      .then(function (r) { return r.json().then(function (x) { return { ok: r.ok, s: r.status, x: x }; }); })
      .then(function (r) {
        if (r.s === 409) return ask(Object.assign({}, i, r.x, { open: false }));
        if (!r.ok) return fail('No hemos podido guardar tu respuesta. Prueba otra vez o respóndela en la app.');
        try { navigator.vibrate && navigator.vibrate(v === 'yes' ? [10, 40, 14] : 10); } catch (e) {}
        show('<p class="ok">' + (v === 'yes' ? '🎾' : '👍') + '</p><h1>' + (v === 'yes' ? 'Anotado: juegas' : 'Anotado: no puedes') + '</h1>'
          + '<p class="m">' + esc(i.team) + ' · Jornada ' + esc(i.j) + '. ' + (v === 'yes' ? 'Tu capitán ya lo ve.' : 'Gracias por avisar, tu capitán ya lo ve.') + '</p>'
          + '<button class="b y" data-open>Abrir la app</button><button class="a" data-back>Cambiar mi respuesta</button>');
        var back = box.querySelector('[data-back]'); if (back) back.onclick = function () { ask(Object.assign({}, i, { answer: v })); };
      })
      .catch(function () { fail('Sin conexión. Prueba otra vez en un momento.'); });
  }

  fetch('/api/avail-reply?t=' + encodeURIComponent(t), { cache: 'no-store' })
    .then(function (r) { return r.json().then(function (x) { return { ok: r.ok, x: x }; }); })
    .then(function (r) { if (!r.ok) return fail('Este enlace no es válido o ya no está disponible. Responde desde la app.'); ask(r.x); })
    .catch(function () { fail('Sin conexión. Prueba otra vez en un momento.'); });
})();
