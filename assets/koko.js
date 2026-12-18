/* Koko, la mascota de Cataloko: saluda en la portada y ayuda a las nuevas clientas a crear su tienda.
 * Solo registra tiendas nuevas. No cambia ni recupera contraseñas (eso lo hace el administrador). */
(function () {
  const NAVY = '#1E2547', CORAL = '#EF4452', CORAL_L = '#FF6B78', SKIN = '#FFD9CF';
  const arm = (d) => `<path d="${d}" fill="none" stroke="${NAVY}" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>`;
  const hand = (x, y, r = 10) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${SKIN}" stroke="${NAVY}" stroke-width="4"/>`;

  const POSES = {
    saluda: {
      arms: arm('M46 128 Q26 142 30 166') + hand(30, 168) +
        `<g class="koko-wave">${arm('M154 120 Q182 96 176 64') + hand(176, 60)}<path d="M188 46 q8 -6 12 2 M192 62 q9 -2 10 6" fill="none" stroke="${NAVY}" stroke-width="3.5" stroke-linecap="round"/></g>`,
      mouth: 'M84 128 Q100 146 116 128', eyes: 'normal'
    },
    senala: {
      arms: arm('M46 128 Q28 140 32 164') + hand(32, 166) + arm('M154 124 Q178 120 198 108') + hand(201, 106),
      mouth: 'M86 128 Q100 142 114 128', eyes: 'right'
    },
    celebra: {
      arms: arm('M46 118 Q20 96 26 62') + hand(26, 58) + arm('M154 118 Q180 96 174 62') + hand(174, 58) +
        `<g fill="${CORAL}"><circle cx="10" cy="40" r="4"/><circle cx="194" cy="30" r="4"/></g><g fill="#F5B93E"><rect x="36" y="22" width="8" height="8" rx="2" transform="rotate(20 40 26)"/><rect x="158" y="18" width="8" height="8" rx="2" transform="rotate(-15 162 22)"/></g>`,
      mouth: 'M80 124 Q100 152 120 124 Z', eyes: 'happy'
    },
    celular: {
      arms: arm('M46 128 Q40 150 70 158') + arm('M154 128 Q160 150 130 158') +
        `<rect x="78" y="136" width="44" height="66" rx="8" fill="${NAVY}"/><rect x="83" y="142" width="34" height="50" rx="4" fill="#fff"/><rect x="88" y="148" width="24" height="6" rx="2" fill="${CORAL}"/><rect x="88" y="158" width="11" height="11" rx="2" fill="#FDD5CF"/><rect x="101" y="158" width="11" height="11" rx="2" fill="#D6E6F5"/><rect x="88" y="172" width="11" height="11" rx="2" fill="#E3F3E8"/><rect x="101" y="172" width="11" height="11" rx="2" fill="#FDF0D2"/>` +
        hand(72, 160, 9) + hand(128, 160, 9),
      mouth: 'M90 124 Q100 132 110 124', eyes: 'down'
    },
    piensa: {
      arms: arm('M46 128 Q28 140 32 164') + hand(32, 166) + arm('M154 126 Q150 150 122 142') + hand(118, 138) +
        `<g fill="#fff" stroke="${NAVY}" stroke-width="3"><circle cx="176" cy="54" r="5"/><circle cx="190" cy="36" r="8"/></g>`,
      mouth: 'M88 130 Q100 126 112 130', eyes: 'up'
    },
    ok: {
      arms: arm('M46 128 Q28 140 32 164') + hand(32, 166) + arm('M154 126 Q178 118 180 96') + hand(180, 92, 11) +
        `<path d="M180 82 v-12" stroke="${NAVY}" stroke-width="7" stroke-linecap="round"/>`,
      mouth: 'M84 126 Q100 144 116 126', eyes: 'wink'
    }
  };

  function eyes(kind) {
    const pupil = { normal: [0, 0], right: [4, 0], down: [0, 4], up: [2, -4] }[kind] || [0, 0];
    if (kind === 'happy') return `<path d="M68 104 q10 -12 20 0 M112 104 q10 -12 20 0" fill="none" stroke="${NAVY}" stroke-width="5" stroke-linecap="round"/>`;
    const one = (cx) => `<g class="koko-eye"><ellipse cx="${cx}" cy="102" rx="11" ry="13" fill="#fff"/><circle cx="${cx + pupil[0]}" cy="${103 + pupil[1]}" r="6.5" fill="${NAVY}"/><circle cx="${cx + pupil[0] + 2.5}" cy="${100 + pupil[1]}" r="2.2" fill="#fff"/></g>`;
    if (kind === 'wink') return one(78) + `<path d="M112 104 q10 -10 20 0" fill="none" stroke="${NAVY}" stroke-width="5" stroke-linecap="round"/>`;
    return one(78) + one(122);
  }

  function kokoSvg(pose) {
    const p = POSES[pose] || POSES.saluda;
    const mouthFill = p.mouth.endsWith('Z') ? `fill="${NAVY}"` : 'fill="none"';
    return `<svg viewBox="0 0 220 240" class="h-full w-full overflow-visible" aria-hidden="true">
      <ellipse cx="100" cy="230" rx="62" ry="7" fill="${NAVY}" opacity=".12"/>
      <rect x="70" y="196" width="14" height="26" rx="7" fill="${NAVY}"/><rect x="116" y="196" width="14" height="26" rx="7" fill="${NAVY}"/>
      <ellipse cx="74" cy="224" rx="15" ry="7" fill="${NAVY}"/><ellipse cx="128" cy="224" rx="15" ry="7" fill="${NAVY}"/>
      <path d="M70 72 Q70 30 100 30 Q130 30 130 72" fill="none" stroke="${NAVY}" stroke-width="10" stroke-linecap="round"/>
      <path d="M44 66 H156 L164 192 Q165 204 152 204 H48 Q35 204 36 192 Z" fill="${CORAL}"/>
      <path d="M44 66 H156 L157.6 88 H42.4 Z" fill="${CORAL_L}"/>
      <circle cx="70" cy="76" r="5" fill="${NAVY}"/><circle cx="130" cy="76" r="5" fill="${NAVY}"/>
      ${eyes(p.eyes)}
      <ellipse cx="62" cy="122" rx="9" ry="6" fill="#FF9F95" opacity=".8"/><ellipse cx="138" cy="122" rx="9" ry="6" fill="#FF9F95" opacity=".8"/>
      <path d="${p.mouth}" ${mouthFill} stroke="${NAVY}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
      ${p.arms}
    </svg>`;
  }

  /* ---------- Saludo en la portada: Koko cambia de pose y de mensaje ---------- */
  const SALUDOS = [
    ['saluda', '¡Hola! Soy Koko 👋'],
    ['celular', '¿Vendes por WhatsApp?'],
    ['senala', 'Crea tu tienda gratis en 2 minutos'],
    ['ok', '¡Yo te ayudo paso a paso!']
  ];
  const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let idleTimer = null, idleIdx = 0, open = false, busy = false;
  const st = {}; // datos de la nueva tienda
  let step = '';

  const $k = (id) => document.getElementById(id);
  const escK = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const dominio = () => (window.APP_CONFIG && window.APP_CONFIG.DOMINIO) || window.location.host;

  function setPose(pose, el = $k('kokoFigure')) {
    if (!el) return;
    el.innerHTML = kokoSvg(pose);
    el.classList.remove('koko-pop'); void el.offsetWidth; el.classList.add('koko-pop');
  }

  function mount() {
    if ($k('koko')) return;
    const box = document.createElement('div');
    box.id = 'koko';
    box.className = 'koko-root is-hidden';
    box.innerHTML = `
      <div id="kokoBubble" class="koko-bubble" role="status">
        <button type="button" class="koko-bubble-x" aria-label="Ocultar mensaje" onclick="event.stopPropagation(); kokoHideBubble()">×</button>
        <span id="kokoBubbleText">¡Hola! Soy Koko 👋</span>
        <button type="button" class="koko-bubble-cta" onclick="kokoOpen()">Crear mi tienda</button>
      </div>
      <button type="button" id="kokoFigure" class="koko-figure" aria-label="Habla con Koko para crear tu tienda" onclick="kokoOpen()"></button>
      <section id="kokoChat" class="koko-chat is-hidden" role="dialog" aria-modal="false" aria-labelledby="kokoTitle">
        <header class="koko-chat-head">
          <span id="kokoMini" class="koko-mini"></span>
          <div class="min-w-0 flex-1"><p id="kokoTitle" class="font-display text-base font-extrabold leading-tight">Koko</p><p class="text-xs opacity-80">Te ayudo a crear tu tienda</p></div>
          <button type="button" class="koko-close" aria-label="Cerrar" onclick="kokoClose()">×</button>
        </header>
        <div id="kokoLog" class="koko-log" aria-live="polite"></div>
        <div id="kokoChips" class="koko-chips"></div>
        <form id="kokoForm" class="koko-form" onsubmit="kokoSubmit(event)" autocomplete="off">
          <input id="kokoTrap" name="sitio" tabindex="-1" autocomplete="off" class="koko-trap" aria-hidden="true">
          <input id="kokoInput" class="koko-input" placeholder="Escribe aquí…" maxlength="80" aria-label="Tu respuesta">
          <button type="button" id="kokoEye" class="koko-eye is-hidden" aria-label="Mostrar contraseña" onclick="kokoTogglePass()">👁</button>
          <button type="submit" class="koko-send" aria-label="Enviar">➤</button>
        </form>
        <p class="koko-foot">¿Ya tienes tienda? <button type="button" onclick="kokoClose(); openLoginModal()">Ingresa aquí</button>. ¿Olvidaste tu clave? Escríbenos por WhatsApp.</p>
      </section>`;
    document.body.appendChild(box);
    setPose('saluda');
    $k('kokoMini').innerHTML = kokoSvg('saluda');
  }

  function cycle() {
    clearInterval(idleTimer);
    if (reduced) return;
    idleTimer = setInterval(() => {
      if (open || document.hidden || !$k('koko') || $k('koko').classList.contains('is-hidden')) return;
      idleIdx = (idleIdx + 1) % SALUDOS.length;
      const [pose, msg] = SALUDOS[idleIdx];
      setPose(pose);
      const t = $k('kokoBubbleText');
      if (t) t.textContent = msg;
    }, 4200);
  }

  window.kokoShow = function (visible) {
    mount();
    const root = $k('koko');
    root.classList.toggle('is-hidden', !visible);
    if (!visible) { window.kokoClose(); return; }
    let hidden = false;
    try { hidden = sessionStorage.getItem('koko_burbuja') === '0'; } catch (e) {}
    $k('kokoBubble').classList.toggle('is-hidden', hidden);
    cycle();
  };
  window.kokoHideBubble = function () {
    $k('kokoBubble').classList.add('is-hidden');
    try { sessionStorage.setItem('koko_burbuja', '0'); } catch (e) {}
  };

  /* ---------- Conversación ---------- */
  function say(html, pose) {
    const log = $k('kokoLog');
    log.insertAdjacentHTML('beforeend', `<div class="koko-msg koko-msg-bot">${html}</div>`);
    log.scrollTop = log.scrollHeight;
    if (pose) { $k('kokoMini').innerHTML = kokoSvg(pose); setPose(pose); }
  }
  function me(text) {
    const log = $k('kokoLog');
    log.insertAdjacentHTML('beforeend', `<div class="koko-msg koko-msg-me">${escK(text)}</div>`);
    log.scrollTop = log.scrollHeight;
  }
  function chips(list) {
    $k('kokoChips').innerHTML = list.map((c, i) => `<button type="button" class="koko-chip${c.main ? ' koko-chip-main' : ''}" data-i="${i}">${escK(c.label)}</button>`).join('');
    $k('kokoChips').querySelectorAll('[data-i]').forEach((b) => { b.onclick = () => { const c = list[+b.dataset.i]; me(c.label); chips([]); c.run(); }; });
  }
  function ask(next, { placeholder = 'Escribe aquí…', type = 'text', mode = 'text', max = 80 } = {}) {
    step = next;
    const inp = $k('kokoInput');
    inp.type = type;
    inp.inputMode = mode;
    inp.maxLength = max;
    inp.placeholder = placeholder;
    inp.value = '';
    inp.autocomplete = type === 'password' ? 'new-password' : 'off';
    $k('kokoEye').classList.toggle('is-hidden', type !== 'password');
    $k('kokoForm').classList.remove('is-hidden');
    setTimeout(() => inp.focus({ preventScroll: true }), 50);
  }
  function hideInput() { step = ''; $k('kokoForm').classList.add('is-hidden'); }

  window.kokoTogglePass = function () {
    const inp = $k('kokoInput');
    inp.type = inp.type === 'password' ? 'text' : 'password';
  };

  async function api(body) {
    try { return await apiPost(body); } catch (e) { return { ok: false, error: 'No hay conexión. Inténtalo otra vez.' }; }
  }

  function start() {
    Object.keys(st).forEach((k) => delete st[k]);
    $k('kokoLog').innerHTML = '';
    chips([]);
    say('¡Hola! Soy <b>Koko</b> 🛍️ Te ayudo a crear tu tienda <b>gratis</b> en unos pasos.', 'saluda');
    say('Primero: ¿cómo se llama tu tienda?');
    ask('nombre', { placeholder: 'Ej.: Dulces de Ana' });
  }

  async function proponerEnlace(base) {
    busy = true;
    say('Déjame ver si tu enlace está libre…', 'piensa');
    const r = await api({ action: 'registro_disponible', slug: base });
    busy = false;
    if (!r.ok) return say(escK(r.error || 'Algo salió mal.'), 'piensa'), ask('enlace', { placeholder: 'Escribe tu enlace' });
    if (r.slug.length < 3) { say('El enlace necesita al menos 3 letras. Escribe uno:', 'piensa'); return ask('enlace', { placeholder: 'mi-tienda' }); }
    const libre = r.slugLibre ? r.slug : r.slugSugerido;
    if (!libre) { say('Ese enlace ya está ocupado. Escribe otro:', 'piensa'); return ask('enlace', { placeholder: 'mi-tienda' }); }
    st.slug = libre;
    say(`${r.slugLibre ? '¡Está libre!' : 'Ese ya estaba ocupado, pero este sí está libre:'} Tu tienda quedará en<br><b class="koko-url">${escK(dominio())}/${escK(libre)}</b>`, 'ok');
    hideInput();
    chips([
      { label: 'Sí, me gusta', main: true, run: pedirWhatsapp },
      { label: 'Quiero otro', run: () => { say('Escribe el enlace que prefieras (solo letras, números y guiones):', 'piensa'); ask('enlace', { placeholder: 'mi-tienda' }); } }
    ]);
  }

  function pedirWhatsapp() {
    say('¿A qué número de <b>WhatsApp</b> te llegarán los pedidos?', 'celular');
    ask('whatsapp', { placeholder: '9 dígitos, ej.: 987654321', type: 'tel', mode: 'numeric', max: 15 });
  }

  async function proponerUsuario(base) {
    busy = true;
    const r = await api({ action: 'registro_disponible', usuario: base });
    busy = false;
    if (!r.ok) { say(escK(r.error || 'Algo salió mal.')); return ask('usuario'); }
    if (!r.usuarioValido) { say('El usuario debe tener de 3 a 30 letras o números, sin espacios. Escribe otro:', 'piensa'); return ask('usuario', { placeholder: 'Ej.: dulcesana', max: 30 }); }
    if (!r.usuarioLibre) {
      say(`El usuario <b>${escK(r.usuario)}</b> ya está en uso.`, 'piensa');
      if (r.usuarioSugerido) {
        hideInput();
        return chips([
          { label: `Usar ${r.usuarioSugerido}`, main: true, run: () => { st.usuario = r.usuarioSugerido; pedirClave(); } },
          { label: 'Escribir otro', run: () => ask('usuario', { placeholder: 'Ej.: dulcesana', max: 30 }) }
        ]);
      }
      return ask('usuario', { placeholder: 'Ej.: dulcesana', max: 30 });
    }
    st.usuario = r.usuario;
    pedirClave();
  }

  function pedirUsuario() {
    const sug = (st.slug || '').replace(/-/g, '').slice(0, 30);
    say('Ahora elige tu <b>usuario</b> para entrar a tu panel (sin espacios).', 'ok');
    ask('usuario', { placeholder: 'Ej.: dulcesana', max: 30 });
    if (sug.length >= 3) chips([{ label: `Usar ${sug}`, main: true, run: () => proponerUsuario(sug) }]);
  }

  function pedirClave() {
    chips([]);
    say(`Usuario: <b>${escK(st.usuario)}</b> ✔️<br>Crea una <b>contraseña</b> de al menos 8 caracteres. Anótala en un lugar seguro.`, 'piensa');
    ask('clave', { placeholder: 'Mínimo 8 caracteres', type: 'password', max: 100 });
  }

  function resumen() {
    hideInput();
    say(`Revisa tus datos:<br>
      🏪 <b>${escK(st.nombre)}</b><br>
      🔗 ${escK(dominio())}/${escK(st.slug)}<br>
      💬 WhatsApp: ${escK(st.whatsapp.replace(/(\d{3})(\d{3})(\d{3})/, '$1 $2 $3'))}<br>
      👤 Usuario: ${escK(st.usuario)}`, 'senala');
    chips([
      { label: 'Crear mi tienda', main: true, run: crear },
      { label: 'Empezar de nuevo', run: start }
    ]);
  }

  async function crear() {
    if (busy) return;
    busy = true;
    say('Creando tu tienda…', 'celular');
    const r = await api({ action: 'registro_tienda', nombreTienda: st.nombre, slug: st.slug, whatsapp: st.whatsapp, usuario: st.usuario, password: st.clave, sitioWeb: $k('kokoTrap').value });
    busy = false;
    if (!r.ok) {
      say(`😕 ${escK(r.error || 'No se pudo crear la tienda.')}`, 'piensa');
      return chips([{ label: 'Intentar otra vez', main: true, run: start }]);
    }
    delete st.clave;
    saveSession({ token: r.token, user: r.user });
    say(`🎉 <b>¡Tu tienda está lista!</b><br>Ya puedes entrar con tu usuario <b>${escK(r.user.usuario)}</b>. Te llevo a tu panel para subir tu primer producto.`, 'celebra');
    chips([{ label: 'Ir a mi panel', main: true, run: () => { window.kokoClose(); window.kokoShow(false); routeAuthenticatedUser(); } }]);
  }

  window.kokoSubmit = async function (e) {
    e.preventDefault();
    if (busy) return;
    const inp = $k('kokoInput');
    const val = inp.value.trim();
    if (!val) return;
    const secret = step === 'clave' || step === 'clave2';
    me(secret ? '•'.repeat(Math.min(val.length, 12)) : val);
    inp.value = '';
    chips([]);
    switch (step) {
      case 'nombre':
        if (val.length < 2) return say('Escribe un nombre un poco más largo 🙂');
        st.nombre = val.slice(0, 80);
        hideInput();
        return proponerEnlace(val);
      case 'enlace':
        hideInput();
        return proponerEnlace(val);
      case 'whatsapp': {
        let d = val.replace(/\D/g, '');
        if (d.length === 11 && d.startsWith('51')) d = d.slice(2);
        if (!/^9\d{8}$/.test(d)) return say('Debe ser un celular de <b>9 dígitos</b> que empiece con 9. Inténtalo otra vez:', 'piensa');
        st.whatsapp = d;
        hideInput();
        return pedirUsuario();
      }
      case 'usuario':
        hideInput();
        return proponerUsuario(val.toLowerCase());
      case 'clave':
        if (val.length < 8) return say('Necesita al menos <b>8 caracteres</b>. Prueba con una más larga:', 'piensa');
        if (val.toLowerCase() === st.usuario) return say('La contraseña no puede ser igual a tu usuario. Escribe otra:', 'piensa');
        st.clave = val;
        say('Escríbela otra vez para confirmar:', 'ok');
        return ask('clave2', { placeholder: 'Repite tu contraseña', type: 'password', max: 100 });
      case 'clave2':
        if (val !== st.clave) { say('No coinciden 😅 Escribe tu contraseña de nuevo:', 'piensa'); return ask('clave', { placeholder: 'Mínimo 8 caracteres', type: 'password', max: 100 }); }
        return resumen();
      default:
        return undefined;
    }
  };

  window.kokoOpen = function () {
    mount();
    open = true;
    $k('kokoChat').classList.remove('is-hidden');
    $k('kokoBubble').classList.add('is-hidden');
    $k('koko').classList.add('koko-open');
    if (!$k('kokoLog').children.length) start();
    else setTimeout(() => $k('kokoInput').focus({ preventScroll: true }), 50);
  };
  window.kokoClose = function () {
    open = false;
    const chat = $k('kokoChat');
    if (chat) chat.classList.add('is-hidden');
    if ($k('koko')) $k('koko').classList.remove('koko-open');
  };
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && open) window.kokoClose(); });

  // app.js ya pudo haber pintado la portada antes de que cargara este archivo
  const nav = document.getElementById('homeNav');
  const conSesion = typeof session !== 'undefined' && session && session.token;
  if (nav && !nav.classList.contains('is-hidden') && !conSesion) window.kokoShow(true);
})();
