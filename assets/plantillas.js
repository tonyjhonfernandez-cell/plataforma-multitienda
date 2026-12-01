/* =============================================================================
   CATALOKO · Plantillas de tienda
   Cada tienda elige una plantilla (y su variante) en "Apariencia y datos".
   Se guarda en Config_Tiendas.Redes_JSON → redes.plantilla / redes.variante / redes.logo
   El Clásico es el diseño original y vive en app.js; aquí están las demás.
   Los componentes de vidrio (glass-ui) se cargan solo cuando la plantilla los usa.
   ========================================================================== */

const PLANTILLAS = [
  { id: 'clasico', name: 'Clásico', desc: 'Cuadrícula limpia y clara' },
  { id: 'boutique', name: 'Boutique', desc: 'Elegante, logo grande al centro', font: 'Playfair+Display:ital,wght@0,500;0,600;0,700;1,400' },
  { id: 'vitrina', name: 'Vitrina Glass', desc: 'Tarjetas de cristal esmerilado', glass: true,
    variantes: [
      { id: 'claro', name: 'Claro', theme: 'light' },
      { id: 'calido', name: 'Cálido', theme: 'warm' },
      { id: 'oscuro', name: 'Oscuro', theme: 'dark' }
    ] },
  { id: 'mercado', name: 'Mercado', desc: 'Lista rápida para pedir', font: 'Nunito:wght@600;700;800;900' },
  { id: 'editorial', name: 'Editorial', desc: 'Letras grandes, estilo revista', font: 'Space+Grotesk:wght@400;500;700' },
  { id: 'tactil', name: 'Táctil', desc: 'Botones con relieve, como un equipo', glass: true,
    variantes: [
      { id: 'claro', name: 'Cerámica', theme: 'light' },
      { id: 'oscuro', name: 'Grafito', theme: 'dark' }
    ] },
  { id: 'artesanal', name: 'Artesanal', desc: 'Cálida, fotos en círculo', glass: true, font: 'Fraunces:opsz,wght@9..144,600;9..144,700' }
];

// Estilos de vidrio de la versión anterior → Vitrina Glass
const LEGACY_VISTAS = { 'vidrio-claro': ['vitrina', 'claro'], 'vidrio-calido': ['vitrina', 'calido'], 'vidrio-oscuro': ['vitrina', 'oscuro'] };
const LOGO_TAMANOS = [
  { id: 'normal', name: 'Normal' },
  { id: 'grande', name: 'Grande' },
  { id: 'xl', name: 'Muy grande' }
];
const LOGO_FORMAS = [
  { id: 'circulo', name: 'Círculo' },
  { id: 'redondeado', name: 'Cuadrado' },
  { id: 'libre', name: 'Sin marco' }
];
const FAV_CAT = '__favoritos__';
const FAV_PREFIX = 'plat_fav_v1_';
const TPL_BG = {
  vitrina: { light: '#eef1f6', warm: '#f1e6d8', dark: '#0c1018' },
  tactil: { light: '#e6e9ef', dark: '#17191e' },
  artesanal: '#f5efe6'
};

/* ---------- Lectura de la configuración ---------- */

/** Vista previa desde el panel: ?plantilla=boutique&variante=... (no se guarda). */
function plantillaOverride() {
  const q = new URLSearchParams(window.location.search);
  const id = q.get('plantilla');
  return id && PLANTILLAS.some((t) => t.id === id) ? { id, variante: q.get('variante') || '' } : null;
}

function resolvePlantilla(id, variante) {
  const def = PLANTILLAS.find((t) => t.id === id) || PLANTILLAS[0];
  const vars = def.variantes || null;
  const v = vars ? (vars.find((x) => x.id === variante) || vars[0]) : null;
  return { def, id: def.id, variante: v ? v.id : '', theme: v ? v.theme : '', dark: !!v && v.theme === 'dark' };
}

/** Plantilla guardada por la tienda (con compatibilidad para los estilos de vidrio anteriores). */
function savedPlantilla(cfg) {
  const r = (cfg && cfg.redes) || {};
  if (r.plantilla) return { id: r.plantilla, variante: r.variante || '' };
  if (LEGACY_VISTAS[r.vista]) return { id: LEGACY_VISTAS[r.vista][0], variante: LEGACY_VISTAS[r.vista][1] };
  return { id: 'clasico', variante: '' };
}

function storePlantilla(cfg, { preview = true } = {}) {
  const o = (preview && plantillaOverride()) || savedPlantilla(cfg);
  return resolvePlantilla(o.id, o.variante);
}

function storeLogo(cfg) {
  const l = (cfg && cfg.redes && cfg.redes.logo) || {};
  const q = new URLSearchParams(window.location.search);
  const tamano = q.get('logo') || l.tamano;
  const forma = q.get('forma') || l.forma;
  return {
    tamano: LOGO_TAMANOS.some((x) => x.id === tamano) ? tamano : 'normal',
    forma: LOGO_FORMAS.some((x) => x.id === forma) ? forma : '' // '' = la forma propia de cada plantilla
  };
}

/* ---------- Carga bajo demanda (scripts y tipografías) ---------- */
const loadedScripts = {};
function loadScriptOnce(src) {
  if (!loadedScripts[src]) {
    loadedScripts[src] = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = src;
      s.async = true;
      s.onload = resolve;
      s.onerror = () => { delete loadedScripts[src]; reject(new Error('No se pudo cargar ' + src)); };
      document.head.appendChild(s);
    });
  }
  return loadedScripts[src];
}
const loadGlassUi = () => loadScriptOnce('/assets/vendor/glass-ui.js');
const loadGlassKit = () => loadScriptOnce('/assets/glass.js');

