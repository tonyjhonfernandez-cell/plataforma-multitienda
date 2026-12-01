/* =============================================================================
   Componentes de vidrio esmerilado para los estilos "Vidrio claro / cálido / oscuro".
   Adaptados para Cataloko:
   - Los textos se insertan con textContent (los datos vienen de la hoja y no
     deben poder inyectar HTML).
   - Los eventos llevan el id del producto para sumarlo al pedido real.
   - Sin calificaciones inventadas: la valoración solo se muestra si se pasa.
   - La sección de variantes se oculta si el producto tiene un solo precio.
   - Respeta "reducir movimiento" (sin inclinación 3D ni animaciones de escala).
   ========================================================================== */
(function () {
  const THEMES = ['light', 'warm', 'dark'];
  const money = (val) => {
    const num = Number(val);
    return Number.isFinite(num) ? `S/ ${num.toFixed(2)}` : String(val || '');
  };
  const reduceMotion = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  };
  const fire = (host, name, detail) => host.dispatchEvent(new CustomEvent(name, { detail, bubbles: true, composed: true }));
  const flashAdded = (btn, label) => {
    clearTimeout(btn._t);
    btn.classList.add('is-added');
    btn.textContent = 'Agregado ✓';
    btn._t = setTimeout(() => { btn.classList.remove('is-added'); btn.textContent = label; }, 1300);
  };

  /* Variables de tema compartidas */
  const THEME_CSS = `
    [data-theme="light"] {
      --card-bg: rgba(255,255,255,.64); --card-border: rgba(255,255,255,.82); --card-hi: rgba(255,255,255,.94);
      --card-shadow: 0 18px 38px -16px rgba(15,23,42,.14), 0 4px 12px -4px rgba(15,23,42,.06);
      --fg: #18181b; --fg-sub: rgba(24,24,27,.6); --badge-bg: rgba(255,255,255,.78); --badge-fg: #18181b;
      --btn-bg: #18181b; --btn-fg: #fff; --arrow-bg: rgba(255,255,255,.78); --arrow-border: rgba(255,255,255,.9);
      --track-bg: rgba(24,24,27,.09); --track-fill: #18181b; --chip-bg: rgba(24,24,27,.055); --chip-border: rgba(24,24,27,.08);
      --chip-active-bg: #18181b; --chip-active-fg: #fff; --glass-ctrl: rgba(255,255,255,.78); --divider: rgba(24,24,27,.08); --sheen: rgba(255,255,255,.48);
    }
    [data-theme="warm"] {
      --card-bg: rgba(252,246,237,.7); --card-border: rgba(255,251,244,.84); --card-hi: rgba(255,253,249,.94);
      --card-shadow: 0 18px 38px -16px rgba(66,42,24,.15), 0 4px 12px -4px rgba(66,42,24,.07);
      --fg: #2b1e16; --fg-sub: rgba(43,30,22,.64); --badge-bg: rgba(254,250,244,.84); --badge-fg: #4a2b1a;
      --btn-bg: #6b3f28; --btn-fg: #fdf9f4; --arrow-bg: rgba(254,250,244,.84); --arrow-border: rgba(255,252,246,.92);
      --track-bg: rgba(66,42,24,.11); --track-fill: #6b3f28; --chip-bg: rgba(66,42,24,.065); --chip-border: rgba(66,42,24,.1);
      --chip-active-bg: #6b3f28; --chip-active-fg: #fdf9f4; --glass-ctrl: rgba(254,250,244,.84); --divider: rgba(66,42,24,.1); --sheen: rgba(255,248,235,.5);
    }
    [data-theme="dark"] {
      --card-bg: rgba(28,32,42,.62); --card-border: rgba(255,255,255,.12); --card-hi: rgba(255,255,255,.16);
      --card-shadow: 0 22px 46px -16px rgba(0,0,0,.6), 0 4px 14px -4px rgba(0,0,0,.34);
      --fg: #f4f4f6; --fg-sub: rgba(244,244,246,.64); --badge-bg: rgba(20,23,31,.74); --badge-fg: #f4f4f6;
      --btn-bg: #f4f4f6; --btn-fg: #12151b; --arrow-bg: rgba(34,39,51,.82); --arrow-border: rgba(255,255,255,.16);
      --track-bg: rgba(255,255,255,.12); --track-fill: #f4f4f6; --chip-bg: rgba(255,255,255,.07); --chip-border: rgba(255,255,255,.11);
      --chip-active-bg: #f4f4f6; --chip-active-fg: #12151b; --glass-ctrl: rgba(24,28,36,.72); --divider: rgba(255,255,255,.1); --sheen: rgba(255,255,255,.14);
    }
    :host { font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "Segoe UI", Inter, Roboto, sans-serif; -webkit-tap-highlight-color: transparent; }
    button { font-family: inherit; }
    button:focus-visible, .media-wrap:focus-visible { outline: 2px solid var(--fg); outline-offset: 2px; }
    .is-added { background: #10b981 !important; color: #fff !important; }
    @media (prefers-reduced-motion: reduce) { * { transition-duration: .01ms !important; } }
  `;

  /* ---------------------------------------------------------------------------
   * <glass-product-rail theme="light|warm|dark" items='[{id,title,subtitle,price,oldPrice,badge,image}]'>
   * Eventos: add-to-cart {id, qty:1} · open-product {id}
   * ------------------------------------------------------------------------- */
  class GlassProductRail extends HTMLElement {
    static get observedAttributes() { return ['theme', 'items']; }
    constructor() {
      super();
      this.attachShadow({ mode: 'open' });
      this._raf = null;
      this._drag = { on: false, moved: false, x: 0, left: 0 };
    }
    connectedCallback() {
      if (!this._shell) this._render();
      this._syncTheme();
      this._syncItems();
    }
    disconnectedCallback() {
      cancelAnimationFrame(this._raf);
      window.removeEventListener('pointermove', this._onMove);
      window.removeEventListener('pointerup', this._onUp);
      window.removeEventListener('resize', this._onResize);
    }
    attributeChangedCallback(name) {
      if (!this._shell) return;
      if (name === 'theme') this._syncTheme();
      if (name === 'items') this._syncItems();
    }
    _render() {
      this.shadowRoot.innerHTML = `<style>${THEME_CSS}
        :host { display: block; width: 100%; user-select: none; }
        .rail-shell { position: relative; width: 100%; }
        .track { display: flex; gap: 18px; overflow-x: auto; scroll-snap-type: x mandatory; scroll-behavior: smooth; padding: 10px 4px 18px; cursor: grab; scrollbar-width: none; touch-action: pan-x pan-y; }
        .track::-webkit-scrollbar { display: none; }
        .track.is-dragging { cursor: grabbing; scroll-snap-type: none; scroll-behavior: auto; }
        .card { flex: 0 0 264px; scroll-snap-align: start; border-radius: 24px; padding: 12px; box-sizing: border-box; display: flex; flex-direction: column; gap: 12px;
          background: var(--card-bg); border: 1px solid var(--card-border); box-shadow: inset 0 1px 0 var(--card-hi), var(--card-shadow);
          backdrop-filter: blur(22px) saturate(165%); -webkit-backdrop-filter: blur(22px) saturate(165%); color: var(--fg);
          transform: scale(var(--focus-scale, 1)); opacity: var(--focus-opacity, 1); transition: transform .28s cubic-bezier(.22,1,.36,1), opacity .28s ease; }
        .media-wrap { position: relative; width: 100%; height: 176px; border-radius: 17px; overflow: hidden; cursor: pointer; background: linear-gradient(145deg, rgba(160,165,175,.25), rgba(100,105,115,.12)); }
        .media-img { width: 100%; height: 100%; object-fit: cover; display: block; pointer-events: none; transition: transform .55s cubic-bezier(.22,1,.36,1); }
        .card:hover .media-img { transform: scale(1.05); }
        .badge { position: absolute; top: 10px; left: 10px; padding: 5px 11px; border-radius: 999px; font-size: 11px; font-weight: 600; background: var(--badge-bg); color: var(--badge-fg); border: 1px solid var(--card-border); backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px); }
        .card-body { padding: 0 4px 2px; display: flex; flex-direction: column; gap: 4px; flex: 1; }
        .card-sub { font-size: 11.5px; font-weight: 500; color: var(--fg-sub); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .card-title { margin: 0; font-size: 15.5px; font-weight: 600; letter-spacing: -.015em; line-height: 1.25; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; cursor: pointer; }
        .card-foot { margin-top: auto; padding-top: 8px; display: flex; align-items: center; justify-content: space-between; gap: 10px; }
        .prices { display: flex; flex-direction: column; }
        .price { font-size: 17px; font-weight: 700; letter-spacing: -.02em; font-variant-numeric: tabular-nums; }
        .old { font-size: 11.5px; color: var(--fg-sub); text-decoration: line-through; font-variant-numeric: tabular-nums; }
        .quick-add { height: 38px; padding: 0 13px; border-radius: 12px; border: none; background: var(--btn-bg); color: var(--btn-fg); font-size: 12.5px; font-weight: 600; cursor: pointer; white-space: nowrap; transition: transform .18s ease; }
        .quick-add:hover { transform: translateY(-1px); } .quick-add:active { transform: scale(.95); }
        .nav-arrow { position: absolute; top: 44%; transform: translateY(-50%); z-index: 5; width: 42px; height: 42px; border-radius: 50%; border: 1px solid var(--arrow-border); background: var(--arrow-bg); color: var(--fg);
          box-shadow: 0 10px 26px -6px rgba(0,0,0,.22); backdrop-filter: blur(18px); -webkit-backdrop-filter: blur(18px); cursor: pointer; display: grid; place-items: center; transition: opacity .22s ease; }
        .nav-arrow:disabled { opacity: 0; pointer-events: none; }
        .nav-prev { left: -12px; } .nav-next { right: -12px; }
        .nav-arrow svg { width: 18px; height: 18px; fill: none; stroke: currentColor; stroke-width: 2.1; stroke-linecap: round; stroke-linejoin: round; }
        @media (max-width: 640px) { .nav-arrow { display: none; } .card { flex: 0 0 72%; max-width: 250px; } .media-wrap { height: 160px; } }
        .progress-wrap { margin: 4px auto 0; width: min(260px, 70%); height: 4px; border-radius: 999px; background: var(--track-bg); overflow: hidden; }
        .progress-bar { height: 100%; width: 28%; border-radius: 999px; background: var(--track-fill); transition: transform .14s ease-out, width .14s ease-out; }
      </style>
      <div class="rail-shell" data-theme="light">
        <button class="nav-arrow nav-prev" type="button" aria-label="Ver productos anteriores"><svg viewBox="0 0 24 24"><polyline points="15 18 9 12 15 6"></polyline></svg></button>
        <div class="track" role="list"></div>
        <button class="nav-arrow nav-next" type="button" aria-label="Ver más productos"><svg viewBox="0 0 24 24"><polyline points="9 18 15 12 9 6"></polyline></svg></button>
        <div class="progress-wrap" aria-hidden="true"><div class="progress-bar"></div></div>
      </div>`;
      this._shell = this.shadowRoot.querySelector('.rail-shell');
      this._track = this.shadowRoot.querySelector('.track');
      this._prev = this.shadowRoot.querySelector('.nav-prev');
      this._next = this.shadowRoot.querySelector('.nav-next');
      this._bar = this.shadowRoot.querySelector('.progress-bar');
      const step = () => Math.max(240, this._track.clientWidth * 0.8);
      this._prev.addEventListener('click', () => this._track.scrollBy({ left: -step(), behavior: 'smooth' }));
      this._next.addEventListener('click', () => this._track.scrollBy({ left: step(), behavior: 'smooth' }));

      // Arrastre con mouse (en celular se usa el deslizamiento nativo)
      this._track.addEventListener('pointerdown', (e) => {
        if (e.pointerType === 'touch' || e.button !== 0 || e.target.closest('button')) return;
        this._drag = { on: true, moved: false, x: e.clientX, left: this._track.scrollLeft };
        this._track.classList.add('is-dragging');
      });
      this._onMove = (e) => {
        if (!this._drag.on) return;
        const dx = e.clientX - this._drag.x;
        if (Math.abs(dx) > 4) this._drag.moved = true;
        this._track.scrollLeft = this._drag.left - dx;
      };
      this._onUp = () => {
        if (!this._drag.on) return;
        this._drag.on = false;
        this._track.classList.remove('is-dragging');
        setTimeout(() => { this._drag.moved = false; }, 0);
      };
      this._onResize = () => this._schedule();
      window.addEventListener('pointermove', this._onMove);
      window.addEventListener('pointerup', this._onUp);
      window.addEventListener('resize', this._onResize, { passive: true });
      this._track.addEventListener('scroll', () => this._schedule(), { passive: true });
    }
    _schedule() {
      cancelAnimationFrame(this._raf);
      this._raf = requestAnimationFrame(() => this._visuals());
    }
    _syncTheme() {
      const t = this.getAttribute('theme');
      this._shell.dataset.theme = THEMES.includes(t) ? t : 'light';
    }
    _syncItems() {
      let list = [];
      try { list = JSON.parse(this.getAttribute('items') || '[]'); } catch (e) {}
      this._track.textContent = '';
      (Array.isArray(list) ? list : []).forEach((item) => {
        const card = el('article', 'card');
        card.setAttribute('role', 'listitem');
        const media = el('div', 'media-wrap');
        media.tabIndex = 0;
        media.setAttribute('role', 'button');
        media.setAttribute('aria-label', `Ver ${item.title || 'producto'}`);
        const img = el('img', 'media-img');
        img.alt = item.title || 'Producto';
        img.loading = 'lazy';
        img.decoding = 'async';
        if (item.image) img.src = item.image;
        img.addEventListener('error', () => { img.style.opacity = '0'; });
        media.appendChild(img);
        if (item.badge) media.appendChild(el('span', 'badge', item.badge));

        const body = el('div', 'card-body');
        body.appendChild(el('span', 'card-sub', item.subtitle || ''));
        const title = el('h3', 'card-title', item.title || 'Producto');
        body.appendChild(title);
        const foot = el('div', 'card-foot');
        const prices = el('div', 'prices');
        prices.appendChild(el('span', 'price', money(item.price)));
        if (Number(item.oldPrice) > Number(item.price)) prices.appendChild(el('span', 'old', money(item.oldPrice)));
        const btn = el('button', 'quick-add', '+ Agregar');
        btn.type = 'button';
        btn.setAttribute('aria-label', `Agregar ${item.title || 'producto'} al pedido`);
        foot.append(prices, btn);
        body.appendChild(foot);
        card.append(media, body);

        const open = () => { if (!this._drag.moved) fire(this, 'open-product', { id: item.id }); };
        media.addEventListener('click', open);
        title.addEventListener('click', open);
        media.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } });
        btn.addEventListener('click', () => {
          if (this._drag.moved) return;
          fire(this, 'add-to-cart', { id: item.id, qty: 1 });
          flashAdded(btn, '+ Agregar');
        });
        this._track.appendChild(card);
      });
      this._track.scrollLeft = 0;
      this._schedule();
    }
    _visuals() {
      const t = this._track;
      const max = Math.max(0, t.scrollWidth - t.clientWidth);
      const ratio = max > 0 ? t.scrollLeft / max : 0;
      this._prev.disabled = t.scrollLeft <= 2;
      this._next.disabled = max <= 2 || t.scrollLeft >= max - 2;
      this._shell.querySelector('.progress-wrap').style.visibility = max <= 2 ? 'hidden' : 'visible';
      const thumb = t.scrollWidth > 0 ? Math.max(18, Math.min(100, (t.clientWidth / t.scrollWidth) * 100)) : 100;
      this._bar.style.width = `${thumb}%`;
      this._bar.style.transform = `translateX(${(ratio * (100 - thumb) / thumb) * 100}%)`;
      if (reduceMotion()) return;
      const tr = t.getBoundingClientRect();
      t.querySelectorAll('.card').forEach((card) => {
        const r = card.getBoundingClientRect();
        const vis = r.width > 0 ? Math.max(0, (Math.min(tr.right, r.right) - Math.max(tr.left, r.left)) / r.width) : 1;
        card.style.setProperty('--focus-scale', (0.955 + vis * 0.045).toFixed(3));
        card.style.setProperty('--focus-opacity', (0.72 + vis * 0.28).toFixed(3));
      });
    }
  }

  /* ---------------------------------------------------------------------------
   * <glass-product-detail-card product-id title description images="a|b" price old-price
   *   category theme [variants="150g:18|250g:28"] [rating reviews]>
   * Evento: add-to-cart {id, qty, variant, unitPrice}
   * ------------------------------------------------------------------------- */
  class GlassProductDetailCard extends HTMLElement {
    static get observedAttributes() { return ['title', 'rating', 'reviews', 'description', 'variants', 'images', 'theme', 'price', 'old-price', 'category', 'product-id']; }
    constructor() {
      super();
      this.attachShadow({ mode: 'open' });
      this._variants = [];
      this._sel = 0;
      this._qty = 1;
      this._slide = 0;
    }
    connectedCallback() {
      if (!this._card) this._render();
      this._syncAll();
    }
    attributeChangedCallback(name) {
      if (!this._card) return;
      if (name === 'theme') this._syncTheme();
      else if (name === 'images') this._syncGallery();
      else if (name === 'variants' || name === 'price') this._syncVariants();
      else this._syncMeta();
    }
    reset() { this._qty = 1; this._sel = 0; this._syncAll(); }
    _parseImages(raw) {
      const s = (raw || '').trim();
      if (!s) return [];
      if (s.startsWith('[')) { try { const a = JSON.parse(s); if (Array.isArray(a)) return a.filter(Boolean); } catch (e) {} }
      return s.split('|').map((x) => x.trim()).filter(Boolean);
    }
    _parseVariants(raw) {
      if (!raw) return [{ label: '', price: parseFloat(this.getAttribute('price')) || 0 }];
      return raw.split('|').map((c) => c.trim()).filter(Boolean).map((c) => {
        const [label = 'Opción', price = '0'] = c.split(':');
        return { label: label.trim(), price: parseFloat(price) || 0 };
      });
    }
    _render() {
      this.shadowRoot.innerHTML = `<style>${THEME_CSS}
        :host { display: block; width: 100%; }
        .card { border-radius: 28px; overflow: hidden; display: flex; flex-direction: column; backdrop-filter: blur(22px) saturate(165%); -webkit-backdrop-filter: blur(22px) saturate(165%);
          background: var(--card-bg); border: 1px solid var(--card-border); box-shadow: inset 0 1px 0 var(--card-hi), var(--card-shadow); color: var(--fg); }
        .gallery-wrap { position: relative; width: 100%; aspect-ratio: 1 / 1; max-height: 420px; overflow: hidden; background: rgba(120,125,135,.14); }
        .slides { display: flex; width: 100%; height: 100%; overflow-x: auto; scroll-snap-type: x mandatory; scroll-behavior: smooth; scrollbar-width: none; }
        .slides::-webkit-scrollbar { display: none; }
        .slide { flex: 0 0 100%; height: 100%; scroll-snap-align: center; }
        .slide img { width: 100%; height: 100%; object-fit: cover; display: block; }
        .gal-arrow { position: absolute; top: 50%; transform: translateY(-50%); width: 38px; height: 38px; border-radius: 50%; border: 1px solid rgba(255,255,255,.4); background: var(--glass-ctrl); color: var(--fg);
          backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px); cursor: pointer; display: grid; place-items: center; }
        .gal-prev { left: 12px; } .gal-next { right: 12px; }
        .gal-arrow svg { width: 16px; height: 16px; fill: none; stroke: currentColor; stroke-width: 2.2; stroke-linecap: round; stroke-linejoin: round; }
        .dots { position: absolute; bottom: 12px; left: 50%; transform: translateX(-50%); display: inline-flex; gap: 6px; padding: 5px 9px; border-radius: 999px; background: var(--glass-ctrl); backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px); }
        .dot { width: 6px; height: 6px; border-radius: 999px; border: none; padding: 0; cursor: pointer; background: var(--fg-sub); opacity: .45; transition: width .25s ease, opacity .25s ease; }
        .dot.is-active { width: 18px; opacity: 1; background: var(--fg); }
        .panel { padding: 20px; display: flex; flex-direction: column; gap: 14px; }
        .category { font-size: 11.5px; font-weight: 600; text-transform: uppercase; letter-spacing: .06em; color: var(--fg-sub); }
        .head-row { display: flex; align-items: flex-start; justify-content: space-between; gap: 10px; }
        .title { margin: 0; font-size: 20px; font-weight: 700; letter-spacing: -.02em; line-height: 1.2; }
        .rating-pill { display: inline-flex; align-items: center; gap: 4px; padding: 4px 9px; border-radius: 999px; background: var(--chip-bg); border: 1px solid var(--chip-border); font-size: 12px; font-weight: 600; flex-shrink: 0; }
        .star { width: 13px; height: 13px; fill: #eab308; } .reviews { font-weight: 400; color: var(--fg-sub); font-size: 11px; }
        .desc { margin: 0; font-size: 14px; line-height: 1.55; color: var(--fg-sub); white-space: pre-line; }
        .variants-label { font-size: 11.5px; font-weight: 600; text-transform: uppercase; letter-spacing: .05em; color: var(--fg-sub); margin-bottom: 7px; }
        .variants-row { display: flex; flex-wrap: wrap; gap: 8px; }
        .chip { border: 1px solid var(--chip-border); background: var(--chip-bg); color: var(--fg); font-size: 13px; font-weight: 600; padding: 8px 14px; border-radius: 12px; cursor: pointer; }
        .chip.is-active { background: var(--chip-active-bg); color: var(--chip-active-fg); border-color: transparent; }
        .buy-row { padding-top: 12px; border-top: 1px solid var(--divider); display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 12px; }
        .price-block { display: flex; flex-direction: column; gap: 1px; }
        .price-cap { font-size: 11px; color: var(--fg-sub); }
        .price-val { font-size: 22px; font-weight: 700; letter-spacing: -.025em; font-variant-numeric: tabular-nums; }
        .price-old { font-size: 12px; color: var(--fg-sub); text-decoration: line-through; }
        .actions-right { display: flex; align-items: center; gap: 10px; flex: 1; justify-content: flex-end; }
        .stepper { display: inline-flex; align-items: center; gap: 4px; padding: 4px; border-radius: 13px; background: var(--chip-bg); border: 1px solid var(--chip-border); }
        .step-btn { width: 36px; height: 36px; border-radius: 9px; border: none; background: transparent; color: var(--fg); font-size: 17px; font-weight: 600; cursor: pointer; }
        .qty-val { min-width: 24px; text-align: center; font-size: 14px; font-weight: 700; font-variant-numeric: tabular-nums; }
        .cta-btn { height: 46px; padding: 0 20px; border-radius: 13px; border: none; background: var(--btn-bg); color: var(--btn-fg); font-size: 14px; font-weight: 600; cursor: pointer; white-space: nowrap; transition: transform .18s ease; }
        .cta-btn:active { transform: scale(.96); }
        [hidden] { display: none !important; }
      </style>
      <article class="card" data-theme="light">
        <div class="gallery-wrap">
          <div class="slides" aria-label="Fotos del producto"></div>
          <button class="gal-arrow gal-prev" type="button" aria-label="Foto anterior"><svg viewBox="0 0 24 24"><polyline points="15 18 9 12 15 6"></polyline></svg></button>
          <button class="gal-arrow gal-next" type="button" aria-label="Foto siguiente"><svg viewBox="0 0 24 24"><polyline points="9 18 15 12 9 6"></polyline></svg></button>
          <div class="dots" aria-label="Fotos"></div>
        </div>
        <div class="panel">
          <span class="category"></span>
          <div class="head-row">
            <h2 class="title"></h2>
            <span class="rating-pill" hidden><svg class="star" viewBox="0 0 24 24" aria-hidden="true"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon></svg><span class="rating-num"></span><span class="reviews"></span></span>
          </div>
          <p class="desc"></p>
          <div class="variants"><div class="variants-label">Presentación</div><div class="variants-row" role="radiogroup" aria-label="Presentación"></div></div>
          <div class="buy-row">
            <div class="price-block"><span class="price-cap">Total</span><span class="price-val">S/ 0.00</span><span class="price-old" hidden></span></div>
            <div class="actions-right">
              <div class="stepper"><button class="step-btn step-minus" type="button" aria-label="Menos">&minus;</button><span class="qty-val">1</span><button class="step-btn step-plus" type="button" aria-label="Más">+</button></div>
              <button class="cta-btn" type="button">Agregar al pedido</button>
            </div>
          </div>
        </div>
      </article>`;
      const $ = (s) => this.shadowRoot.querySelector(s);
      this._card = $('.card'); this._slides = $('.slides'); this._dots = $('.dots'); this._prev = $('.gal-prev'); this._next = $('.gal-next');
      this._title = $('.title'); this._cat = $('.category'); this._rating = $('.rating-pill'); this._ratingNum = $('.rating-num'); this._reviews = $('.reviews');
      this._desc = $('.desc'); this._varWrap = $('.variants'); this._varRow = $('.variants-row'); this._price = $('.price-val'); this._old = $('.price-old');
      this._qtyEl = $('.qty-val'); this._cta = $('.cta-btn');
      this._prev.addEventListener('click', () => this._go(this._slide - 1));
      this._next.addEventListener('click', () => this._go(this._slide + 1));
      this._slides.addEventListener('scroll', () => {
        const i = Math.round(this._slides.scrollLeft / (this._slides.clientWidth || 1));
        if (i !== this._slide) { this._slide = i; this._dotsSync(); }
      }, { passive: true });
      $('.step-minus').addEventListener('click', () => { if (this._qty > 1) { this._qty--; this._priceSync(); } });
      $('.step-plus').addEventListener('click', () => { if (this._qty < 99) { this._qty++; this._priceSync(); } });
      this._cta.addEventListener('click', () => {
        const v = this._variants[this._sel] || { label: '', price: 0 };
        fire(this, 'add-to-cart', { id: this.getAttribute('product-id'), qty: this._qty, variant: v.label, unitPrice: v.price });
        flashAdded(this._cta, 'Agregar al pedido');
      });
    }
    _go(i) {
      const n = this._slides.children.length;
      if (!n) return;
      this._slide = (i + n) % n;
      this._slides.scrollTo({ left: this._slide * this._slides.clientWidth, behavior: reduceMotion() ? 'auto' : 'smooth' });
      this._dotsSync();
    }
    _dotsSync() {
      this._dots.querySelectorAll('.dot').forEach((d, i) => { d.classList.toggle('is-active', i === this._slide); d.setAttribute('aria-current', String(i === this._slide)); });
    }
    _syncAll() { this._syncTheme(); this._syncMeta(); this._syncGallery(); this._syncVariants(); }
    _syncTheme() { const t = this.getAttribute('theme'); this._card.dataset.theme = THEMES.includes(t) ? t : 'light'; }
    _syncMeta() {
      this._title.textContent = this.getAttribute('title') || 'Producto';
      this._cat.textContent = this.getAttribute('category') || '';
      this._cat.hidden = !this.getAttribute('category');
      this._desc.textContent = this.getAttribute('description') || '';
      const rating = this.getAttribute('rating');
      this._rating.hidden = !rating; // sin datos reales no se muestra calificación
      this._ratingNum.textContent = rating || '';
      const rev = this.getAttribute('reviews');
      this._reviews.textContent = rev ? `(${rev})` : '';
    }
    _syncGallery() {
      const imgs = this._parseImages(this.getAttribute('images'));
      this._slides.textContent = '';
      this._dots.textContent = '';
      this._slide = 0;
      imgs.forEach((src, i) => {
        const slide = el('div', 'slide');
        const img = el('img');
        img.src = src;
        img.alt = `${this.getAttribute('title') || 'Producto'}, foto ${i + 1}`;
        img.addEventListener('error', () => { img.style.opacity = '0'; });
        slide.appendChild(img);
        this._slides.appendChild(slide);
        const dot = el('button', `dot ${i === 0 ? 'is-active' : ''}`);
        dot.type = 'button';
        dot.setAttribute('aria-label', `Ver foto ${i + 1}`);
        dot.addEventListener('click', () => this._go(i));
        this._dots.appendChild(dot);
      });
      this._slides.scrollLeft = 0;
      const multi = imgs.length > 1;
      this._prev.hidden = this._next.hidden = this._dots.hidden = !multi;
    }
    _syncVariants() {
      this._variants = this._parseVariants(this.getAttribute('variants'));
      if (this._sel >= this._variants.length) this._sel = 0;
      this._varRow.textContent = '';
      this._varWrap.hidden = this._variants.length <= 1; // un solo precio: sin selector
      this._variants.forEach((v, i) => {
        const b = el('button', `chip ${i === this._sel ? 'is-active' : ''}`, v.label);
        b.type = 'button';
        b.setAttribute('role', 'radio');
        b.setAttribute('aria-checked', String(i === this._sel));
        b.addEventListener('click', () => { this._sel = i; this._syncVariants(); });
        this._varRow.appendChild(b);
      });
      this._priceSync();
    }
    _priceSync() {
      const v = this._variants[this._sel] || { price: 0 };
      this._qtyEl.textContent = String(this._qty);
      this._price.textContent = money(v.price * this._qty);
      const old = parseFloat(this.getAttribute('old-price'));
      const showOld = this._variants.length <= 1 && old > v.price;
      this._old.hidden = !showOld;
      this._old.textContent = showOld ? `Antes ${money(old * this._qty)}` : '';
    }
  }

  /* ---------------------------------------------------------------------------
   * <glass-product-hero product-id badge category title description features="A|B" price old-price cta image theme>
   * Eventos: add-to-cart {id, qty:1} · open-product {id}
   * ------------------------------------------------------------------------- */
  class GlassProductHero extends HTMLElement {
    static get observedAttributes() { return ['badge', 'category', 'title', 'description', 'features', 'price', 'old-price', 'cta', 'image', 'theme', 'product-id']; }
    constructor() { super(); this.attachShadow({ mode: 'open' }); }
    connectedCallback() { if (!this._hero) this._render(); this._sync(); }
    attributeChangedCallback() { if (this._hero) this._sync(); }
    _render() {
      this.shadowRoot.innerHTML = `<style>${THEME_CSS}
        :host { display: block; width: 100%; perspective: 1100px; }
        .hero { position: relative; width: 100%; border-radius: 30px; overflow: hidden; display: grid; grid-template-columns: 1.05fr 1fr; transform-style: preserve-3d;
          transform: rotateX(var(--rx, 0deg)) rotateY(var(--ry, 0deg)); backdrop-filter: blur(24px) saturate(170%); -webkit-backdrop-filter: blur(24px) saturate(170%);
          background: var(--card-bg); border: 1px solid var(--card-border); box-shadow: inset 0 1px 0 var(--card-hi), var(--card-shadow); color: var(--fg); transition: transform .24s cubic-bezier(.22,1,.36,1); }
        @media (max-width: 820px) { .hero { grid-template-columns: 1fr; } }
        .sheen { position: absolute; inset: 0; pointer-events: none; z-index: 4; opacity: var(--sheen-o, 0); background: radial-gradient(420px circle at var(--mx, 50%) var(--my, 50%), var(--sheen) 0%, transparent 65%); transition: opacity .3s ease; }
        .visual-col { position: relative; min-height: 300px; overflow: hidden; background: rgba(120,125,135,.14); cursor: pointer; }
        .visual-img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; transition: transform .65s cubic-bezier(.22,1,.36,1); }
        .hero:hover .visual-img { transform: scale(1.04); }
        .hero-badge { position: absolute; top: 16px; left: 16px; z-index: 2; padding: 7px 14px; border-radius: 999px; font-size: 12px; font-weight: 600; color: var(--fg); background: var(--badge-bg); border: 1px solid rgba(255,255,255,.45); backdrop-filter: blur(16px); -webkit-backdrop-filter: blur(16px); }
        .info-col { position: relative; z-index: 2; padding: 28px 30px; display: flex; flex-direction: column; justify-content: center; gap: 14px; }
        @media (max-width: 560px) { .info-col { padding: 22px 20px; } .visual-col { min-height: 240px; } }
        .category { font-size: 11.5px; font-weight: 600; text-transform: uppercase; letter-spacing: .08em; color: var(--fg-sub); }
        .title { margin: 0; font-size: clamp(21px, 2.4vw, 27px); font-weight: 700; letter-spacing: -.025em; line-height: 1.18; cursor: pointer; }
        .desc { margin: 0; font-size: 14px; line-height: 1.55; color: var(--fg-sub); display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
        .features { display: flex; flex-wrap: wrap; gap: 8px; }
        .feat-pill { padding: 6px 11px; border-radius: 999px; font-size: 11.5px; font-weight: 500; background: var(--chip-bg); border: 1px solid var(--chip-border); }
        .foot-row { margin-top: 6px; display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 14px; }
        .prices { display: flex; align-items: baseline; gap: 10px; }
        .price-now { font-size: 26px; font-weight: 700; letter-spacing: -.025em; font-variant-numeric: tabular-nums; }
        .price-old { font-size: 14.5px; color: var(--fg-sub); text-decoration: line-through; }
        .cta-btn { height: 46px; padding: 0 22px; border-radius: 14px; border: none; background: var(--btn-bg); color: var(--btn-fg); font-size: 14px; font-weight: 600; cursor: pointer; transition: transform .18s ease; }
        .cta-btn:active { transform: scale(.96); }
        [hidden] { display: none !important; }
      </style>
      <article class="hero" data-theme="light">
        <div class="sheen" aria-hidden="true"></div>
        <div class="visual-col" role="button" tabindex="0"><img class="visual-img" alt=""><span class="hero-badge" hidden></span></div>
        <div class="info-col">
          <span class="category"></span>
          <h2 class="title"></h2>
          <p class="desc"></p>
          <div class="features"></div>
          <div class="foot-row"><div class="prices"><span class="price-now"></span><span class="price-old" hidden></span></div><button class="cta-btn" type="button"></button></div>
        </div>
      </article>`;
      const $ = (s) => this.shadowRoot.querySelector(s);
      this._hero = $('.hero'); this._img = $('.visual-img'); this._badge = $('.hero-badge'); this._cat = $('.category'); this._title = $('.title');
      this._desc = $('.desc'); this._feats = $('.features'); this._now = $('.price-now'); this._old = $('.price-old'); this._cta = $('.cta-btn'); this._visual = $('.visual-col');
      this._img.addEventListener('error', () => { this._img.style.opacity = '0'; });
      // Inclinación 3D y brillo que sigue al mouse (no en celular ni con "reducir movimiento")
      this._hero.addEventListener('pointermove', (e) => {
        if (e.pointerType === 'touch' || reduceMotion()) return;
        const r = this._hero.getBoundingClientRect();
        const x = e.clientX - r.left, y = e.clientY - r.top;
        this._hero.style.setProperty('--rx', `${(-(y / r.height - 0.5) * 5).toFixed(2)}deg`);
        this._hero.style.setProperty('--ry', `${((x / r.width - 0.5) * 6).toFixed(2)}deg`);
        this._hero.style.setProperty('--mx', `${x.toFixed(1)}px`);
        this._hero.style.setProperty('--my', `${y.toFixed(1)}px`);
        this._hero.style.setProperty('--sheen-o', '1');
      });
      this._hero.addEventListener('pointerleave', () => {
        this._hero.style.setProperty('--rx', '0deg');
        this._hero.style.setProperty('--ry', '0deg');
        this._hero.style.setProperty('--sheen-o', '0');
      });
      const open = () => fire(this, 'open-product', { id: this.getAttribute('product-id') });
      this._visual.addEventListener('click', open);
      this._visual.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } });
      this._title.addEventListener('click', open);
      this._cta.addEventListener('click', () => {
        fire(this, 'add-to-cart', { id: this.getAttribute('product-id'), qty: 1 });
        flashAdded(this._cta, this.getAttribute('cta') || 'Agregar al pedido');
      });
    }
    _sync() {
      const t = this.getAttribute('theme');
      this._hero.dataset.theme = THEMES.includes(t) ? t : 'light';
      const badge = this.getAttribute('badge') || '';
      this._badge.textContent = badge;
      this._badge.hidden = !badge;
      this._cat.textContent = this.getAttribute('category') || '';
      this._title.textContent = this.getAttribute('title') || 'Producto destacado';
      this._desc.textContent = this.getAttribute('description') || '';
      this._now.textContent = money(this.getAttribute('price'));
      const old = parseFloat(this.getAttribute('old-price'));
      const showOld = old > parseFloat(this.getAttribute('price'));
      this._old.hidden = !showOld;
      this._old.textContent = showOld ? money(old) : '';
      if (!this._cta.classList.contains('is-added')) this._cta.textContent = this.getAttribute('cta') || 'Agregar al pedido';
      const img = this.getAttribute('image') || '';
      if (img && this._img.getAttribute('src') !== img) { this._img.style.opacity = '1'; this._img.src = img; }
      this._img.alt = this.getAttribute('title') || '';
      this._visual.setAttribute('aria-label', `Ver ${this.getAttribute('title') || 'producto'}`);
      this._feats.textContent = '';
      (this.getAttribute('features') || '').split('|').map((s) => s.trim()).filter(Boolean)
        .forEach((f) => this._feats.appendChild(el('span', 'feat-pill', f)));
    }
  }

  if (!customElements.get('glass-product-rail')) customElements.define('glass-product-rail', GlassProductRail);
  if (!customElements.get('glass-product-detail-card')) customElements.define('glass-product-detail-card', GlassProductDetailCard);
  if (!customElements.get('glass-product-hero')) customElements.define('glass-product-hero', GlassProductHero);
})();