const loadedFonts = new Set();
function loadTplFont(spec) {
  if (!spec || loadedFonts.has(spec)) return;
  loadedFonts.add(spec);
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = `https://fonts.googleapis.com/css2?family=${spec}&display=swap`;
  document.head.appendChild(link);
}

/** Estilos extra dentro de un componente con Shadow DOM (por ejemplo, ocultar calificaciones de ejemplo). */
function patchShadow(el, css) {
  customElements.whenDefined(el.localName).then(() => {
    const root = el.shadowRoot;
    if (!root || root.querySelector('style[data-cataloko]')) return;
    const s = document.createElement('style');
    s.setAttribute('data-cataloko', '');
    s.textContent = css;
    root.appendChild(s);
  });
}

/* ---------- Aplicar la plantilla a la página ---------- */
let activeTpl = resolvePlantilla('clasico');

function applyPlantilla(cfg) {
  clearPlantilla();
  const tpl = storePlantilla(cfg);
  activeTpl = tpl;
  const b = document.body.classList;
  b.add(`tpl-${tpl.id}`);
  if (tpl.variante) b.add(`tpl-v-${tpl.variante}`);
  if (tpl.dark) b.add('tpl-dark');
  const logo = storeLogo(cfg);
  b.add(`logo-${logo.tamano}`);
  loadTplFont(tpl.def.font);
  if (tpl.def.glass) loadGlassUi().catch(() => {});
  if (tpl.id === 'vitrina') loadGlassKit().catch(() => {});

  // Fondos propios de las plantillas de vidrio y relieve
  const bg = tpl.id === 'artesanal' ? TPL_BG.artesanal : (TPL_BG[tpl.id] || {})[tpl.theme];
  if (bg) {
    document.body.style.backgroundColor = bg;
    document.body.classList.remove('bg-art');
    $('pageBackdrop').style.cssText = tpl.id === 'vitrina' ? glassBackdropCss(tpl.theme) : `background:${bg}`;
  }
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', tpl.dark ? bg : '#ffffff');
  return tpl;
}

function clearPlantilla() {
  activeTpl = resolvePlantilla('clasico');
  const b = document.body.classList;
  [...b].forEach((c) => { if (/^(tpl-|logo-)/.test(c)) b.remove(c); });
  document.body.style.backgroundColor = '';
  const extra = $('tplDock');
  if (extra) extra.remove();
  const icon = $('tplCartIcon');
  if (icon) show(icon, false);
}

/** Fondo detrás del vidrio: manchas suaves con los colores de la tienda. */
function glassBackdropCss(theme) {
  const P = 'rgb(var(--primary)';
  const A = 'rgb(var(--accent)';
  const base = TPL_BG.vitrina[theme] || TPL_BG.vitrina.light;
  const k = theme === 'dark' ? [0.42, 0.3, 0.22] : [0.3, 0.24, 0.16];
  return `background-color:${base};background-image:` +
    `radial-gradient(40rem 32rem at 8% 0%, ${P} / ${k[0]}), transparent 70%),` +
    `radial-gradient(36rem 30rem at 100% 18%, ${A} / ${k[1]}), transparent 70%),` +
    `radial-gradient(44rem 34rem at 40% 100%, ${P} / ${k[2]}), transparent 70%);`;
}

/* ---------- Logo ---------- */

/** Logo de la tienda según tamaño y forma elegidos. place: header | hero | footer */
function logoMarkup(cfg, place = 'header', { defaultForma = 'libre' } = {}) {
  if (!cfg || !cfg.logoUrl) return '';
  const l = storeLogo(cfg);
  const shape = l.forma || defaultForma;
  const px = place === 'hero'
    ? { normal: 96, grande: 132, xl: 168 }[l.tamano]
    : place === 'footer' ? 40 : { normal: 40, grande: 52, xl: 64 }[l.tamano];
  const src = esc(imgUrl(cfg.logoUrl, Math.min(512, px * 3)));
  if (shape === 'libre') {
    return `<img src="${src}" alt="${esc(cfg.nombre)}" class="tpl-logo w-auto object-contain" style="height:${px}px;max-width:${px * 3.2}px" onerror="fallbackImg(this)">`;
  }
  const round = shape === 'circulo' ? 'rounded-full' : 'rounded-[22%]';
  return `<span class="tpl-logo inline-flex shrink-0 items-center justify-center overflow-hidden ${round} bg-white ring-1 ring-black/5" style="width:${px}px;height:${px}px">
      <img src="${src}" alt="${esc(cfg.nombre)}" class="h-full w-full object-contain p-[8%]" onerror="fallbackImg(this)">
    </span>`;
}

/* ---------- Favoritos (lista de cada cliente, guardada en su navegador) ---------- */
function loadFavs() {
  if (!currentSlug) return [];
  try {
    const list = JSON.parse(localStorage.getItem(FAV_PREFIX + currentSlug) || '[]');
    return Array.isArray(list) ? list.filter((x) => typeof x === 'string') : [];
  } catch (e) {
    return [];
  }
}

function saveFavs(list) {
  try { localStorage.setItem(FAV_PREFIX + currentSlug, JSON.stringify(list.slice(0, 300))); } catch (e) {}
}

const isFav = (id) => loadFavs().includes(id);

function setFav(id, on, { rerender = true } = {}) {
  const favs = loadFavs().filter((x) => x !== id);
  if (on) favs.unshift(id);
  saveFavs(favs);
  showToast(on ? 'Guardado en favoritos' : 'Quitado de favoritos');
  if (!favs.length && selectedCatId === FAV_CAT) selectedCatId = 'all';
  renderStoreCategories();
  if (rerender) renderStoreProducts();
}

function toggleFav(id) {
  setFav(id, !isFav(id));
}

const HEART_SVG = '<svg viewBox="0 0 24 24" class="h-[18px] w-[18px]" aria-hidden="true"><path d="M12 20.5s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.7c0 5.6-7.5 10.2-7.5 10.2z" fill="var(--heart-fill, none)" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>';
const PLUS_SVG = '<svg viewBox="0 0 24 24" class="h-4 w-4" aria-hidden="true"><path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>';
const MINUS_SVG = '<svg viewBox="0 0 24 24" class="h-4 w-4" aria-hidden="true"><path d="M5 12h14" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>';

function heartButton(p, cls = '') {
  const on = isFav(p.id);
  return `<button type="button" onclick="event.stopPropagation(); toggleFav(${jsArg(p.id)})" aria-pressed="${on}"
    aria-label="${on ? 'Quitar de favoritos' : 'Guardar en favoritos'}: ${esc(p.nombre)}" class="fav-heart ${on ? 'is-on' : ''} ${cls}">${HEART_SVG}</button>`;
}

/* ---------- Datos comunes ---------- */
const cartQtyOf = (id) => (cartItems.find((i) => i.prodId === id) || {}).qty || 0;

/** Suma o resta del pedido sin mensajes (para los botones − / +). */
function tplStep(id, delta) {
  const item = cartItems.find((i) => i.prodId === id);
  if (item) item.qty += delta;
  else if (delta > 0) cartItems.push({ prodId: id, qty: delta });
  cartItems = cartItems.filter((i) => i.qty > 0);
  saveCart();
  updateCartBadge(delta > 0);
  renderStoreProducts();
}

function tplCategoryItems() {
  const products = (storeData && storeData.productos) || [];
  const cats = ((storeData && storeData.categorias) || []).filter((c) => products.some((p) => p.idCat === c.id));
  const favCount = loadFavs().filter((id) => products.some((p) => p.id === id)).length;
  const items = cats.length > 1 ? [{ id: 'all', name: 'Todos' }, ...cats.map((c) => ({ id: c.id, name: c.nombre }))] : [];
  if (favCount) {
    if (!items.length) items.push({ id: 'all', name: 'Todos' });
    items.push({ id: FAV_CAT, name: `Favoritos · ${favCount}` });
  }
  if (!items.some((i) => i.id === selectedCatId)) selectedCatId = 'all';
  return items;
}

function tplFilteredProducts() {
  const list = (storeData && storeData.productos) || [];
  const favs = selectedCatId === FAV_CAT ? loadFavs() : null;
  return list
    .filter((p) => {
      const okCat = selectedCatId === 'all' || (favs ? favs.includes(p.id) : p.idCat === selectedCatId);
      const text = `${p.nombre || ''} ${p.descripcion || ''}`.toLowerCase();
      return okCat && (!searchTerm || text.includes(searchTerm));
    })
    .sort((a, b) => Number(!!b.destacado) - Number(!!a.destacado));
}

function tplSetHeading(count) {
  const name = selectedCatId === FAV_CAT ? 'Tus favoritos' : selectedCatId === 'all' ? 'Catálogo' : getStoreCategoryName(selectedCatId) || 'Catálogo';
  $('catalogTitle').textContent = searchTerm ? 'Resultados' : name;
  $('storeProductCount').textContent = `${count} producto${count === 1 ? '' : 's'}`;
}

function tplEmpty() {
  const any = ((storeData && storeData.productos) || []).length;
  return `<div class="tpl-empty col-span-full rounded-3xl border border-dashed py-14 text-center">
      <p class="text-sm font-semibold">${any ? 'No encontramos productos' : 'Pronto habrá productos aquí'}</p>
      <p class="mt-1 text-sm opacity-70">${any ? 'Prueba con otra palabra o categoría.' : 'Vuelve en unos días.'}</p>
    </div>`;
}

const firstImg = (p, w) => (p.imagenes && p.imagenes[0] ? esc(imgUrl(p.imagenes[0], w)) : '');
const imgTag = (p, w, cls, idx) => (p.imagenes && p.imagenes[0]
  ? `<img src="${firstImg(p, w)}" alt="${esc(p.nombre)}" ${idx < 4 ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async" onerror="fallbackImg(this)" class="${cls}">`
  : `<span class="flex h-full w-full items-center justify-center text-xs font-medium opacity-50">Sin foto</span>`);
const priceRow = (p, cls = '', stack = false) => {
  const pct = discountPct(p);
  return `<span class="tpl-price whitespace-nowrap ${cls}">${formatPEN(p.precio)}</span>${pct ? ` <span class="tpl-old whitespace-nowrap text-xs line-through opacity-60 ${stack ? 'block' : ''}">${formatPEN(p.precioAnterior)}</span>` : ''}`;
};

function waLink(cfg, cls, label = 'Escribir por WhatsApp') {
  const phone = normalizeWhatsapp(cfg.whatsapp);
  return phone ? `<a href="https://wa.me/${phone}" target="_blank" rel="noopener" class="${cls}">${label}</a>` : '';
}

/** Filtros de texto simples (los usan varias plantillas). */
function tplTextTabs(itemCls, onCls) {
  const items = tplCategoryItems();
  show('categorySection', items.length > 0);
  $('categoryChips').innerHTML = items.map((c) => `
    <button type="button" onclick="filterByCategory(${jsArg(c.id)})" aria-pressed="${selectedCatId === c.id}" class="${itemCls} ${selectedCatId === c.id ? onCls : ''}">${esc(c.name)}</button>`).join('');
}

/* =============================================================================
   BOUTIQUE · serif elegante, logo grande centrado sobre la portada
   ========================================================================== */
const TplBoutique = {
  hero(cfg) {
    const place = locationLabel(cfg);
    const logo = logoMarkup(cfg, 'hero', { defaultForma: 'circulo' });
    $('heroContainer').innerHTML = `
      <div class="bq-hero text-center">
        <div class="bq-cover relative h-44 overflow-hidden rounded-[28px] sm:h-72">
          ${cfg.bannerUrl ? `<img src="${esc(imgUrl(cfg.bannerUrl, 1600))}" alt="" class="h-full w-full object-cover" onerror="this.remove()">` : ''}
        </div>
        <div class="relative mx-auto -mt-14 flex max-w-2xl flex-col items-center px-4 sm:-mt-20">
          ${logo ? `<div class="bq-logo">${logo}</div>` : '<div class="h-14 sm:h-20"></div>'}
          <h1 class="font-tpl mt-4 text-4xl font-semibold leading-tight sm:text-6xl">${esc(cfg.nombre)}</h1>
          ${cfg.slogan ? `<p class="font-tpl mt-2 text-lg italic opacity-80 sm:text-xl">${esc(cfg.slogan)}</p>` : ''}
          ${place ? `<p class="mt-3 text-[11px] font-semibold uppercase tracking-[0.25em] opacity-60">${esc(place)}</p>` : ''}
          ${waLink(cfg, 'bq-btn mt-5', 'Escribir por WhatsApp')}
        </div>
      </div>`;
  },
  categories() { tplTextTabs('bq-tab', 'is-on'); },
  products() {
    const list = tplFilteredProducts();
    tplSetHeading(list.length);
    const grid = $('storeProductGrid');
    grid.className = 'grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-6 md:grid-cols-3 lg:grid-cols-4';
    grid.innerHTML = list.length ? list.map((p, i) => {
      const qty = cartQtyOf(p.id);
      const pct = discountPct(p);
      return `
      <article class="bq-card group text-center">
        <div class="relative">
          <button type="button" onclick="openProductDetailModal(${jsArg(p.id)})" class="block aspect-[4/5] w-full overflow-hidden rounded-[18px] bg-white" aria-label="Ver ${esc(p.nombre)}">
            ${imgTag(p, 600, 'h-full w-full object-cover transition duration-700 group-hover:scale-[1.04]', i)}
          </button>
          ${pct ? `<span class="absolute left-3 top-3 rounded-full bg-white/90 px-2.5 py-0.5 text-[11px] font-semibold">-${pct}%</span>` : ''}
          ${heartButton(p, 'absolute right-3 top-3')}
        </div>
        <h3 class="font-tpl mt-3 line-clamp-2 cursor-pointer text-base font-medium leading-snug sm:text-lg" onclick="openProductDetailModal(${jsArg(p.id)})">${esc(p.nombre)}</h3>
        <p class="mt-1 text-sm">${priceRow(p, 'font-semibold')}</p>
        <button type="button" onclick="addToCartById(${jsArg(p.id)}, 1)" class="bq-add mt-3">${qty ? `En tu pedido · ${qty}` : 'Agregar'}</button>
      </article>`;
    }).join('') : tplEmpty();
  }
};

/* =============================================================================
   EDITORIAL · nombre enorme, bordes marcados, estilo revista
   ========================================================================== */
const TplEditorial = {
  hero(cfg) {
    const place = locationLabel(cfg);
    const logo = logoMarkup(cfg, 'hero');
    $('heroContainer').innerHTML = `
      <div class="ed-hero">
        ${logo ? `<div class="mb-4">${logo}</div>` : ''}
        <h1 class="font-tpl break-words text-[clamp(2.75rem,12vw,7.5rem)] font-bold uppercase leading-[0.88] tracking-[-0.04em]">${esc(cfg.nombre)}</h1>
        <div class="ed-rule mt-5 grid gap-3 pt-4 text-sm sm:grid-cols-3">
          <p class="font-medium">${esc(cfg.slogan || 'Catálogo online')}</p>
          <p class="opacity-70">${esc(place || 'Pedidos por WhatsApp')}</p>
          <p class="sm:text-right">${waLink(cfg, 'font-bold underline decoration-2 underline-offset-4 hover:text-primary', 'Escribir por WhatsApp →')}</p>
        </div>
        ${cfg.bannerUrl ? `<div class="ed-banner mt-6 overflow-hidden"><img src="${esc(imgUrl(cfg.bannerUrl, 1600))}" alt="" class="aspect-[16/7] max-h-[440px] w-full object-cover" onerror="this.parentNode.remove()"></div>` : ''}
      </div>`;
  },
  categories() {
    const items = tplCategoryItems();
    show('categorySection', items.length > 0);
    $('categoryChips').innerHTML = items.map((c, i) => `
      <button type="button" onclick="filterByCategory(${jsArg(c.id)})" aria-pressed="${selectedCatId === c.id}" class="ed-tab ${selectedCatId === c.id ? 'is-on' : ''}"><span class="opacity-50">${String(i + 1).padStart(2, '0')}</span> ${esc(c.name)}</button>`).join('');
  },
  products() {
    const list = tplFilteredProducts();
    tplSetHeading(list.length);
    const grid = $('storeProductGrid');
    grid.className = 'grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3';
    grid.innerHTML = list.length ? list.map((p, i) => {
      const qty = cartQtyOf(p.id);
      const pct = discountPct(p);
      return `
      <article class="ed-card group flex flex-col">
        <div class="relative">
          <button type="button" onclick="openProductDetailModal(${jsArg(p.id)})" class="ed-media block aspect-square w-full overflow-hidden bg-white" aria-label="Ver ${esc(p.nombre)}">
            ${imgTag(p, 700, 'h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]', i)}
          </button>
          ${pct ? `<span class="absolute left-0 top-0 bg-primary px-2.5 py-1 text-xs font-bold text-on-primary">-${pct}%</span>` : ''}
          ${heartButton(p, 'ed-heart absolute right-0 top-0')}
        </div>
        <div class="flex flex-1 items-start justify-between gap-3 p-4">
          <div class="min-w-0">
            <p class="font-mono text-xs opacity-50">${String(i + 1).padStart(2, '0')}${getStoreCategoryName(p.idCat) ? ' / ' + esc(getStoreCategoryName(p.idCat)) : ''}</p>
            <h3 class="font-tpl mt-1 cursor-pointer text-lg font-bold uppercase leading-tight tracking-tight" onclick="openProductDetailModal(${jsArg(p.id)})">${esc(p.nombre)}</h3>
          </div>
          <p class="shrink-0 text-right">${priceRow(p, 'font-tpl block text-xl font-bold')}</p>
        </div>
        <button type="button" onclick="addToCartById(${jsArg(p.id)}, 1)" class="ed-add">${qty ? `En tu pedido (${qty}) · Agregar otro` : 'Agregar al pedido'} <span aria-hidden="true">+</span></button>
      </article>`;
    }).join('') : tplEmpty();
  }
};

/* =============================================================================
   MERCADO · logo grande a la izquierda, lista de filas con − / +
   ========================================================================== */
const TplMercado = {
  hero(cfg) {
    const place = locationLabel(cfg);
    const forma = storeLogo(cfg).forma || 'redondeado';
    const logo = logoMarkup(cfg, 'hero', { defaultForma: 'redondeado' });
    $('heroContainer').innerHTML = `
      <div class="mk-hero overflow-hidden rounded-[28px] bg-white shadow-card">
        <div class="mk-band relative h-24 sm:h-36">
          ${cfg.bannerUrl ? `<img src="${esc(imgUrl(cfg.bannerUrl, 1600))}" alt="" class="h-full w-full object-cover" onerror="this.remove()">` : ''}
        </div>
        <div class="flex flex-col gap-4 px-5 pb-5 sm:flex-row sm:items-end sm:px-7 sm:pb-6">
          ${logo ? `<div class="relative z-10 -mt-12 w-fit shrink-0 bg-white p-1.5 shadow-card sm:-mt-16 ${forma === 'circulo' ? 'rounded-full' : forma === 'libre' ? 'rounded-2xl' : 'rounded-[26%]'}">${logo}</div>` : ''}
          <div class="min-w-0 flex-1 ${logo ? '' : 'pt-4'}">
            <h1 class="font-tpl text-3xl font-black leading-tight tracking-tight text-slate-900 sm:text-4xl">${esc(cfg.nombre)}</h1>
            ${cfg.slogan ? `<p class="mt-1 text-sm font-semibold text-slate-600 sm:text-base">${esc(cfg.slogan)}</p>` : ''}
            <div class="mt-3 flex flex-wrap gap-2 text-xs font-bold">
              ${place ? `<span class="rounded-full bg-slate-100 px-3 py-1.5 text-slate-700">${esc(place)}</span>` : ''}
              <span class="rounded-full bg-primary/10 px-3 py-1.5 text-primary">Pedidos por WhatsApp</span>
            </div>
          </div>
          ${waLink(cfg, 'btn-primary shrink-0 rounded-2xl px-5 py-3 text-sm', 'Escribir por WhatsApp')}
        </div>
      </div>`;
  },
  categories() { tplTextTabs('mk-pill', 'is-on'); },
  products() {
    const list = tplFilteredProducts();
    tplSetHeading(list.length);
    const grid = $('storeProductGrid');
    grid.className = 'grid grid-cols-1 gap-3 md:grid-cols-2';
    grid.innerHTML = list.length ? list.map((p, i) => {
      const qty = cartQtyOf(p.id);
      const pct = discountPct(p);
      return `
      <article class="mk-row flex items-center gap-3 rounded-3xl bg-white p-2.5 pr-3 shadow-card">
        <button type="button" onclick="openProductDetailModal(${jsArg(p.id)})" class="relative h-24 w-24 shrink-0 overflow-hidden rounded-2xl bg-slate-100 sm:h-28 sm:w-28" aria-label="Ver ${esc(p.nombre)}">
          ${imgTag(p, 300, 'h-full w-full object-cover', i)}
          ${pct ? `<span class="absolute left-1.5 top-1.5 rounded-lg bg-accent px-1.5 py-0.5 text-[10px] font-extrabold text-on-accent">-${pct}%</span>` : ''}
        </button>
        <div class="min-w-0 flex-1 cursor-pointer" onclick="openProductDetailModal(${jsArg(p.id)})">
          <h3 class="font-tpl line-clamp-2 text-[15px] font-extrabold leading-snug text-slate-900">${esc(p.nombre)}</h3>
          ${p.descripcion ? `<p class="mt-0.5 line-clamp-1 text-xs text-slate-500">${esc(p.descripcion)}</p>` : ''}
          <p class="mt-1.5 leading-tight text-slate-900">${priceRow(p, 'font-tpl text-base font-black', true)}</p>
        </div>
        <div class="flex shrink-0 flex-col items-end gap-2">
          ${heartButton(p, 'mk-heart')}
          ${qty ? `
          <div class="mk-step" role="group" aria-label="Cantidad de ${esc(p.nombre)}">
            <button type="button" onclick="tplStep(${jsArg(p.id)}, -1)" aria-label="Quitar uno">${MINUS_SVG}</button>
            <span aria-live="polite">${qty}</span>
            <button type="button" onclick="tplStep(${jsArg(p.id)}, 1)" aria-label="Agregar uno">${PLUS_SVG}</button>
          </div>` : `<button type="button" onclick="tplStep(${jsArg(p.id)}, 1)" class="btn-primary h-9 rounded-full px-4 text-xs font-extrabold">Agregar</button>`}
        </div>
      </article>`;
    }).join('') : tplEmpty();
  }
};

/* =============================================================================
   VITRINA GLASS · glass-product-hero + glass-product-card (glass-ui)
   ========================================================================== */
const TplVitrina = {
  hero(cfg, tpl) {
    const hero = $('heroContainer');
    const list = (storeData.productos || []).filter((p) => p.imagenes && p.imagenes[0]);
    const featured = list.find((p) => p.destacado) || list.find((p) => discountPct(p)) || list[0];
    const place = locationLabel(cfg);
    const logo = logoMarkup(cfg, 'hero');
    hero.innerHTML = `
      <div class="vt-head mb-6 flex flex-col gap-4 sm:flex-row sm:items-center">
        ${logo ? `<div class="vt-logo shrink-0">${logo}</div>` : ''}
        <div>
          <h1 class="text-3xl font-extrabold tracking-tight sm:text-5xl">${esc(cfg.nombre)}</h1>
          ${cfg.slogan ? `<p class="vt-soft mt-2 max-w-xl text-base">${esc(cfg.slogan)}</p>` : ''}
          <div class="vt-soft mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm font-medium">
            ${place ? `<span>${esc(place)}</span>` : ''}
            ${waLink(cfg, 'underline-offset-4 hover:underline')}
          </div>
        </div>
      </div>
      <div id="glassHeroSlot"></div>`;
    if (!featured) return;
    const h = document.createElement('glass-product-hero');
    const catName = getStoreCategoryName(featured.idCat);
    const feats = [catName, featured.imagenes.length > 1 ? `${featured.imagenes.length} fotos` : '', 'Pedido por WhatsApp'].filter(Boolean);
    Object.entries({
      theme: tpl.theme,
      'product-id': featured.id,
      badge: productBadge(featured) || 'Recomendado',
      category: catName || 'Destacado',
      title: featured.nombre,
      description: featured.descripcion || '',
      features: feats.join('|'),
      price: featured.precio,
      'old-price': discountPct(featured) ? featured.precioAnterior : '',
      cta: 'Agregar al pedido',
      image: imgUrl(featured.imagenes[0], 1000)
    }).forEach(([k, val]) => h.setAttribute(k, String(val ?? '')));
    $('glassHeroSlot').appendChild(h);
  },
  categories() { tplTextTabs('vt-chip', 'is-on'); },
  products(tpl) {
    const list = tplFilteredProducts();
    tplSetHeading(list.length);
    const grid = $('storeProductGrid');
    grid.className = 'vt-grid';
    if (!list.length) { grid.innerHTML = tplEmpty(); return; }
    grid.textContent = '';
    list.forEach((p) => {
      const qty = cartQtyOf(p.id);
      const card = document.createElement('glass-product-card');
      card.dataset.id = p.id;
      Object.entries({
        name: p.nombre,
        subtitle: getStoreCategoryName(p.idCat) || (p.descripcion || '').slice(0, 60),
        price: formatPEN(p.precio),
        'old-price': discountPct(p) ? formatPEN(p.precioAnterior) : '',
        badge: productBadge(p),
        image: p.imagenes && p.imagenes[0] ? imgUrl(p.imagenes[0], 640) : '',
        theme: tpl.theme,
        cta: qty ? `Agregar (${qty})` : 'Agregar'
      }).forEach(([k, v]) => card.setAttribute(k, String(v ?? '')));
      card.tabIndex = 0;
      card.setAttribute('aria-label', `${p.nombre}, ${formatPEN(p.precio)}. Enter para ver detalle`);
      grid.appendChild(card);
      patchShadow(card, ':host{cursor:pointer}');
      if (isFav(p.id)) {
        customElements.whenDefined('glass-product-card').then(() => {
          const btn = card.shadowRoot && card.shadowRoot.querySelector('.fav-btn');
          if (!btn) return;
          card._favorite = true;
          btn.classList.add('is-active');
          btn.setAttribute('aria-pressed', 'true');
        });
      }
    });
  }
};

// Eventos de las tarjetas de vidrio (el detalle del evento solo trae el título: usamos data-id)
document.addEventListener('add-to-cart', (e) => {
  const el = e.target;
  if (el && el.localName === 'glass-product-card' && el.dataset.id) {
    addToCartById(el.dataset.id, 1);
  }
});
document.addEventListener('favorite', (e) => {
  const el = e.target;
  if (el && el.localName === 'glass-product-card' && el.dataset.id) {
    setFav(el.dataset.id, !!(e.detail && e.detail.active), { rerender: false });
  }
});
document.addEventListener('click', (e) => {
  const card = e.target && e.target.closest && e.target.closest('glass-product-card');
  if (!card || !card.dataset.id) return;
  // Clic en la tarjeta (no en sus botones) → abre el detalle
  const fromButton = e.composedPath().some((n) => n.localName === 'button');
  if (!fromButton) openTplDetail(card.dataset.id);
});

// Teclado: Enter sobre una tarjeta de vidrio o artesanal abre el detalle
document.addEventListener('keydown', (e) => {
  const el = e.target;
  if (e.key !== 'Enter' || !el || !el.dataset || !el.dataset.id) return;
  if (el.localName === 'glass-product-card' || el.localName === 'artisan-popout-card') {
    e.preventDefault();
    openTplDetail(el.dataset.id);
  }
});

/* =============================================================================
   TÁCTIL · relieve tipo equipo físico (lenguaje visual de glass-toggle)
   ========================================================================== */
const TplTactil = {
  hero(cfg) {
    const place = locationLabel(cfg);
    const logo = logoMarkup(cfg, 'hero', { defaultForma: 'redondeado' });
    $('heroContainer').innerHTML = `
      <div class="tc-panel flex flex-col items-start gap-5 p-5 sm:flex-row sm:items-center sm:p-7">
        ${logo ? `<div class="tc-well shrink-0 p-2">${logo}</div>` : ''}
        <div class="min-w-0 flex-1">
          <h1 class="text-3xl font-extrabold tracking-tight sm:text-4xl">${esc(cfg.nombre)}</h1>
          ${cfg.slogan ? `<p class="tc-soft mt-1.5 text-sm sm:text-base">${esc(cfg.slogan)}</p>` : ''}
          ${place ? `<p class="tc-soft mt-2 text-xs font-semibold uppercase tracking-[0.18em]">${esc(place)}</p>` : ''}
        </div>
        ${waLink(cfg, 'tc-key shrink-0 px-5 py-3 text-sm font-bold', 'WhatsApp')}
      </div>`;
  },
  categories() {
    const items = tplCategoryItems();
    show('categorySection', items.length > 0);
    $('categoryChips').innerHTML = items.length ? `<div class="tc-track">${items.map((c) => `
      <button type="button" onclick="filterByCategory(${jsArg(c.id)})" aria-pressed="${selectedCatId === c.id}" class="tc-seg ${selectedCatId === c.id ? 'is-on' : ''}">${esc(c.name)}</button>`).join('')}</div>` : '';
  },
  products() {
    const list = tplFilteredProducts();
    tplSetHeading(list.length);
    const grid = $('storeProductGrid');
    grid.className = 'grid grid-cols-2 gap-4 sm:gap-6 md:grid-cols-3 lg:grid-cols-4';
    grid.innerHTML = list.length ? list.map((p, i) => {
      const qty = cartQtyOf(p.id);
      const pct = discountPct(p);
      return `
      <article class="tc-card flex flex-col p-2.5 sm:p-3">
        <div class="relative">
          <button type="button" onclick="openProductDetailModal(${jsArg(p.id)})" class="tc-well block aspect-square w-full overflow-hidden" aria-label="Ver ${esc(p.nombre)}">
            ${imgTag(p, 500, 'h-full w-full object-cover', i)}
          </button>
          ${pct ? `<span class="tc-badge absolute left-2 top-2">-${pct}%</span>` : ''}
          ${heartButton(p, 'tc-heart absolute right-2 top-2')}
        </div>
        <h3 class="line-clamp-2 cursor-pointer px-1 pt-3 text-sm font-bold leading-snug" onclick="openProductDetailModal(${jsArg(p.id)})">${esc(p.nombre)}</h3>
        <div class="flex flex-1 flex-wrap items-end justify-between gap-2 px-1 pt-2">
          <p class="whitespace-nowrap text-sm leading-tight"><span class="tc-digits block font-extrabold">${formatPEN(p.precio)}</span>${pct ? `<span class="tc-digits block text-xs line-through opacity-60">${formatPEN(p.precioAnterior)}</span>` : ''}</p>
          ${qty ? `
          <div class="tc-step" role="group" aria-label="Cantidad de ${esc(p.nombre)}">
            <button type="button" onclick="tplStep(${jsArg(p.id)}, -1)" aria-label="Quitar uno">${MINUS_SVG}</button>
            <span class="tc-digits" aria-live="polite">${qty}</span>
            <button type="button" onclick="tplStep(${jsArg(p.id)}, 1)" aria-label="Agregar uno">${PLUS_SVG}</button>
          </div>` : `<button type="button" onclick="tplStep(${jsArg(p.id)}, 1)" class="tc-knob" aria-label="Agregar ${esc(p.nombre)} al pedido">${PLUS_SVG}</button>`}
        </div>
      </article>`;
    }).join('') : tplEmpty();
  },
  /** Botón de pedido con relieve (market-tactile-icon) en la cabecera. */
  chrome(tpl) {
    const btn = $('headerCartBtn');
    let icon = $('tplCartIcon');
    if (!icon) {
      icon = document.createElement('market-tactile-icon');
      icon.id = 'tplCartIcon';
      icon.setAttribute('size', '44');
      icon.setAttribute('role', 'button');
      icon.setAttribute('aria-label', 'Ver mi pedido');
      icon.addEventListener('market-click', openCartDrawer);
      btn.after(icon);
    }
    icon.setAttribute('housing', tpl.dark ? 'dark' : 'light');
    icon.setAttribute('count', String(cartTotals().qty));
  }
};

/* =============================================================================
   ARTESANAL · componentes artisan-* de glass-ui (fotos en círculo, tonos cálidos)
   ========================================================================== */
const ARTISAN_PATCH = {
  pills: '.pill svg{display:none}.pill.is-active{background:rgb(var(--primary));color:rgb(var(--on-primary))}.pill:focus-visible{outline:2px solid rgb(var(--primary));outline-offset:2px}',
  card: '.rating-pill,.meta{display:none!important}.add-btn{background:rgb(var(--primary))!important;color:rgb(var(--on-primary))!important}.card.is-selected{outline:none}',
  bar: '.buy-btn{background:rgb(var(--primary))!important;color:rgb(var(--on-primary))!important}.badge{background:rgb(var(--accent))!important;color:rgb(var(--on-accent))!important}'
};

const TplArtesanal = {
  hero(cfg) {
    const place = locationLabel(cfg);
    const logo = logoMarkup(cfg, 'hero', { defaultForma: 'circulo' });
    $('heroContainer').innerHTML = `
      <div class="ar-hero relative overflow-hidden">
        ${cfg.bannerUrl ? `<img src="${esc(imgUrl(cfg.bannerUrl, 1600))}" alt="" class="absolute inset-0 h-full w-full object-cover" onerror="this.remove()"><div class="absolute inset-0 bg-gradient-to-t from-[#3b2a1c]/80 via-[#3b2a1c]/30 to-transparent"></div>` : ''}
        <div class="relative flex flex-col items-center px-6 pb-14 pt-8 text-center sm:pb-20 sm:pt-12 ${cfg.bannerUrl ? 'text-white' : ''}">
          ${logo ? `<div class="ar-logo mb-4">${logo}</div>` : ''}
          <h1 class="font-tpl text-4xl font-bold leading-tight sm:text-6xl">${esc(cfg.nombre)}</h1>
          ${cfg.slogan ? `<p class="mt-2 max-w-md text-sm opacity-85 sm:text-base">${esc(cfg.slogan)}</p>` : ''}
          ${place ? `<p class="mt-3 text-xs font-semibold uppercase tracking-[0.2em] opacity-75">${esc(place)}</p>` : ''}
        </div>
      </div>
      <div class="relative z-10 mx-auto -mt-7 max-w-xl px-2"><artisan-search-bar id="arSearch" placeholder="Buscar en ${esc(cfg.nombre)}"></artisan-search-bar></div>`;
    const sb = $('arSearch');
    if (searchTerm) sb.setAttribute('value', searchTerm);
    sb.addEventListener('search-change', (e) => handleSearchInput((e.detail && e.detail.query) || ''));
  },
  categories() {
    const items = tplCategoryItems();
    show('categorySection', items.length > 0);
    const box = $('categoryChips');
    box.textContent = '';
    if (!items.length) return;
    // artisan-category-pills trabaja con nombres: guardamos nombre → id
    const pills = document.createElement('artisan-category-pills');
    const label = (c) => c.name.replace(/[|:]/g, ' ');
    pills.setAttribute('items', items.map((c) => `${label(c)}:grid`).join('|'));
    const current = items.find((c) => c.id === selectedCatId) || items[0];
    pills.setAttribute('active', label(current));
    pills.addEventListener('category-change', (e) => {
      const hit = items.find((c) => label(c) === (e.detail && e.detail.category));
      if (hit) filterByCategory(hit.id);
    });
    box.appendChild(pills);
    patchShadow(pills, ARTISAN_PATCH.pills);
  },
  products() {
    const list = tplFilteredProducts();
    tplSetHeading(list.length);
    const grid = $('storeProductGrid');
    grid.className = 'ar-grid grid grid-cols-2 gap-x-3 gap-y-6 sm:gap-x-5 md:grid-cols-3 lg:grid-cols-4';
    if (!list.length) { grid.innerHTML = tplEmpty(); return; }
    grid.textContent = '';
    list.forEach((p) => {
      const wrap = document.createElement('div');
      wrap.className = 'relative';
      const card = document.createElement('artisan-popout-card');
      Object.entries({
        'item-id': p.id,
        name: p.nombre,
        price: p.precio,
        src: p.imagenes && p.imagenes[0] ? imgUrl(p.imagenes[0], 400) : '',
        fit: 'circle'
      }).forEach(([k, v]) => card.setAttribute(k, String(v ?? '')));
      if (cartQtyOf(p.id)) card.setAttribute('selected', '');
      card.dataset.id = p.id;
      card.tabIndex = 0;
      card.setAttribute('aria-label', `${p.nombre}, ${formatPEN(p.precio)}. Enter para ver detalle`);
      wrap.innerHTML = heartButton(p, 'ar-heart absolute right-1 top-1 z-10');
      wrap.prepend(card);
      grid.appendChild(wrap);
      patchShadow(card, ARTISAN_PATCH.card);
    });
  },
  chrome() {
    let dock = $('tplDock');
    if (!dock) {
      dock = document.createElement('div');
      dock.id = 'tplDock';
      dock.className = 'fixed inset-x-0 bottom-0 z-40 px-4 pb-safe pt-3';
      dock.innerHTML = '<div class="mx-auto max-w-md"><artisan-checkout-bar id="arBar"></artisan-checkout-bar></div>';
      document.body.appendChild(dock);
      const bar = $('arBar');
      bar.addEventListener('bag-click', openCartDrawer);
      bar.addEventListener('buy-now', openCartDrawer);
      patchShadow(bar, ARTISAN_PATCH.bar);
    }
    const { qty, total } = cartTotals();
    show(dock, qty > 0);
    $('arBar').setAttribute('count', String(qty));
    $('arBar').setAttribute('label', `Ver pedido · ${formatPEN(total)}`);
    return qty > 0;
  }
};

document.addEventListener('quick-add', (e) => {
  if (e.target && e.target.localName === 'artisan-popout-card' && e.detail && e.detail.id) addToCartById(e.detail.id, 1);
});
document.addEventListener('card-select', (e) => {
  if (e.target && e.target.localName === 'artisan-popout-card' && e.detail && e.detail.id && !e.detail.silent) openTplDetail(e.detail.id);
});

/* ---------- Registro y enlace con app.js ---------- */
const TPL_RENDER = {
  boutique: TplBoutique,
  editorial: TplEditorial,
  mercado: TplMercado,
  vitrina: TplVitrina,
  tactil: TplTactil,
  artesanal: TplArtesanal
};

const tplRenderer = () => TPL_RENDER[activeTpl.id] || null;

/** Detalle de producto: en Vitrina Glass usa la tarjeta de vidrio, en las demás el modal normal. */
function openTplDetail(id) {
  if (activeTpl.id === 'vitrina' && customElements.get('glass-product-detail-card')) openGlassDetail(id);
  else openProductDetailModal(id);
}

/** Cabecera y barra inferior según la plantilla. Devuelve true si la plantilla maneja su propia barra de pedido. */
function tplChrome() {
  const icon = $('tplCartIcon');
  const r = tplRenderer();
  const tactil = activeTpl.id === 'tactil' && !!storeData;
  show('headerCartBtn', !tactil && !!storeData);
  if (icon) {
    show(icon, tactil);
    if (tactil) icon.setAttribute('count', String(cartTotals().qty));
  }
  if (tactil && !icon) r.chrome(activeTpl);
  const dock = $('tplDock');
  if (activeTpl.id === 'artesanal' && storeData) return r.chrome();
  if (dock) show(dock, false);
  return false;
}
