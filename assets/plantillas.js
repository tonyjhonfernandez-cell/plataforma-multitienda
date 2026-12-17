/* =============================================================================
   CATALOKO · Plantillas de tienda
   Cada tienda elige una plantilla (y su versión) en "Diseño".
   Se guarda en Config_Tiendas.Redes_JSON → redes.plantilla / redes.variante / redes.logo
   El Clásico es el diseño original y vive en app.js; aquí están las demás.
   Las plantillas usan el lenguaje visual de glass-ui (assets/vendor/glass-ui.js),
   que se carga solo cuando la plantilla lo necesita.
   ========================================================================== */

const NEON_COLORS = { naranja: '#ff6a00', verde: '#10e58b', rojo: '#ff3b30', cian: '#22d3ee' };

const PLANTILLAS = [
  { id: 'principal', name: 'Principal', desc: 'Portada con varias fotos y categorías al lado' },
  { id: 'atelier', name: 'Textil', desc: 'Moda editorial: portada a pantalla completa y fotos que se revelan', font: 'EB Garamond' },
  { id: 'arco', name: 'Arco', desc: 'Portada con tu nombre en grande y una figura en un arco', font: 'Cormorant' },
  { id: 'grano', name: 'Grano', desc: 'Para café y productos en empaque: cápsula verde, arco con zigzag y granos', font: 'Roboto Slab' },
  { id: 'orbita', name: 'Órbita', desc: 'Tu nombre en grande y un carrusel de cristal que gira con tus destacados', font: 'Fraunces' },
  { id: 'foco', name: 'Foco', desc: 'Para pocos productos: el que eliges se pone verde y más grande', font: 'Plus Jakarta Sans' },
  { id: 'desfile', name: 'Desfile', desc: 'Premium: un producto por pantalla con un color vivo; la rueda del mouse pasa al siguiente', font: 'Montserrat', premium: true },
  { id: 'relato', name: 'Relato', desc: 'Premium: tu tienda contada como una historia; cada producto con video corto y varias fotos', font: 'Cormorant', premium: true },
  { id: 'giro', name: 'Giro', desc: 'Premium: foto grande que gira al cambiar de producto, con miniaturas al centro', font: 'Playfair Display', premium: true },
  { id: 'clasico', name: 'Clásico', desc: 'Cuadrícula limpia y clara' },
  { id: 'neon', name: 'Neón', desc: 'Oscura, botones con relieve y luz neón', glass: true,
    variantes: [
      { id: 'naranja', name: 'Naranja' },
      { id: 'verde', name: 'Verde' },
      { id: 'rojo', name: 'Rojo' },
      { id: 'cian', name: 'Cian' },
      { id: 'tienda', name: 'Mi color' }
    ] },
  { id: 'vitrina', name: 'Vitrina Glass', desc: 'Cristal esmerilado sobre tu portada', glass: true,
    variantes: [
      { id: 'claro', name: 'Claro', theme: 'light' },
      { id: 'calido', name: 'Cálido', theme: 'warm' },
      { id: 'oscuro', name: 'Oscuro', theme: 'dark' }
    ] },
  { id: 'artesanal', name: 'Artesanal', desc: 'Crema y café, fotos en círculo', glass: true, font: 'Fraunces:opsz,wght@9..144,600;9..144,700' },
  { id: 'boutique', name: 'Boutique', desc: 'Elegante, portada a pantalla completa', font: 'Bodoni+Moda:ital,opsz,wght@0,6..96,500;0,6..96,600;1,6..96,400&family=Jost:wght@400;500;600' },
  { id: 'mercado', name: 'Mercado', desc: 'Colorida, lista rápida para pedir', glass: true, font: 'Nunito:wght@600;700;800;900' },
  { id: 'editorial', name: 'Editorial', desc: 'Letras grandes, estilo revista', font: 'Space+Grotesk:wght@400;500;700&family=Space+Mono:wght@400;700' }
];

// Nombres anteriores → plantillas actuales
const LEGACY_VISTAS = { 'vidrio-claro': ['vitrina', 'claro'], 'vidrio-calido': ['vitrina', 'calido'], 'vidrio-oscuro': ['vitrina', 'oscuro'] };
const LEGACY_TPL = { tactil: 'neon' };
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
const VITRINA_BG = { light: '#eef1f6', warm: '#efe3d3', dark: '#0b0e15' };

/* ---------- Lectura de la configuración ---------- */

/** Vista previa desde el panel: ?plantilla=neon&variante=verde (no se guarda). */
function plantillaOverride() {
  const q = new URLSearchParams(window.location.search);
  const id = LEGACY_TPL[q.get('plantilla')] || q.get('plantilla');
  return id && PLANTILLAS.some((t) => t.id === id) ? { id, variante: q.get('variante') || '' } : null;
}

function resolvePlantilla(id, variante) {
  const def = PLANTILLAS.find((t) => t.id === (LEGACY_TPL[id] || id)) || PLANTILLAS[0];
  const vars = def.variantes || null;
  let v = vars ? vars.find((x) => x.id === variante) : null;
  if (vars && !v) v = def.id === 'neon' && variante === 'oscuro' ? vars[0] : vars[0];
  return { def, id: def.id, variante: v ? v.id : '', theme: v ? (v.theme || '') : '', dark: def.id === 'neon' || (!!v && v.theme === 'dark') };
}

/** Plantilla guardada por la tienda (con compatibilidad para nombres anteriores). */
function savedPlantilla(cfg) {
  const r = (cfg && cfg.redes) || {};
  if (r.plantilla) {
    const id = LEGACY_TPL[r.plantilla] || r.plantilla;
    return { id, variante: r.plantilla === 'tactil' ? 'naranja' : (r.variante || '') };
  }
  if (LEGACY_VISTAS[r.vista]) return { id: LEGACY_VISTAS[r.vista][0], variante: LEGACY_VISTAS[r.vista][1] };
  return { id: 'principal', variante: '' };
}

function storePlantilla(cfg, { preview = true } = {}) {
  const o = (preview && plantillaOverride()) || savedPlantilla(cfg);
  const tpl = resolvePlantilla(o.id, o.variante);
  // Las plantillas premium solo se ven si el administrador de Cataloko las habilitó para la tienda
  return tpl.def.premium && !(cfg && cfg.premium) ? resolvePlantilla('principal') : tpl;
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

// Las tipografías de las plantillas están en /assets/fonts/fonts.css (servidas por nuestro servidor).
// El navegador descarga cada una solo cuando la plantilla la usa.
function loadTplFont() {}

/** Estilos extra dentro de un componente con Shadow DOM (por ejemplo, ocultar datos de ejemplo del componente). */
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

/* ---------- Colores ---------- */
function mixHex(hex, target, amount) {
  const a = hexToRgb(hex) || [0, 0, 0];
  const b = hexToRgb(target) || [255, 255, 255];
  return a.map((c, i) => Math.round(c + (b[i] - c) * amount));
}
const rgbCss = (rgb) => rgb.join(' ');
const rgbHex = (rgb) => '#' + rgb.map((c) => c.toString(16).padStart(2, '0')).join('');

/** Color neón: los de glass-ui o el color de la tienda aclarado para que brille sobre fondo oscuro. */
function neonColor(tpl, cfg) {
  if (NEON_COLORS[tpl.variante]) return NEON_COLORS[tpl.variante];
  const base = (cfg && cfg.colorPrimario) || '#ff6a00';
  const lum = luminance(hexToRgb(base) || [0, 0, 0]);
  return lum < 0.35 ? rgbHex(mixHex(base, '#ffffff', 0.38)) : base;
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

  const bd = $('pageBackdrop');
  bd.querySelectorAll('.tpl-words').forEach((n) => n.remove());
  let bg = '';
  if (tpl.id === 'neon') {
    const n = neonColor(tpl, cfg);
    document.body.style.setProperty('--neon', rgbCss(hexToRgb(n)));
    document.body.style.setProperty('--neon-hex', n);
    bg = '#0d0d11';
    bd.style.cssText = 'background:radial-gradient(70rem 40rem at 50% -10%, #1f1f27 0%, #0d0d11 60%);';
  } else if (tpl.id === 'vitrina') {
    bg = VITRINA_BG[tpl.theme] || VITRINA_BG.light;
    bd.style.cssText = vitrinaBackdropCss(tpl.theme, cfg);
  } else if (tpl.id === 'atelier') {
    bg = '#e5e1d8';
    bd.style.cssText = 'background:#e5e1d8';
    atAccent(cfg);
  } else if (tpl.id === 'arco') {
    bg = '#f8f5ef';
    bd.style.cssText = 'background:#f8f5ef';
    acColor(cfg);
  } else if (tpl.id === 'grano') {
    bg = '#EFEDE8';
    bd.style.cssText = "background:#EFEDE8 url('/assets/img/grano-papel.webp') repeat";
  } else if (tpl.id === 'foco') {
    bg = '#D5EAE1';
    bd.style.cssText = 'background:#D5EAE1';
  } else if (tpl.id === 'desfile') {
    bg = '#ffffff';
    bd.style.cssText = 'background:#ffffff';
  } else if (tpl.id === 'relato') {
    bg = '#F4ECE0';
    bd.style.cssText = 'background:#F4ECE0';
  } else if (tpl.id === 'giro') {
    bg = '#E4DFD8';
    bd.style.cssText = 'background:#E4DFD8';
    bd.insertAdjacentHTML('beforeend', giWords(cfg));
  } else if (tpl.id === 'orbita') {
    bg = '#F7F3EB';
    bd.style.cssText = 'background:#F7F3EB';
    orColor(cfg);
  } else if (tpl.id === 'artesanal') {
    bg = '#faf8f5';
    bd.style.cssText = 'background:#faf8f5';
  } else if (tpl.id === 'editorial') {
    bg = '#f4f1ea';
    bd.style.cssText = 'background:#f4f1ea';
  } else if (tpl.id === 'boutique') {
    bg = '#fbf9f6';
    bd.style.cssText = 'background:#fbf9f6';
  }
  if (bg) {
    document.body.style.backgroundColor = bg;
    document.body.classList.remove('bg-art');
  }
  applyTplColors(tpl.id, cfg);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', tpl.dark ? (bg || '#0d0d11') : '#ffffff');
  return tpl;
}

function clearPlantilla() {
  activeTpl = resolvePlantilla('clasico');
  const b = document.body.classList;
  [...b].forEach((c) => { if (/^(tpl-|logo-)/.test(c)) b.remove(c); });
  document.body.style.backgroundColor = '';
  document.body.style.removeProperty('--neon');
  document.body.style.removeProperty('--neon-hex');
  ['tplDock', 'tplTopbar', 'arDetail', 'prSide', 'prSort', 'atClose', 'acBrand', 'acNav', 'orNav', 'grNav', 'fcNav'].forEach((id) => { const el = $(id); if (el) el.remove(); });
  atStop();
  acStop();
  orStop();
  grStop();
  fcStop();
  giStop();
  dsStop();
  rlStop();
  document.documentElement.classList.remove('ds-noscroll');
  document.body.style.removeProperty('--or-gold');
  clearTplColors();
  if (prTimer) { clearInterval(prTimer); prTimer = null; }
}

/** Fondo de Vitrina Glass: la portada de la tienda muy desenfocada + manchas con sus colores. */
function vitrinaBackdropCss(theme, cfg) {
  const P = 'rgb(var(--primary)';
  const A = 'rgb(var(--accent)';
  const base = VITRINA_BG[theme] || VITRINA_BG.light;
  const k = theme === 'dark' ? [0.5, 0.36, 0.28] : [0.34, 0.28, 0.2];
  const orbs = `radial-gradient(42rem 34rem at 6% 0%, ${P} / ${k[0]}), transparent 70%),` +
    `radial-gradient(38rem 30rem at 100% 16%, ${A} / ${k[1]}), transparent 70%),` +
    `radial-gradient(46rem 36rem at 40% 100%, ${P} / ${k[2]}), transparent 70%)`;
  return `background-color:${base};background-image:${orbs};`;
}

/* ---------- Logo ---------- */

/** Logo de la tienda según tamaño y forma elegidos. place: header | hero | footer */
function logoMarkup(cfg, place = 'header', { defaultForma = 'libre', px: fixedPx } = {}) {
  if (!cfg || !cfg.logoUrl) return '';
  const l = storeLogo(cfg);
  const shape = l.forma || defaultForma;
  const px = fixedPx || (place === 'hero'
    ? { normal: 96, grande: 128, xl: 160 }[l.tamano]
    : place === 'footer' ? 44 : { normal: 40, grande: 52, xl: 64 }[l.tamano]);
  const src = esc(imgUrl(cfg.logoUrl, Math.min(512, px * 3)));
  if (shape === 'libre') {
    return `<img src="${src}" alt="${esc(cfg.nombre)}" class="tpl-logo w-auto object-contain" style="height:${px}px;max-width:${px * 3.2}px" onerror="fallbackImg(this)">`;
  }
  const round = shape === 'circulo' ? 'rounded-full' : 'rounded-[22%]';
  return `<span class="tpl-logo inline-flex shrink-0 items-center justify-center overflow-hidden ${round} bg-white" style="width:${px}px;height:${px}px">
      <img src="${src}" alt="${esc(cfg.nombre)}" class="h-full w-full object-cover" onerror="fallbackImg(this)">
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
const ARROW_SVG = '<svg viewBox="0 0 24 24" class="h-4 w-4" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

function heartButton(p, cls = '') {
  const on = isFav(p.id);
  return `<button type="button" onclick="event.stopPropagation(); toggleFav(${jsArg(p.id)})" aria-pressed="${on}"
    aria-label="${on ? 'Quitar de favoritos' : 'Guardar en favoritos'}: ${esc(p.nombre)}" class="fav-heart ${on ? 'is-on' : ''} ${cls}">${HEART_SVG}</button>`;
}

/* ---------- Datos comunes ---------- */
const cartQtyOf = (id) => (cartItems.find((i) => i.prodId === id) || {}).qty || 0;

/** Suma o resta del pedido (para los botones − / +). */
function tplStep(id, delta) {
  const item = cartItems.find((i) => i.prodId === id);
  if (item) item.qty += delta;
  else if (delta > 0) cartItems.push({ prodId: id, qty: delta });
  cartItems = cartItems.filter((i) => i.qty > 0);
  saveCart();
  updateCartBadge(delta > 0);
  renderStoreProducts();
  if (delta > 0 && cartQtyOf(id) === 1) showToast('Agregado a tu pedido', 'success');
}

/** Nombre de categoría legible: "CUCHAREABLES ARTESANALES" → "Cuchareables artesanales". */
function niceName(s) {
  const t = String(s || '').trim();
  if (t.length > 3 && t === t.toUpperCase() && /[A-ZÁÉÍÓÚÑ]/.test(t)) return t.charAt(0) + t.slice(1).toLowerCase();
  return t;
}
const catName = (p) => niceName(getStoreCategoryName(p.idCat));
const prodName = (p) => niceName(p.nombre);

function tplCategoryItems() {
  const products = (storeData && storeData.productos) || [];
  const cats = ((storeData && storeData.categorias) || []).filter((c) => products.some((p) => p.idCat === c.id));
  const favCount = loadFavs().filter((id) => products.some((p) => p.id === id)).length;
  const items = cats.length > 1 ? [{ id: 'all', name: 'Todos', count: products.length }, ...cats.map((c) => ({ id: c.id, name: niceName(c.nombre), count: products.filter((p) => p.idCat === c.id).length }))] : [];
  if (favCount) {
    if (!items.length) items.push({ id: 'all', name: 'Todos', count: products.length });
    items.push({ id: FAV_CAT, name: 'Favoritos', count: favCount });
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

/** Productos para portadas: marcados como destacados o con descuento; si no hay, los primeros con foto. */
function featuredProducts(max = 6) {
  const list = ((storeData && storeData.productos) || []).filter((p) => p.imagenes && p.imagenes[0]);
  const pick = list.filter((p) => p.destacado || discountPct(p));
  return (pick.length ? pick : list).slice(0, max);
}

/** Solo los que la tienda marcó como destacados o en oferta (para carruseles con ese título). */
function flaggedProducts(max = 10) {
  const list = ((storeData && storeData.productos) || []).filter((p) => p.imagenes && p.imagenes[0] && (p.destacado || discountPct(p)));
  return {
    list: list.slice(0, max),
    title: list.length && list.every((p) => discountPct(p)) ? 'Ofertas' : 'Destacados'
  };
}

function tplSetHeading(count) {
  const name = selectedCatId === FAV_CAT ? 'Tus favoritos' : selectedCatId === 'all' ? 'Catálogo' : niceName(getStoreCategoryName(selectedCatId)) || 'Catálogo';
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
const imgTag = (p, w, cls, idx = 9, n = 0) => (p.imagenes && p.imagenes[n]
  ? `<img src="${esc(imgUrl(p.imagenes[n], w))}" alt="${n ? '' : esc(prodName(p))}" ${idx < 4 ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async" onerror="fallbackImg(this)" class="${cls}">`
  : `<span class="tpl-nophoto flex h-full w-full items-center justify-center text-xs font-medium">Sin foto</span>`);
const oldPrice = (p, cls = '') => (discountPct(p) ? `<s class="tpl-old whitespace-nowrap ${cls}">${formatPEN(p.precioAnterior)}</s>` : '');

function waLink(cfg, cls, label = 'Escribir por WhatsApp') {
  const phone = normalizeWhatsapp(cfg.whatsapp);
  return phone ? `<a href="https://wa.me/${phone}" target="_blank" rel="noopener" class="${cls}">${label}</a>` : '';
}

function tplTextTabs(itemCls, onCls, withCount = false) {
  const items = tplCategoryItems();
  show('categorySection', items.length > 0);
  $('categoryChips').innerHTML = items.map((c) => `
    <button type="button" onclick="filterByCategory(${jsArg(c.id)})" aria-pressed="${selectedCatId === c.id}" class="${itemCls} ${selectedCatId === c.id ? onCls : ''}">${esc(c.name)}${withCount ? ` <span class="tpl-count">${c.count}</span>` : ''}</button>`).join('');
}

/** Cinta de texto en movimiento (Boutique y Editorial). */
function tickerMarkup(parts, cls) {
  const unit = parts.filter(Boolean).map((t) => `<span>${esc(t)}</span>`).join('<span aria-hidden="true" class="tk-sep">✦</span>');
  return `<div class="tk ${cls}" aria-hidden="true"><div class="tk-track">${unit}<span aria-hidden="true" class="tk-sep">✦</span>${unit}<span aria-hidden="true" class="tk-sep">✦</span></div></div>`;
}

/* =============================================================================
   NEÓN · hardware oscuro de glass-ui: perillas estriadas, rejilla de puntos y luz neón
   (glass-toggle, glass-hold-btn, glass-progress-btn y market-pill-nav dark-wave)
   ========================================================================== */
const TplNeon = {
  hero(cfg) {
    const cv = tplCover(cfg, 'Ver catálogo');
    const place = locationLabel(cfg);
    const logo = logoMarkup(cfg, 'hero', { defaultForma: 'circulo' });
    const phone = normalizeWhatsapp(cfg.whatsapp);
    const total = (storeData.productos || []).length;
    const cats = (storeData.categorias || []).filter((c) => (storeData.productos || []).some((p) => p.idCat === c.id)).length;
    $('heroContainer').innerHTML = `
      <section class="nx-hero">
        <div class="nx-hero-copy">
          <div class="flex flex-wrap items-center gap-2"><p class="nx-status"><span class="nx-led" aria-hidden="true"></span>Catálogo en línea</p>${openStatusPill(cfg, 'on-dark')}</div>
          <div class="mt-5 flex items-center gap-4">
            ${logo ? `<div class="nx-ring shrink-0">${logo}</div>` : ''}
            <h1 class="nx-title">${esc(cv.titulo)}</h1>
          </div>
          ${cv.texto ? `<p class="nx-slogan">${esc(cv.texto)}</p>` : ''}
          <dl class="nx-stats">
            <div><dt>Productos</dt><dd>${total}</dd></div>
            ${cats > 1 ? `<div><dt>Categorías</dt><dd>${cats}</dd></div>` : ''}
            ${place ? `<div class="min-w-0"><dt>Ubicación</dt><dd class="truncate">${esc(place)}</dd></div>` : ''}
          </dl>
          <div class="mt-6 flex flex-wrap items-center gap-3">
            ${phone ? `<a href="https://wa.me/${phone}" target="_blank" rel="noopener" class="nx-hold nx-hold-lg">
              <span class="nx-hold-txt"><b>WhatsApp</b><small>Escríbenos</small></span>
              <span class="nx-dots" aria-hidden="true"></span><span class="nx-knob" aria-hidden="true">${ARROW_SVG}</span></a>` : ''}
            <a href="#catalogGridSection" class="nx-ghost">${esc(cv.boton)}</a>
          </div>
        </div>
        ${cfg.bannerUrl ? `<div class="nx-screen"><img src="${esc(imgUrl(cfg.bannerUrl, 1400))}" alt="" class="h-full w-full object-cover" onerror="this.parentNode.remove()"></div>` : ''}
      </section>
      ${this.featured()}`;
  },
  featured() {
    const { list, title } = flaggedProducts(8);
    if (list.length < 2) return '';
    return `
      <section class="mt-8">
        <div class="nx-section-head"><h2>${title}</h2><span>${list.length}</span></div>
        <div class="nx-rail no-scrollbar">${list.map((p) => `
          <button type="button" onclick="openProductDetailModal(${jsArg(p.id)})" class="nx-mini" aria-label="Ver ${esc(prodName(p))}">
            <span class="nx-mini-img">${imgTag(p, 300, 'h-full w-full object-cover')}</span>
            <span class="min-w-0 text-left"><span class="block truncate text-sm font-semibold text-white">${esc(prodName(p))}</span><span class="nx-digits text-sm">${formatPEN(p.precio)}</span></span>
          </button>`).join('')}
        </div>
      </section>`;
  },
  categories() {
    const items = tplCategoryItems();
    show('categorySection', items.length > 0);
    $('categoryChips').innerHTML = items.length ? `<div class="nx-track" role="group" aria-label="Categorías">${items.map((c) => `
      <button type="button" onclick="filterByCategory(${jsArg(c.id)})" aria-pressed="${selectedCatId === c.id}" class="nx-seg ${selectedCatId === c.id ? 'is-on' : ''}">${esc(c.name)}<span class="nx-seg-n">${c.count}</span></button>`).join('')}</div>` : '';
  },
  products() {
    const list = tplFilteredProducts();
    tplSetHeading(list.length);
    const grid = $('storeProductGrid');
    grid.className = 'grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4';
    grid.innerHTML = list.length ? list.map((p, i) => {
      const qty = cartQtyOf(p.id);
      const pct = discountPct(p);
      return `
      <article class="nx-card ${qty ? 'is-on' : ''}">
        <div class="nx-media" onclick="openProductDetailModal(${jsArg(p.id)})">
          ${imgTag(p, 500, 'h-full w-full object-cover transition duration-700 hover:scale-[1.04]', i)}
          ${pct ? `<span class="nx-badge">-${pct}%</span>` : p.destacado ? '<span class="nx-badge">Top</span>' : ''}
          ${heartButton(p, 'nx-heart')}
        </div>
        <div class="flex flex-1 flex-col px-1 pt-3">
          ${catName(p) ? `<p class="nx-micro truncate">${esc(catName(p))}</p>` : ''}
          <h3 class="mt-1 line-clamp-2 cursor-pointer text-sm font-semibold leading-snug text-white sm:text-[15px]" onclick="openProductDetailModal(${jsArg(p.id)})">${esc(prodName(p))}</h3>
          <p class="mt-auto pt-2"><span class="nx-digits text-lg">${formatPEN(p.precio)}</span> ${oldPrice(p, 'ml-1 text-xs text-white/40')}</p>
          ${qty ? `
          <div class="nx-track nx-step mt-3" role="group" aria-label="Cantidad de ${esc(prodName(p))}">
            <button type="button" onclick="tplStep(${jsArg(p.id)}, -1)" aria-label="Quitar uno">${MINUS_SVG}</button>
            <span class="nx-lcd" aria-live="polite">${qty}</span>
            <button type="button" onclick="tplStep(${jsArg(p.id)}, 1)" aria-label="Agregar uno">${PLUS_SVG}</button>
          </div>` : `
          <button type="button" onclick="tplStep(${jsArg(p.id)}, 1)" class="nx-hold mt-3 w-full" aria-label="Agregar ${esc(prodName(p))} al pedido">
            <span class="nx-hold-txt"><b>Agregar</b><small>Al pedido</small></span>
            <span class="nx-dots" aria-hidden="true"></span><span class="nx-knob" aria-hidden="true">${PLUS_SVG}</span>
          </button>`}
        </div>
      </article>`;
    }).join('') : tplEmpty();
  },
  dock: { variant: 'dark-wave' }
};

/* =============================================================================
   VITRINA GLASS · glass-product-hero + glass-product-card + market-pill-nav
   ========================================================================== */
const TplVitrina = {
  hero(cfg, tpl) {
    const cv = tplCover(cfg);
    const place = locationLabel(cfg);
    const logo = logoMarkup(cfg, 'hero', { defaultForma: 'circulo' });
    const featured = featuredProducts(1)[0];
    $('heroContainer').innerHTML = `
      ${cfg.bannerUrl ? `<div class="vt-cover" aria-hidden="true" style="background-image:url('${cssUrl(imgUrl(cfg.bannerUrl, 1200))}')"></div>` : ''}
      <section class="vt-panel">
        <div class="flex flex-col gap-5 sm:flex-row sm:items-center">
          ${logo ? `<div class="vt-logo shrink-0">${logo}</div>` : ''}
          <div class="min-w-0">
            <p class="vt-kicker">Catálogo online</p>
            <h1 class="vt-title">${esc(cv.titulo)}</h1>
            ${cv.texto ? `<p class="vt-soft mt-2 max-w-xl text-base">${esc(cv.texto)}</p>` : ''}
          </div>
        </div>
        <div class="mt-5 flex flex-wrap items-center gap-2">
          ${openStatusPill(cfg, 'vt-chip')}
          ${place ? `<span class="vt-chip vt-chip-static">${esc(place)}</span>` : ''}
          <span class="vt-chip vt-chip-static">${(storeData.productos || []).length} productos</span>
          ${waLink(cfg, 'vt-cta', 'Escribir por WhatsApp')}
        </div>
      </section>
      ${featured ? '<div id="glassHeroSlot" class="mt-6"></div>' : ''}`;
    if (!featured) return;
    const h = document.createElement('glass-product-hero');
    const cat = catName(featured);
    const feats = [cat, featured.imagenes.length > 1 ? `${featured.imagenes.length} fotos` : '', 'Pedido por WhatsApp'].filter(Boolean);
    Object.entries({
      theme: tpl.theme,
      'product-id': featured.id,
      badge: productBadge(featured) || 'Recomendado',
      category: cat || 'Destacado',
      title: prodName(featured),
      description: featured.descripcion || '',
      features: feats.join('|'),
      price: featured.precio,
      'old-price': discountPct(featured) ? featured.precioAnterior : '',
      cta: 'Agregar al pedido',
      image: imgUrl(featured.imagenes[0], 1000)
    }).forEach(([k, val]) => h.setAttribute(k, String(val ?? '')));
    $('glassHeroSlot').appendChild(h);
  },
  categories() {
    const items = tplCategoryItems();
    show('categorySection', items.length > 0);
    $('categoryChips').innerHTML = items.length ? `<div class="vt-seg-wrap" role="group" aria-label="Categorías">${items.map((c) => `
      <button type="button" onclick="filterByCategory(${jsArg(c.id)})" aria-pressed="${selectedCatId === c.id}" class="vt-seg ${selectedCatId === c.id ? 'is-on' : ''}">${esc(c.name)}</button>`).join('')}</div>` : '';
  },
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
        name: prodName(p),
        subtitle: catName(p) || (p.descripcion || '').slice(0, 60),
        price: formatPEN(p.precio),
        'old-price': discountPct(p) ? formatPEN(p.precioAnterior) : '',
        badge: productBadge(p),
        image: p.imagenes && p.imagenes[0] ? imgUrl(p.imagenes[0], 640) : '',
        theme: tpl.theme,
        cta: qty ? `Agregar · ${qty}` : 'Agregar'
      }).forEach(([k, v]) => card.setAttribute(k, String(v ?? '')));
      card.tabIndex = 0;
      card.setAttribute('aria-label', `${prodName(p)}, ${formatPEN(p.precio)}. Enter para ver detalle`);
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
  },
  dock: { variant: 'light' }
};

// Eventos de las tarjetas de vidrio (el detalle del evento solo trae el título: usamos data-id)
document.addEventListener('add-to-cart', (e) => {
  const el = e.target;
  if (el && el.localName === 'glass-product-card' && el.dataset.id) addToCartById(el.dataset.id, 1);
});
document.addEventListener('favorite', (e) => {
  const el = e.target;
  if (el && el.localName === 'glass-product-card' && el.dataset.id) setFav(el.dataset.id, !!(e.detail && e.detail.active), { rerender: false });
});
document.addEventListener('click', (e) => {
  const card = e.target && e.target.closest && e.target.closest('glass-product-card');
  if (!card || !card.dataset.id) return;
  const fromButton = e.composedPath().some((n) => n.localName === 'button');
  if (!fromButton) openTplDetail(card.dataset.id);
});

/* =============================================================================
   ARTESANAL · División Artisan de glass-ui (crema, espresso y caramelo)
   ========================================================================== */
const ARTISAN_PATCH = {
  pills: '.pill:focus-visible{outline:2px solid #C8996B;outline-offset:2px}',
  card: '.rating-pill,.meta,.upload-hint,.placeholder svg,.placeholder span{display:none!important}.title{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;white-space:normal!important;overflow:hidden}',
  stepper: '.sizes-row,.label:has(+ .sizes-row),.meta-line{display:none!important}.bottom-row{justify-content:flex-end!important}',
  hero: '.back-btn{cursor:pointer}.upload-overlay,.placeholder svg,.placeholder span{display:none!important}'
};

/** Ícono de glass-ui para cada categoría (según palabras del nombre). */
function artisanIcon(name) {
  const n = String(name || '').toLowerCase();
  if (/todo/.test(n)) return 'grid';
  if (/vino|licor|bebida|jugo|cerveza|trago|copa|uvachado|pisco/.test(n)) return 'glass';
  if (/caf|t[eé]\b|infusi|taza|chocolate caliente/.test(n)) return 'cup';
  if (/natural|verde|planta|org[aá]nic|hierba|ensalada/.test(n)) return 'leaf';
  if (/perfume|crema|aceite|miel|salsa|esencia/.test(n)) return 'drop';
  return 'cup';
}

const TplArtesanal = {
  hero(cfg) {
    const cv = tplCover(cfg);
    const place = locationLabel(cfg);
    const logo = logoMarkup(cfg, 'hero', { defaultForma: 'circulo', px: 112 });
    $('heroContainer').innerHTML = `
      <section class="ar-hero">
        ${cfg.bannerUrl ? `<img src="${esc(imgUrl(cfg.bannerUrl, 1600))}" alt="" class="ar-hero-img" onerror="this.remove()">` : ''}
        <div class="ar-hero-shade"></div>
        <div class="relative px-6 pb-20 pt-8 text-center text-white sm:pb-24 sm:pt-12">
          <p class="text-xs font-semibold uppercase tracking-[0.22em] text-white/70">Bienvenido a</p>
          <h1 class="font-tpl mt-2 text-4xl font-bold leading-[1.05] sm:text-6xl">${esc(cv.titulo)}</h1>
          ${cv.texto ? `<p class="mx-auto mt-3 max-w-md text-sm text-white/80 sm:text-base">${esc(cv.texto)}</p>` : ''}
          ${place ? `<p class="mt-3 text-xs font-medium text-white/60">${esc(place)}</p>` : ''}
          ${openStatusPill(cfg, 'mt-3 on-dark')}
        </div>
      </section>
      ${logo ? `<div class="ar-logo">${logo}</div>` : '<div class="h-6"></div>'}
      <div class="relative z-10 mx-auto mt-4 max-w-xl"><artisan-search-bar id="arSearch" placeholder="Buscar en ${esc(cfg.nombre)}"></artisan-search-bar></div>`;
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
    const pills = document.createElement('artisan-category-pills');
    const label = (c) => c.name.replace(/[|:]/g, ' ');
    pills.setAttribute('items', items.map((c) => `${label(c)}:${c.id === FAV_CAT ? 'leaf' : artisanIcon(c.id === 'all' ? 'todos' : c.name)}`).join('|'));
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
    grid.className = 'ar-grid grid grid-cols-2 gap-x-3 gap-y-10 sm:gap-x-5 md:grid-cols-3 lg:grid-cols-4';
    if (!list.length) { grid.innerHTML = tplEmpty(); return; }
    grid.textContent = '';
    list.forEach((p) => {
      const wrap = document.createElement('div');
      wrap.className = 'relative';
      const card = document.createElement('artisan-popout-card');
      Object.entries({
        'item-id': p.id,
        name: prodName(p),
        price: p.precio,
        src: p.imagenes && p.imagenes[0] ? imgUrl(p.imagenes[0], 420) : '',
        fit: 'circle'
      }).forEach(([k, v]) => card.setAttribute(k, String(v ?? '')));
      if (cartQtyOf(p.id)) card.setAttribute('selected', '');
      card.dataset.id = p.id;
      card.tabIndex = 0;
      card.setAttribute('aria-label', `${prodName(p)}, ${formatPEN(p.precio)}. Enter para ver detalle`);
      wrap.appendChild(card);
      const q = cartQtyOf(p.id);
      wrap.insertAdjacentHTML('beforeend', `${heartButton(p, 'ar-heart')}${q ? `<span class="ar-qty" aria-label="${q} en tu pedido">${q}</span>` : ''}`);
      grid.appendChild(wrap);
      patchShadow(card, ARTISAN_PATCH.card);
    });
  },
  /** Detalle a pantalla completa con artisan-curved-hero + artisan-variant-stepper + artisan-checkout-bar. */
  detail(id) {
    const p = ((storeData && storeData.productos) || []).find((x) => x.id === id);
    if (!p) return;
    let box = $('arDetail');
    if (box) box.remove();
    box = document.createElement('div');
    box.id = 'arDetail';
    box.className = 'ar-detail';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.setAttribute('aria-label', prodName(p));
    box.innerHTML = `
      <div class="ar-sheet">
        <artisan-curved-hero id="arHero" fit="circle" alt="${esc(prodName(p))}" ${isFav(p.id) ? 'favorite' : ''}></artisan-curved-hero>
        <div class="px-5 pb-5 sm:px-7">
          <div class="flex items-start justify-between gap-4">
            <div class="min-w-0">
              ${catName(p) ? `<p class="text-xs font-semibold uppercase tracking-[0.16em] text-[#8B8178]">${esc(catName(p))}</p>` : ''}
              <h2 class="font-tpl mt-1 text-2xl font-bold leading-tight text-[#1C1612]">${esc(prodName(p))}</h2>
            </div>
            <p class="shrink-0 text-right"><span class="font-tpl block text-2xl font-bold text-[#1C1612]">${formatPEN(p.precio)}</span>${oldPrice(p, 'text-xs text-[#8B8178]')}</p>
          </div>
          <button type="button" onclick="shareProduct(${jsArg(p.id)})" class="mt-3 inline-flex items-center gap-1.5 rounded-full border border-[#E6E0D8] bg-white px-3 py-1.5 text-xs font-semibold text-[#5c4a3c] hover:bg-[#F3F1EE]">Compartir este producto</button>
          ${(p.imagenes || []).length > 1 ? `<div class="no-scrollbar mt-4 flex gap-2 overflow-x-auto">${p.imagenes.map((u, i) => `<button type="button" class="ar-thumb ${i ? '' : 'is-on'}" data-src="${esc(imgUrl(u, 700))}" aria-label="Foto ${i + 1}"><img src="${esc(imgUrl(u, 160))}" alt="" class="h-full w-full object-cover"></button>`).join('')}</div>` : ''}
          <artisan-variant-stepper id="arStepper" class="mt-5 block" qty="1"></artisan-variant-stepper>
          <artisan-checkout-bar id="arDetailBar" class="mt-5 block"></artisan-checkout-bar>
        </div>
      </div>`;
    document.body.appendChild(box);
    lockScroll(true);
    const hero = $('arHero');
    hero.setAttribute('src', p.imagenes && p.imagenes[0] ? imgUrl(p.imagenes[0], 700) : '');
    patchShadow(hero, ARTISAN_PATCH.hero);
    const stepper = $('arStepper');
    stepper.setAttribute('about', p.descripcion || 'Pídelo por WhatsApp y coordina la entrega con la tienda.');
    patchShadow(stepper, ARTISAN_PATCH.stepper);
    let qty = 1;
    const bar = $('arDetailBar');
    const sync = () => {
      bar.setAttribute('count', String(cartTotals().qty));
      bar.setAttribute('label', `Agregar · ${formatPEN(Number(p.precio) * qty)}`);
    };
    sync();
    stepper.addEventListener('qty-change', (e) => { qty = Math.max(1, Number(e.detail && e.detail.qty) || 1); sync(); });
    bar.addEventListener('buy-now', () => { addToCartById(p.id, qty); TplArtesanal.closeDetail(); });
    bar.addEventListener('bag-click', () => { TplArtesanal.closeDetail(); openCartDrawer(); });
    hero.addEventListener('back-click', () => TplArtesanal.closeDetail());
    hero.addEventListener('favorite-toggle', (e) => setFav(p.id, !!(e.detail && e.detail.active)));
    box.querySelectorAll('.ar-thumb').forEach((t) => t.addEventListener('click', () => {
      hero.setAttribute('src', t.dataset.src);
      box.querySelectorAll('.ar-thumb').forEach((x) => x.classList.toggle('is-on', x === t));
    }));
    box.addEventListener('click', (e) => { if (e.target === box) TplArtesanal.closeDetail(); });
    box.addEventListener('keydown', (e) => { if (e.key === 'Escape') TplArtesanal.closeDetail(); });
    setTimeout(() => { const btn = hero.shadowRoot && hero.shadowRoot.querySelector('.back-btn'); if (btn) btn.focus(); }, 60);
  },
  closeDetail() {
    const box = $('arDetail');
    if (box) box.remove();
    lockScroll(false);
  }
};

document.addEventListener('quick-add', (e) => {
  if (e.target && e.target.localName === 'artisan-popout-card' && e.detail && e.detail.id) addToCartById(e.detail.id, 1);
});
document.addEventListener('card-select', (e) => {
  if (e.target && e.target.localName === 'artisan-popout-card' && e.detail && e.detail.id && !e.detail.silent) openTplDetail(e.detail.id);
});

/* =============================================================================
   BOUTIQUE · portada a pantalla completa, serif Bodoni, selección destacada
   ========================================================================== */
const TplBoutique = {
  hero(cfg) {
    const cv = tplCover(cfg, 'Ver colección');
    const place = locationLabel(cfg);
    const logo = logoMarkup(cfg, 'hero', { defaultForma: 'circulo', px: 92 });
    const pick = featuredProducts(1)[0];
    const cover = cfg.bannerUrl ? imgUrl(cfg.bannerUrl, 1800) : (pick ? imgUrl(pick.imagenes[0], 1400) : '');
    $('heroContainer').innerHTML = `
      <section class="bq-hero ${cover ? '' : 'is-plain'}">
        ${cover ? `<img src="${esc(cover)}" alt="" class="bq-hero-img" onerror="this.remove()">` : ''}
        <div class="bq-hero-shade"></div>
        <div class="relative flex min-h-[inherit] flex-col items-center justify-end px-6 pb-12 text-center text-white sm:pb-16">
          ${logo ? `<div class="bq-logo mb-5">${logo}</div>` : ''}
          <p class="bq-eyebrow">${esc(place || 'Catálogo online')}</p>
          <h1 class="font-tpl mt-3 text-[2.6rem] font-medium leading-[1.02] sm:text-7xl">${esc(cv.titulo)}</h1>
          ${cv.texto ? `<p class="font-tpl mt-3 max-w-lg text-lg italic text-white/85 sm:text-xl">${esc(cv.texto)}</p>` : ''}
          ${openStatusPill(cfg, 'mt-4 on-dark')}
          <div class="mt-7 flex flex-wrap justify-center gap-3">
            <a href="#catalogGridSection" class="bq-btn bq-btn-light">${esc(cv.boton)}</a>
            ${waLink(cfg, 'bq-btn bq-btn-line', 'WhatsApp')}
          </div>
        </div>
      </section>
      ${this.selection()}`;
  },
  selection() {
    const p = featuredProducts(1)[0];
    if (!p || ((storeData && storeData.productos) || []).length < 3) return '';
    return `
      <section class="bq-select">
        <button type="button" onclick="openProductDetailModal(${jsArg(p.id)})" class="bq-select-img" aria-label="Ver ${esc(prodName(p))}">${imgTag(p, 900, 'h-full w-full object-cover')}</button>
        <div class="bq-select-copy">
          <p class="bq-eyebrow text-[#8a7d6c]">Nuestra selección</p>
          <h2 class="font-tpl mt-3 text-3xl font-medium leading-tight text-[#1d1a16] sm:text-5xl">${esc(prodName(p))}</h2>
          ${p.descripcion ? `<p class="mt-4 line-clamp-4 whitespace-pre-line text-[15px] leading-relaxed text-[#5c5348]">${esc(p.descripcion)}</p>` : ''}
          <p class="mt-5 text-lg font-medium text-[#1d1a16]">${formatPEN(p.precio)} ${oldPrice(p, 'ml-2 text-sm text-[#8a7d6c]')}</p>
          <div class="mt-6 flex flex-wrap gap-3">
            <button type="button" onclick="addToCartById(${jsArg(p.id)}, 1)" class="bq-btn bq-btn-dark">Agregar a la bolsa</button>
            <button type="button" onclick="openProductDetailModal(${jsArg(p.id)})" class="bq-link">Ver detalle</button>
          </div>
        </div>
      </section>`;
  },
  categories() {
    const items = tplCategoryItems();
    show('categorySection', items.length > 0);
    $('categoryChips').innerHTML = items.map((c, i) => `
      <button type="button" onclick="filterByCategory(${jsArg(c.id)})" aria-pressed="${selectedCatId === c.id}" class="bq-tab ${selectedCatId === c.id ? 'is-on' : ''}"><sup>${String(i + 1).padStart(2, '0')}</sup>${esc(c.name)}</button>`).join('');
  },
  products() {
    const list = tplFilteredProducts();
    tplSetHeading(list.length);
    const grid = $('storeProductGrid');
    grid.className = 'grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-6 md:grid-cols-3 lg:grid-cols-4';
    grid.innerHTML = list.length ? list.map((p, i) => {
      const qty = cartQtyOf(p.id);
      const pct = discountPct(p);
      const two = p.imagenes && p.imagenes[1];
      return `
      <article class="bq-card group">
        <div class="relative">
          <button type="button" onclick="openProductDetailModal(${jsArg(p.id)})" class="bq-media ${two ? 'has-two' : ''}" aria-label="Ver ${esc(prodName(p))}">
            ${imgTag(p, 640, 'bq-img-a h-full w-full object-cover', i)}
            ${two ? imgTag(p, 640, 'bq-img-b h-full w-full object-cover', 9, 1) : ''}
          </button>
          ${pct ? `<span class="bq-tag">−${pct}%</span>` : p.destacado ? '<span class="bq-tag">Favorito de la casa</span>' : ''}
          ${heartButton(p, 'bq-heart')}
          <button type="button" onclick="addToCartById(${jsArg(p.id)}, 1)" class="bq-quick">${qty ? `Añadir otro · ${qty}` : 'Agregar a la bolsa'}</button>
        </div>
        <div class="mt-3 text-center">
          ${catName(p) ? `<p class="bq-eyebrow truncate text-[10px] !tracking-[0.16em] text-[#8a7d6c]">${esc(catName(p))}</p>` : ''}
          <h3 class="font-tpl mt-1 line-clamp-2 cursor-pointer text-[17px] font-medium leading-snug text-[#1d1a16] sm:text-lg" onclick="openProductDetailModal(${jsArg(p.id)})">${esc(prodName(p))}</h3>
          <p class="mt-1 text-sm text-[#1d1a16]">${formatPEN(p.precio)} ${oldPrice(p, 'ml-1 text-xs text-[#8a7d6c]')}</p>
          ${qty ? `<p class="mt-1 text-[11px] font-medium uppercase tracking-[0.14em] text-[#8a7d6c]">En tu bolsa · ${qty}</p>` : ''}
        </div>
      </article>`;
    }).join('') : tplEmpty();
  },
  topbar(cfg) {
    return tickerMarkup([cfg.slogan || cfg.nombre, 'Pedidos por WhatsApp', locationLabel(cfg)], 'bq-ticker');
  }
};

/* =============================================================================
   MERCADO · colorida y rápida: destacados en carrusel, lista con − / + y market-pill-nav
   ========================================================================== */
const TplMercado = {
  hero(cfg) {
    const cv = tplCover(cfg);
    const place = locationLabel(cfg);
    const forma = storeLogo(cfg).forma || 'redondeado';
    const logo = logoMarkup(cfg, 'hero', { defaultForma: 'redondeado', px: { normal: 88, grande: 108, xl: 128 }[storeLogo(cfg).tamano] });
    const { list: offers, title: offersTitle } = flaggedProducts(10);
    $('heroContainer').innerHTML = `
      <section class="mk-hero">
        <div class="mk-band">
          ${cfg.bannerUrl ? `<img src="${esc(imgUrl(cfg.bannerUrl, 1600))}" alt="" class="h-full w-full object-cover" onerror="this.remove()">` : ''}
        </div>
        <div class="relative flex flex-col gap-4 px-5 pb-5 sm:flex-row sm:items-end sm:px-7 sm:pb-6">
          ${logo ? `<div class="mk-logo ${forma === 'circulo' ? 'rounded-full' : 'rounded-[28%]'}">${logo}</div>` : ''}
          <div class="min-w-0 flex-1 ${logo ? '' : 'pt-5'}">
            <h1 class="font-tpl text-[1.9rem] font-black leading-tight tracking-tight text-slate-900 sm:text-4xl">${esc(cv.titulo)}</h1>
            ${cv.texto ? `<p class="mt-1 text-sm font-semibold text-slate-600 sm:text-base">${esc(cv.texto)}</p>` : ''}
            <div class="mt-3 flex flex-wrap gap-2 text-xs font-extrabold">
              ${openStatusPill(cfg)}
              ${place ? `<span class="mk-info">${esc(place)}</span>` : ''}
              <span class="mk-info mk-info-p">Pedidos por WhatsApp</span>
            </div>
          </div>
          ${waLink(cfg, 'mk-wa', 'Escribir por WhatsApp')}
        </div>
      </section>
      ${offers.length >= 2 ? `
      <section class="mt-7">
        <div class="mb-3 flex items-end justify-between"><h2 class="font-tpl text-xl font-black text-slate-900">${offersTitle}</h2><span class="text-xs font-bold text-slate-500">Desliza</span></div>
        <div class="mk-rail no-scrollbar">${offers.map((p) => `
          <article class="mk-tile">
            <button type="button" onclick="openProductDetailModal(${jsArg(p.id)})" class="block aspect-square w-full overflow-hidden rounded-2xl bg-slate-100" aria-label="Ver ${esc(prodName(p))}">${imgTag(p, 360, 'h-full w-full object-cover')}</button>
            <p class="mt-2 line-clamp-2 text-[13px] font-extrabold leading-snug text-slate-900">${esc(prodName(p))}</p>
            <div class="mt-1 flex items-center justify-between gap-2">
              <span class="font-tpl text-base font-black text-slate-900">${formatPEN(p.precio)}</span>
              <button type="button" onclick="tplStep(${jsArg(p.id)}, 1)" class="mk-plus" aria-label="Agregar ${esc(prodName(p))}">${PLUS_SVG}</button>
            </div>
          </article>`).join('')}
        </div>
      </section>` : ''}`;
  },
  categories() { tplTextTabs('mk-pill', 'is-on', true); },
  products() {
    const list = tplFilteredProducts();
    tplSetHeading(list.length);
    const grid = $('storeProductGrid');
    grid.className = 'grid grid-cols-1 gap-3 md:grid-cols-2';
    grid.innerHTML = list.length ? list.map((p, i) => {
      const qty = cartQtyOf(p.id);
      const pct = discountPct(p);
      return `
      <article class="mk-row ${qty ? 'is-on' : ''}">
        <button type="button" onclick="openProductDetailModal(${jsArg(p.id)})" class="relative h-[104px] w-[104px] shrink-0 overflow-hidden rounded-2xl bg-slate-100 sm:h-28 sm:w-28" aria-label="Ver ${esc(prodName(p))}">
          ${imgTag(p, 300, 'h-full w-full object-cover', i)}
          ${pct ? `<span class="absolute left-1.5 top-1.5 rounded-lg bg-accent px-1.5 py-0.5 text-[10px] font-black text-on-accent">-${pct}%</span>` : ''}
        </button>
        <div class="flex min-w-0 flex-1 flex-col self-stretch py-0.5">
          <div class="flex items-start justify-between gap-2">
            <h3 class="font-tpl line-clamp-2 cursor-pointer text-[15px] font-extrabold leading-snug text-slate-900" onclick="openProductDetailModal(${jsArg(p.id)})">${esc(prodName(p))}</h3>
            ${heartButton(p, 'mk-heart shrink-0')}
          </div>
          ${p.descripcion ? `<p class="mt-0.5 line-clamp-1 text-xs font-semibold text-slate-500">${esc(p.descripcion.split('\n')[0])}</p>` : ''}
          <div class="mt-auto flex items-end justify-between gap-2 pt-2">
            <p class="leading-tight"><span class="font-tpl block text-lg font-black text-slate-900">${formatPEN(p.precio)}</span>${oldPrice(p, 'block text-xs text-slate-400')}</p>
            ${qty ? `
            <div class="mk-step" role="group" aria-label="Cantidad de ${esc(prodName(p))}">
              <button type="button" onclick="tplStep(${jsArg(p.id)}, -1)" aria-label="Quitar uno">${MINUS_SVG}</button>
              <span aria-live="polite">${qty}</span>
              <button type="button" onclick="tplStep(${jsArg(p.id)}, 1)" aria-label="Agregar uno">${PLUS_SVG}</button>
            </div>` : `<button type="button" onclick="tplStep(${jsArg(p.id)}, 1)" class="mk-add">${PLUS_SVG}<span>Agregar</span></button>`}
          </div>
        </div>
      </article>`;
    }).join('') : tplEmpty();
  },
  dock: { variant: 'vibrant' }
};

/* =============================================================================
   EDITORIAL · estilo revista: nombre gigante, cinta en movimiento, numeración y bordes
   ========================================================================== */
const TplEditorial = {
  hero(cfg) {
    const cv = tplCover(cfg);
    const place = locationLabel(cfg);
    const logo = logoMarkup(cfg, 'hero', { defaultForma: 'circulo', px: { normal: 72, grande: 96, xl: 120 }[storeLogo(cfg).tamano] });
    const total = (storeData.productos || []).length;
    const d = new Date();
    const fecha = d.toLocaleDateString('es-PE', { month: 'long', year: 'numeric' });
    $('heroContainer').innerHTML = `
      <section class="ed-hero">
        <div class="ed-meta"><span>Catálogo · ${esc(fecha)}</span><span>${total} productos</span></div>
        <div class="mt-5 flex flex-col items-start gap-4 sm:flex-row">
          ${logo ? `<div class="shrink-0">${logo}</div>` : ''}
          <h1 class="ed-title">${esc(cv.titulo)}</h1>
        </div>
        <div class="ed-rule mt-6 grid gap-4 pt-4 text-sm sm:grid-cols-3">
          <p class="text-base font-medium leading-snug">${esc(cv.texto || 'Catálogo online con pedidos por WhatsApp.')}</p>
          <div><p class="ed-mono">${esc(place || 'Pedidos por WhatsApp')}</p>${openStatusPill(cfg, 'mt-2')}</div>
          <p class="sm:text-right">${waLink(cfg, 'ed-cta', 'Escribir por WhatsApp →')}</p>
        </div>
        ${cfg.bannerUrl ? `<figure class="ed-banner mt-6"><img src="${esc(imgUrl(cfg.bannerUrl, 1600))}" alt="" class="h-full w-full object-cover" onerror="this.parentNode.remove()"><figcaption>Fig. 01 — ${esc(cfg.nombre)}</figcaption></figure>` : ''}
      </section>
      ${tickerMarkup([cfg.nombre, ...((storeData.categorias || []).filter((c) => (storeData.productos || []).some((p) => p.idCat === c.id)).map((c) => niceName(c.nombre))), 'Pedidos por WhatsApp'], 'ed-ticker')}`;
  },
  categories() {
    const items = tplCategoryItems();
    show('categorySection', items.length > 0);
    $('categoryChips').innerHTML = items.map((c, i) => `
      <button type="button" onclick="filterByCategory(${jsArg(c.id)})" aria-pressed="${selectedCatId === c.id}" class="ed-tab ${selectedCatId === c.id ? 'is-on' : ''}"><span class="ed-mono opacity-60">${String(i + 1).padStart(2, '0')}</span> ${esc(c.name)} <span class="ed-mono opacity-60">(${c.count})</span></button>`).join('');
  },
  products() {
    const list = tplFilteredProducts();
    tplSetHeading(list.length);
    const grid = $('storeProductGrid');
    grid.className = 'ed-grid';
    grid.innerHTML = list.length ? list.map((p, i) => {
      const qty = cartQtyOf(p.id);
      const pct = discountPct(p);
      const big = i === 0 && list.length > 2;
      return `
      <article class="ed-card group ${big ? 'is-big' : ''}">
        <div class="relative">
          <button type="button" onclick="openProductDetailModal(${jsArg(p.id)})" class="ed-media" aria-label="Ver ${esc(prodName(p))}">
            ${imgTag(p, big ? 1000 : 700, 'h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]', i)}
          </button>
          <span class="ed-num">${String(i + 1).padStart(2, '0')}</span>
          ${pct ? `<span class="ed-sale">−${pct}%</span>` : ''}
          ${heartButton(p, 'ed-heart')}
        </div>
        <div class="flex flex-1 flex-col gap-3 p-4">
          <div class="flex items-start justify-between gap-3">
            <div class="min-w-0">
              ${catName(p) ? `<p class="ed-mono text-[11px] uppercase opacity-60">${esc(catName(p))}</p>` : ''}
              <h3 class="font-tpl mt-1 cursor-pointer text-lg font-bold uppercase leading-tight tracking-tight ${big ? 'sm:text-3xl' : ''}" onclick="openProductDetailModal(${jsArg(p.id)})">${esc(prodName(p))}</h3>
            </div>
            <p class="shrink-0 text-right"><span class="font-tpl block text-xl font-bold ${big ? 'sm:text-3xl' : ''}">${formatPEN(p.precio)}</span>${oldPrice(p, 'ed-mono text-xs opacity-60')}</p>
          </div>
          ${big && p.descripcion ? `<p class="line-clamp-3 whitespace-pre-line text-sm leading-relaxed opacity-75">${esc(p.descripcion)}</p>` : ''}
        </div>
        <button type="button" onclick="addToCartById(${jsArg(p.id)}, 1)" class="ed-add"><span>${qty ? `En tu pedido (${qty}) · Agregar otro` : 'Agregar al pedido'}</span><span aria-hidden="true">+</span></button>
      </article>`;
    }).join('') : tplEmpty();
  }
};

/* ---------- Registro y enlace con app.js ---------- */

/* =============================================================================
   PRINCIPAL · cabecera del color de la tienda, portada con varias fotos,
   franja con lo que ofrece la tienda, categorías al lado y tarjetas con "Agregar"
   ========================================================================== */
let prTimer = null;
const safeImg = (u) => typeof u === 'string' && (/^\/uploads\//.test(u) || /^https:\/\//i.test(u));

/**
 * Recorta en el navegador el borde transparente de una imagen sin fondo, para que se vea grande.
 * (Las nuevas ya se recortan al subirlas; esto arregla las que se subieron antes.)
 */
function tplTrimAlpha(img) {
  if (!img) return;
  const run = () => {
    try {
      const w = img.naturalWidth;
      const h = img.naturalHeight;
      if (!w || !h || img.dataset.trimmed) return;
      img.dataset.trimmed = '1';
      const k = Math.min(1, 400 / Math.max(w, h));
      const cw = Math.max(1, Math.round(w * k));
      const ch = Math.max(1, Math.round(h * k));
      const c = document.createElement('canvas');
      c.width = cw; c.height = ch;
      const x = c.getContext('2d', { willReadFrequently: true });
      x.drawImage(img, 0, 0, cw, ch);
      const d = x.getImageData(0, 0, cw, ch).data;
      let t = ch, l = cw, b = -1, r = -1;
      for (let y = 0; y < ch; y++) {
        for (let i = 0; i < cw; i++) {
          if (d[(y * cw + i) * 4 + 3] > 12) { if (y < t) t = y; if (y > b) b = y; if (i < l) l = i; if (i > r) r = i; }
        }
      }
      if (b < 0) return;
      const sx = Math.max(0, Math.floor(l / k) - 2);
      const sy = Math.max(0, Math.floor(t / k) - 2);
      const sw = Math.min(w - sx, Math.ceil((r + 1) / k) - sx + 4);
      const sh = Math.min(h - sy, Math.ceil((b + 1) / k) - sy + 4);
      if (sw * sh > w * h * 0.85) return; // ya estaba recortada
      const o = document.createElement('canvas');
      o.width = sw; o.height = sh;
      o.getContext('2d').drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
      img.src = o.toDataURL('image/webp', 0.92);
    } catch (e) { /* si no se puede leer la imagen, se deja como está */ }
  };
  if (img.complete && img.naturalWidth) run();
  else img.addEventListener('load', run, { once: true });
}

/** Plantillas que llevan una imagen sin fondo en la portada. */
const TPL_CON_FIGURA = ['arco', 'orbita', 'grano', 'desfile'];

/**
 * Imagen sin fondo que la tienda eligió para ESA plantilla ('' = usar la de ejemplo).
 * Cada plantilla guarda la suya en redes.figuras; las tiendas de antes tenían una sola
 * (redes.figura), que se usa solo en la plantilla que tenían guardada.
 */
function tplFigura(cfg, id) {
  const r = (cfg && cfg.redes) || {};
  if (r.figuras && typeof r.figuras === 'object') return safeImg(r.figuras[id]) ? r.figuras[id] : '';
  const duena = TPL_CON_FIGURA.includes(r.plantilla) ? r.plantilla : 'arco';
  return id === duena && safeImg(r.figura) ? r.figura : '';
}
let prSortMode = 'recientes';
const PR_ICON = {
  todo: '<path d="M4 5h7v6H4zM13 5h7v6h-7zM4 13h7v6H4zM13 13h7v6h-7z"/>',
  tag: '<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8.5" r="1.4"/>',
  heart: '<path d="M12 20.5s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.7c0 5.6-7.5 10.2-7.5 10.2z"/>',
  truck: '<path d="M3 6h11v9H3zM14 9h4l3 3v3h-7z"/><circle cx="7" cy="17.5" r="1.8"/><circle cx="17" cy="17.5" r="1.8"/>',
  card: '<rect x="3" y="5.5" width="18" height="13" rx="2"/><path d="M3 10h18M7 15h4"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  chat: '<path d="M4 18.5l1.2-3.6A7.5 7.5 0 1 1 8.6 18z"/>',
  pin: '<path d="M12 21s-6.5-6.2-6.5-11a6.5 6.5 0 0 1 13 0c0 4.8-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/>',
  cart: '<path d="M3 4h2.2l2.1 10.2h10.6L20 7.5H6.3"/><circle cx="9" cy="19" r="1.4"/><circle cx="17" cy="19" r="1.4"/>',
  left: '<path d="M15 5l-7 7 7 7"/>',
  right: '<path d="M9 5l7 7-7 7"/>'
};
const prSvg = (name, cls = 'h-5 w-5') => `<svg viewBox="0 0 24 24" class="${cls}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PR_ICON[name] || ''}</svg>`;

/** Fotos de portada: la portada principal y las extra (redes.portadas), solo imágenes válidas. */
function storePortadas(cfg) {
  const extra = Array.isArray(cfg && cfg.redes && cfg.redes.portadas) ? cfg.redes.portadas : [];
  return [cfg && cfg.bannerUrl, ...extra].filter(safeImg).filter((u, i, a) => a.indexOf(u) === i).slice(0, 6);
}

/** Textos de portada que la tienda escribió en el panel (Diseño → Portada); vacíos = lo de siempre. */
function tplCover(cfg, botonDef = '') {
  const p = (cfg && cfg.redes && cfg.redes.portada) || {};
  const t = (v) => String(v || '').trim();
  return { titulo: t(p.titulo) || cfg.nombre, texto: t(p.texto) || cfg.slogan || '', boton: t(p.boton) || botonDef };
}

/** Qué partes de la portada usa cada plantilla: el panel muestra solo esas y dice dónde se ven.
    fotos: 'varias' (se turnan) | 'una' (la primera) | 'marca' (en "La marca") | 'desfile' | 0 (solo al compartir).
    titulo / texto: dónde se ven, o false. boton: el texto que va si lo dejas vacío, o false. */
const TPL_PORTADA = {
  principal: { fotos: 'varias', titulo: 'el título grande sobre las fotos', texto: 'debajo del título', boton: 'Comprar ahora' },
  atelier: { fotos: 'una', titulo: false, texto: 'la frase al pie de la foto', boton: 'Ver la colección' },
  arco: { fotos: 'marca', figura: true, titulo: 'el título de la sección “La marca”', texto: 'el texto de “La marca”', boton: false },
  grano: { fotos: 0, figura: true, titulo: 'el nombre grande de arriba', texto: 'debajo del nombre', boton: 'Ver productos' },
  orbita: { fotos: 0, figura: true, titulo: 'el nombre grande junto a la imagen', texto: 'debajo del nombre', boton: false },
  foco: { fotos: 0, titulo: 'el nombre grande de arriba', texto: 'debajo del nombre', boton: false },
  relato: { fotos: 'relato', titulo: 'el nombre grande sobre el video', texto: 'debajo del nombre', boton: 'Ver la carta' },
  giro: { fotos: 0, titulo: 'el nombre en el panel de texto', texto: 'debajo del nombre', boton: false },
  desfile: { fotos: 'desfile', figura: true, titulo: 'el nombre de la primera pantalla', texto: 'debajo del nombre', boton: false },
  neon: { fotos: 'una', titulo: 'el nombre grande', texto: 'debajo del nombre', boton: 'Ver catálogo' },
  vitrina: { fotos: 'una', titulo: 'el nombre sobre el cristal', texto: 'debajo del nombre', boton: false },
  artesanal: { fotos: 'una', titulo: 'el nombre sobre la foto', texto: 'debajo del nombre', boton: false },
  boutique: { fotos: 'una', titulo: 'el nombre sobre la foto', texto: 'debajo del nombre', boton: 'Ver colección' },
  mercado: { fotos: 'una', titulo: 'el nombre junto a la foto', texto: 'debajo del nombre', boton: false },
  editorial: { fotos: 'una', titulo: 'el titular grande', texto: 'la frase debajo del titular', boton: false },
  _clasica: { fotos: 'una', titulo: 'el nombre sobre la foto', texto: 'debajo del nombre', boton: 'Ver productos' }
};
function tplPortada(id) { return TPL_PORTADA[id] || TPL_PORTADA._clasica; }

/** Lo que de verdad ofrece la tienda (entrega, pagos, horario, WhatsApp), sin promesas inventadas. */
function prPerks(cfg) {
  const out = [];
  const ent = storeEntrega(cfg);
  if (ent) {
    const t = ent.delivery ? 'Delivery' : 'Recojo en tienda';
    const d = ent.delivery
      ? (ent.costo ? (ent.gratisDesde ? `Gratis desde ${formatPEN(ent.gratisDesde)}` : `Desde ${formatPEN(ent.costo)}`) : 'Envío gratis') + (ent.recojo ? ' · o recojo' : '')
      : (locationLabel(cfg) || 'Coordina tu recojo');
    out.push(['truck', t, d]);
  } else if (locationLabel(cfg)) {
    out.push(['pin', 'Estamos en', locationLabel(cfg)]);
  }
  const pays = payMethods(cfg);
  if (pays.length) out.push(['card', 'Formas de pago', pays.map((m) => PAGO_LABEL[m]).join(' · ')]);
  const st = openStatus(cfg);
  if (st) out.push(['clock', st.open ? 'Abierto ahora' : 'Cerrado ahora', st.text.replace(/^(Abierto|Cerrado)( ahora)?\s*[·-]?\s*/i, '').replace(/^./, (c) => c.toUpperCase()) || 'Revisa nuestro horario']);
  if (normalizeWhatsapp(cfg.whatsapp)) out.push(['chat', 'Pedidos por WhatsApp', 'Te respondemos directo']);
  return out.slice(0, 4);
}

function prGo(i) {
  const root = $('prHero');
  if (!root) return;
  const slides = root.querySelectorAll('.pr-slide');
  const n = slides.length;
  if (!n) return;
  const cur = ((i % n) + n) % n;
  root.dataset.cur = cur;
  slides.forEach((el, k) => {
    el.classList.toggle('is-on', k === cur);
    el.setAttribute('aria-hidden', k === cur ? 'false' : 'true');
  });
  root.querySelectorAll('.pr-dot').forEach((d, k) => d.setAttribute('aria-current', k === cur ? 'true' : 'false'));
}

function prStartCarousel() {
  const root = $('prHero');
  if (prTimer) clearInterval(prTimer);
  prTimer = null;
  if (!root || root.querySelectorAll('.pr-slide').length < 2) return;
  const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let paused = false;
  if (!reduced) {
    prTimer = setInterval(() => {
      if (!document.body.contains(root)) { clearInterval(prTimer); prTimer = null; return; }
      if (!paused && !document.hidden) prGo(Number(root.dataset.cur || 0) + 1);
    }, 5500);
  }
  root.onmouseenter = () => { paused = true; };
  root.onmouseleave = () => { paused = false; };
  // Deslizar con el dedo o arrastrar con el mouse
  let x0 = null, y0 = 0;
  root.onpointerdown = (e) => { if (e.target.closest('a,button')) return; x0 = e.clientX; y0 = e.clientY; };
  root.onpointerup = (e) => {
    if (x0 === null) return;
    const dx = e.clientX - x0, dy = e.clientY - y0;
    x0 = null;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) prGo(Number(root.dataset.cur || 0) + (dx < 0 ? 1 : -1));
  };
  root.onpointercancel = () => { x0 = null; };
  root.ondragstart = (e) => e.preventDefault();
}

const TplPrincipal = {
  hero(cfg) {
    const fotos = storePortadas(cfg);
    const p = (cfg.redes && cfg.redes.portada) || {};
    const titulo = String(p.titulo || '').trim() || cfg.nombre;
    const texto = String(p.texto || '').trim() || cfg.slogan || '';
    const boton = String(p.boton || '').trim() || 'Comprar ahora';
    const count = (storeData.productos || []).length;
    const perks = prPerks(cfg);
    $('heroContainer').innerHTML = `
      <section id="prHero" class="pr-hero ${fotos.length ? '' : 'pr-hero-plain'}" data-cur="0" aria-roledescription="carrusel" aria-label="Portada de ${esc(cfg.nombre)}">
        <div class="pr-stage">
        ${fotos.map((u, i) => `<div class="pr-slide ${i ? '' : 'is-on'}" aria-hidden="${i ? 'true' : 'false'}"><img src="${esc(imgUrl(u, 1600))}" alt="" ${i ? 'loading="lazy"' : 'fetchpriority="high"'} decoding="async" draggable="false" onerror="this.closest('.pr-slide').remove()"></div>`).join('')}
        ${fotos.length > 1 ? `
          <button type="button" class="pr-arrow pr-prev" onclick="prGo(Number($('prHero').dataset.cur) - 1)" aria-label="Foto anterior">${prSvg('left')}</button>
          <button type="button" class="pr-arrow pr-next" onclick="prGo(Number($('prHero').dataset.cur) + 1)" aria-label="Foto siguiente">${prSvg('right')}</button>
          <div class="pr-dots">${fotos.map((_, i) => `<button type="button" class="pr-dot" onclick="prGo(${i})" aria-current="${i ? 'false' : 'true'}" aria-label="Foto ${i + 1} de ${fotos.length}"></button>`).join('')}</div>` : ''}
        </div>
        <div class="pr-shade" aria-hidden="true"></div>
        <div class="pr-copy">
          ${openStatusPill(cfg, 'pr-open')}
          <h1 class="pr-title">${esc(titulo)}</h1>
          ${texto ? `<p class="pr-sub">${esc(texto)}</p>` : ''}
          ${count ? `<a href="#catalogGridSection" class="pr-cta">${prSvg('cart', 'h-5 w-5')}<span>${esc(boton)}</span></a>` : ''}
        </div>
      </section>
      ${perks.length ? `<ul class="pr-perks pr-perks-${perks.length}">${perks.map(([ic, t, d]) => `
        <li><span class="pr-perk-ic">${prSvg(ic, 'h-6 w-6')}</span><span class="min-w-0"><b>${esc(t)}</b><small>${esc(d)}</small></span></li>`).join('')}</ul>` : ''}`;
    prStartCarousel();
  },
  categories() {
    const items = tplCategoryItems();
    const icon = (c) => {
      if (c.id === 'all') return prSvg('todo');
      if (c.id === FAV_CAT) return prSvg('heart');
      const cat = (storeData.categorias || []).find((x) => x.id === c.id);
      return cat && safeImg(cat.imagen) ? `<img src="${esc(imgUrl(cat.imagen, 80))}" alt="" class="h-7 w-7 rounded-lg object-cover" onerror="this.outerHTML=''">` : prSvg('tag');
    };
    const name = (c) => (c.id === 'all' ? 'Todos los productos' : c.name);
    // Celular: fila de botones arriba
    show('categorySection', items.length > 0);
    $('categoryChips').innerHTML = items.map((c) => `
      <button type="button" onclick="filterByCategory(${jsArg(c.id)})" aria-pressed="${selectedCatId === c.id}" class="pr-chip ${selectedCatId === c.id ? 'is-on' : ''}">${esc(c.id === 'all' ? 'Todos' : c.name)}</button>`).join('');
    // Computadora: lista al costado
    const main = $('catalogGridSection');
    let side = $('prSide');
    if (!items.length) { if (side) side.remove(); main.classList.remove('pr-has-side'); return; }
    if (!side) {
      side = document.createElement('aside');
      side.id = 'prSide';
      side.className = 'pr-side';
      main.prepend(side);
    }
    main.classList.add('pr-has-side');
    side.innerHTML = `<h2 class="pr-side-head">Categorías</h2>
      <nav aria-label="Categorías">${items.map((c) => `
        <button type="button" onclick="filterByCategory(${jsArg(c.id)})" aria-pressed="${selectedCatId === c.id}" class="pr-side-item ${selectedCatId === c.id ? 'is-on' : ''}">
          <span class="pr-side-ic">${icon(c)}</span><span class="min-w-0 flex-1">${esc(name(c))}</span><span class="pr-side-n">${c.count}</span>
        </button>`).join('')}</nav>`;
  },
  products() {
    const sorters = {
      recientes: null,
      'precio-asc': (a, b) => Number(a.precio || 0) - Number(b.precio || 0),
      'precio-desc': (a, b) => Number(b.precio || 0) - Number(a.precio || 0),
      nombre: (a, b) => prodName(a).localeCompare(prodName(b), 'es')
    };
    let list = tplFilteredProducts();
    if (sorters[prSortMode]) list = list.slice().sort(sorters[prSortMode]);
    tplSetHeading(list.length);
    if (!searchTerm && selectedCatId === 'all') $('catalogTitle').textContent = 'Nuestros productos';
    // "Ordenar por" junto al título
    if (!$('prSort') && list.length > 1) {
      const wrap = document.createElement('label');
      wrap.id = 'prSort';
      wrap.className = 'pr-sort';
      wrap.innerHTML = `<span>Ordenar por</span><select onchange="prSortMode = this.value; renderStoreProducts()" aria-label="Ordenar productos">
        <option value="recientes">Más recientes</option><option value="precio-asc">Precio: menor a mayor</option><option value="precio-desc">Precio: mayor a menor</option><option value="nombre">Nombre (A-Z)</option></select>`;
      $('storeProductCount').after(wrap);
    }
    if ($('prSort')) $('prSort').querySelector('select').value = prSortMode;
    const grid = $('storeProductGrid');
    grid.className = 'pr-grid';
    grid.innerHTML = list.length ? list.map((p, i) => {
      const qty = cartQtyOf(p.id);
      const pct = discountPct(p);
      const desc = String(p.descripcion || '').split('\n')[0].trim();
      return `
      <article class="pr-card">
        <div class="pr-media" onclick="openTplDetail(${jsArg(p.id)})">
          ${imgTag(p, 500, 'h-full w-full object-cover transition duration-500 hover:scale-105', i)}
          ${pct ? `<span class="pr-badge">-${pct}%</span>` : p.destacado ? '<span class="pr-badge pr-badge-soft">Destacado</span>' : ''}
          ${heartButton(p, 'pr-heart')}
        </div>
        <div class="pr-body">
          <h3 class="pr-name" onclick="openTplDetail(${jsArg(p.id)})">${esc(prodName(p))}</h3>
          ${desc ? `<p class="pr-desc">${esc(desc)}</p>` : ''}
          <p class="pr-price">${formatPEN(p.precio)} ${oldPrice(p, 'pr-old')}</p>
          ${qty ? `
          <div class="pr-step" role="group" aria-label="Cantidad de ${esc(prodName(p))}">
            <button type="button" onclick="tplStep(${jsArg(p.id)}, -1)" aria-label="Quitar uno">${MINUS_SVG}</button>
            <span aria-live="polite">${qty}</span>
            <button type="button" onclick="tplStep(${jsArg(p.id)}, 1)" aria-label="Agregar uno">${PLUS_SVG}</button>
          </div>` : `
          <button type="button" onclick="tplStep(${jsArg(p.id)}, 1)" class="pr-add" aria-label="Agregar ${esc(prodName(p))} al pedido">${prSvg('cart', 'h-[18px] w-[18px]')}<span>Agregar</span></button>`}
        </div>
      </article>`;
    }).join('') : tplEmpty();
  }
};


/* =============================================================================
   ATELIER · moda editorial (hecha con las skills Taste, Impeccable, Scroll Craft
   y las reglas de animación de Emil Kowalski)
   - Paleta asignada por Taste para tiendas: hueso #e5e1d8, chocolate #2a1d17, verde #456f3a.
     El acento es el color de la tienda si se lee bien sobre hueso; si no, el verde.
   - Tipografía: EB Garamond (titulares) + Jost (texto), alojadas en nuestro servidor.
   - Dos momentos: la portada "se revela" al entrar y los capítulos de fotos al bajar.
   - Movimiento: solo transform, opacity y clip-path; curva de salida fuerte; nada se mueve
     si la persona pidió menos movimiento.
   ========================================================================== */
const AT_GROUND = '#e5e1d8';
const AT_GREEN = '#456f3a';
let atRaf = 0;
let atOnScroll = null;

/** Acento legible sobre el fondo hueso (contraste ≥ 3:1); si el color de la tienda no lo logra, verde. */
function atAccent(cfg) {
  const c = hexToRgb(cfg && cfg.colorPrimario);
  const lum = (rgb) => luminance(rgb);
  const ratio = (a, b) => { const [x, y] = [lum(a) + 0.05, lum(b) + 0.05]; return Math.max(x, y) / Math.min(x, y); };
  // Sin violetas ni lilas (regla de Taste): el tono se mide y, si cae entre 255° y 320°, va el verde
  const hue = (rgb) => { const [r, g, b] = rgb.map((v) => v / 255); const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; if (!d) return -1; let h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return (h * 60 + 360) % 360; };
  const sat = (rgb) => { const mx = Math.max(...rgb), mn = Math.min(...rgb); return mx ? (mx - mn) / mx : 0; };
  const violeta = c && sat(c) > 0.18 && hue(c) >= 255 && hue(c) <= 320;
  const ok = c && !violeta && ratio(c, hexToRgb(AT_GROUND)) >= 3;
  const accent = ok ? c : hexToRgb(AT_GREEN);
  document.body.style.setProperty('--at-accent', rgbCss(accent));
  document.body.style.setProperty('--at-on-accent', luminance(accent) > 0.45 ? '42 29 23' : '245 241 233');
}

function atStop() {
  if (atOnScroll) { window.removeEventListener('scroll', atOnScroll); window.removeEventListener('resize', atOnScroll); }
  atOnScroll = null;
  if (atRaf) cancelAnimationFrame(atRaf);
  atRaf = 0;
}

/** Alto real del encabezado (en el celular es más alto por el buscador): nada queda debajo de él. */
function atMeasure() {
  const h = $('storeHeader');
  if (h) document.body.style.setProperty('--at-head', `${Math.round(h.getBoundingClientRect().height)}px`);
}

/** ¿La foto de portada es clara donde va el texto? Entonces el nombre va en chocolate; si es oscura, en hueso. */
function atTone(img) {
  const hero = $('atHero');
  if (!hero) return;
  try {
    // Se mide la luz justo detrás del nombre (como la foto se recorta con object-fit: cover)
    const word = hero.querySelector('.at-wordmark');
    const hr = hero.getBoundingClientRect(), wr = word.getBoundingClientRect();
    const sc = Math.max(hr.width / img.naturalWidth, (hr.height * 1.12) / img.naturalHeight);
    const ox = (img.naturalWidth * sc - hr.width) / 2, oy = (img.naturalHeight * sc - hr.height * 1.12) / 2 - hr.height * 0.06;
    const sx = Math.max(0, (wr.left - hr.left + ox) / sc), sy = Math.max(0, (wr.top - hr.top + oy) / sc);
    const sw = Math.min(img.naturalWidth - sx, wr.width / sc), sh = Math.min(img.naturalHeight - sy, wr.height / sc);
    const c = document.createElement('canvas');
    c.width = 40; c.height = 16;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(img, sx, sy, sw, sh, 0, 0, 40, 16);
    const d = g.getImageData(0, 0, 40, 16).data;
    let sum = 0;
    for (let i = 0; i < d.length; i += 4) sum += luminance([d[i], d[i + 1], d[i + 2]]);
    const L = sum / (d.length / 4);
    hero.classList.toggle('is-light', L > 0.5);
    hero.classList.toggle('is-mid', L > 0.22 && L <= 0.5);
  } catch (e) { /* foto de otro sitio: se queda el tono oscuro con su velo */ }
}

/** El nombre del cierre ocupa justo el ancho disponible, sin cortarse. */
function atFitWord() {
  const el = document.querySelector('.at-close-word');
  if (!el) return;
  const fit = () => {
    el.style.fontSize = '100px';
    const w = el.parentElement.getBoundingClientRect().width - parseFloat(getComputedStyle(el.parentElement).paddingLeft) - parseFloat(getComputedStyle(el.parentElement).paddingRight);
    const k = w / Math.max(1, el.getBoundingClientRect().width);
    el.style.fontSize = `${Math.max(36, Math.min(240, 100 * k * 0.97)).toFixed(1)}px`;
  };
  fit();
  // Se vuelve a medir cuando la tipografía del título termina de cargar
  if (document.fonts && document.fonts.load) document.fonts.load("400 100px 'EB Garamond'").then(fit).catch(() => {});
}

const atReduced = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Letras que suben una tras otra (la lectura de pantalla recibe el nombre completo). */
function atKinetic(text) {
  let i = 0;
  const words = String(text).trim().split(/\s+/).map((w) => `<span class="at-word">${[...w].map((ch) => `<span class="at-ch" style="--i:${i++}">${esc(ch)}</span>`).join('')}</span>`);
  return `<span class="sr-only">${esc(text)}</span><span aria-hidden="true">${words.join(' ')}</span>`;
}

/** Fotos para los capítulos: destacados u ofertas con foto; si faltan, los primeros con foto (3 a 5). */
function atChapters() {
  const conFoto = ((storeData && storeData.productos) || []).filter((p) => p.imagenes && p.imagenes[0]);
  const marcados = conFoto.filter((p) => p.destacado || discountPct(p));
  const lista = (marcados.length >= 3 ? marcados : marcados.concat(conFoto.filter((p) => !marcados.includes(p)))).slice(0, 5);
  return lista.length >= 3 ? lista : [];
}

/** Un solo bucle para todo lo que depende del scroll (portada en planos y capítulos). */
function atStartScroll() {
  atStop();
  if (atReduced()) return;
  const hero = $('atHero');
  const photo = hero && hero.querySelector('.at-hero-photo');
  const word = hero && hero.querySelector('.at-wordmark');
  const foot = hero && hero.querySelector('.at-hero-foot');
  const ch = $('atChapters');
  const frames = ch ? [...ch.querySelectorAll('.at-frame')] : [];
  const panels = ch ? [...ch.querySelectorAll('.at-panel')] : [];
  let last = -1;
  const tick = () => {
    atRaf = 0;
    const y = window.scrollY;
    const vh = window.innerHeight;
    // Portada: la foto baja más lento que la página y el nombre sube un poco: planos con profundidad
    if (hero) {
      const h = hero.offsetHeight || vh;
      const p = Math.min(1, Math.max(0, y / h));
      if (photo) photo.style.transform = `translate3d(0, ${(p * h * 0.28).toFixed(1)}px, 0) scale(${(1 + p * 0.06).toFixed(4)})`;
      if (word) word.style.transform = `translate3d(0, ${(-p * h * 0.12).toFixed(1)}px, 0)`;
      if (foot) foot.style.opacity = String(Math.max(0, 1 - p * 2.2).toFixed(3));
    }
    // Capítulos: cada foto se descubre desde abajo sobre la anterior, asentándose desde un leve zoom
    if (ch && frames.length && vh >= 600) {
      const r = ch.getBoundingClientRect();
      const total = ch.offsetHeight - vh;
      const prog = Math.min(frames.length - 1, Math.max(0, (-r.top / Math.max(1, total)) * (frames.length - 1)));
      frames.forEach((f, i) => {
        if (i === 0) return;
        const t = Math.min(1, Math.max(0, (prog - (i - 1)) / 0.55)); // la cortina ocupa poco más de la mitad del tramo
        const e = 1 - Math.pow(1 - t, 3);
        f.style.clipPath = `inset(${((1 - e) * 100).toFixed(2)}% 0 0 0)`;
        const img = f.firstElementChild;
        if (img) img.style.transform = `scale(${(1.08 - e * 0.08).toFixed(4)})`;
      });
      const cur = Math.min(frames.length - 1, Math.max(0, Math.floor(prog + 0.725)));
      if (cur !== last) {
        last = cur;
        panels.forEach((pn, i) => { pn.classList.toggle('is-on', i === cur); pn.setAttribute('aria-hidden', i === cur ? 'false' : 'true'); });
      }
    }
  };
  atOnScroll = () => { if (!atRaf) atRaf = requestAnimationFrame(tick); };
  window.addEventListener('scroll', atOnScroll, { passive: true });
  window.addEventListener('resize', atOnScroll, { passive: true });
  tick();
}
window.addEventListener('resize', () => { if (activeTpl && activeTpl.id === 'atelier') { atMeasure(); atFitWord(); } }, { passive: true });

const TplAtelier = {
  hero(cfg) {
    const fotos = storePortadas(cfg);
    const caps = atChapters();
    const heroFoto = fotos[0] || (caps[0] && caps[0].imagenes[0]) || '';
    const portada = (cfg.redes && cfg.redes.portada) || {};
    const linea = String(portada.texto || '').trim() || cfg.slogan || '';
    const boton = String(portada.boton || '').trim() || 'Ver la colección';
    const place = locationLabel(cfg);
    const count = (storeData.productos || []).length;
    $('heroContainer').innerHTML = `
      <section id="atHero" class="at-hero ${heroFoto ? '' : 'is-plain'}" aria-label="${esc(cfg.nombre)}">
        ${heroFoto ? `<div class="at-hero-media" aria-hidden="true"><img class="at-hero-photo" src="${esc(imgUrl(heroFoto, 1600))}" alt="" fetchpriority="high" decoding="async" draggable="false" onerror="this.closest('.at-hero').classList.add('is-plain'); this.remove()"></div><div class="at-hero-scrim" aria-hidden="true"></div>` : ''}
        <h1 class="at-wordmark">${atKinetic(cfg.nombre)}</h1>
        <div class="at-hero-foot">
          ${linea ? `<p class="at-hero-line">${esc(linea)}</p>` : ''}
          <div class="at-hero-actions">
            ${count ? `<a href="#catalogGridSection" class="at-btn at-btn-light">${esc(boton)}</a>` : ''}
            ${place ? `<span class="at-hero-place">${esc(place)}</span>` : ''}
          </div>
        </div>
      </section>
      ${caps.length ? `
      <section id="atChapters" class="at-chapters" style="--n:${caps.length}" aria-label="Destacados de ${esc(cfg.nombre)}">
        <div class="at-chapters-stage">
          <h2 class="at-chapters-title">Destacados</h2>
          <div class="at-panels">
            ${caps.map((p, i) => `
              <div class="at-panel ${i ? '' : 'is-on'}" aria-hidden="${i ? 'true' : 'false'}">
                <h3 class="at-panel-name">${esc(prodName(p))}</h3>
                <p class="at-panel-meta">${catName(p) ? `${esc(catName(p))} · ` : ''}<span class="at-num">${formatPEN(p.precio)}</span> ${oldPrice(p, 'at-old')}</p>
                ${p.descripcion ? `<p class="at-panel-desc">${esc(String(p.descripcion).split('\n')[0])}</p>` : ''}
                <button type="button" class="at-btn at-btn-ink" onclick="openTplDetail(${jsArg(p.id)})">Ver detalle</button>
              </div>`).join('')}
          </div>
          <div class="at-frames">
            ${caps.map((p, i) => `<figure class="at-frame" style="z-index:${i + 1}"><img src="${esc(imgUrl(p.imagenes[0], 900))}" alt="${esc(prodName(p))}" loading="${i ? 'lazy' : 'eager'}" decoding="async" draggable="false" onerror="fallbackImg(this)"></figure>`).join('')}
          </div>
        </div>
      </section>` : ''}`;
    atMeasure();
    const img = document.querySelector('#atHero .at-hero-photo');
    if (img) { if (img.complete) atTone(img); else img.addEventListener('load', () => atTone(img), { once: true }); }
    atStartScroll();
  },
  categories() {
    tplTextTabs('at-tab', 'is-on', true);
  },
  products() {
    const list = tplFilteredProducts();
    tplSetHeading(list.length);
    if (!searchTerm && selectedCatId === 'all') $('catalogTitle').textContent = 'La colección';
    const grid = $('storeProductGrid');
    grid.className = 'at-grid';
    grid.innerHTML = list.length ? list.map((p, i) => {
      const qty = cartQtyOf(p.id);
      const pct = discountPct(p);
      return `
      <article class="at-card ${i % 7 === 3 ? 'is-wide' : ''}">
        <div class="at-media" onclick="openTplDetail(${jsArg(p.id)})">
          ${imgTag(p, i % 7 === 3 ? 900 : 500, 'at-img', i)}
          ${pct ? `<span class="at-tag">−${pct}%</span>` : ''}
          ${heartButton(p, 'at-heart')}
        </div>
        <div class="at-body">
          <h3 class="at-name" onclick="openTplDetail(${jsArg(p.id)})">${esc(prodName(p))}</h3>
          <p class="at-price"><span class="at-num">${formatPEN(p.precio)}</span> ${oldPrice(p, 'at-old')}</p>
          ${qty ? `
          <div class="at-step" role="group" aria-label="Cantidad de ${esc(prodName(p))}">
            <button type="button" onclick="tplStep(${jsArg(p.id)}, -1)" aria-label="Quitar uno">${MINUS_SVG}</button>
            <span class="at-num" aria-live="polite">${qty} en tu bolsa</span>
            <button type="button" onclick="tplStep(${jsArg(p.id)}, 1)" aria-label="Agregar uno">${PLUS_SVG}</button>
          </div>` : `
          <button type="button" class="at-add" onclick="tplStep(${jsArg(p.id)}, 1)" aria-label="Agregar ${esc(prodName(p))} a tu bolsa"><span>Agregar a la bolsa</span></button>`}
        </div>
      </article>`;
    }).join('') : tplEmpty();
    this.close();
  },
  /** Cierre: visita, horario, entrega y pagos, y el nombre de la tienda en grande. */
  close() {
    const cfg = storeData.config;
    let box = $('atClose');
    if (!box) {
      box = document.createElement('section');
      box.id = 'atClose';
      box.className = 'at-close';
      $('catalogGridSection').after(box);
    }
    const phone = normalizeWhatsapp(cfg.whatsapp);
    const h = storeHorario(cfg);
    const ent = storeEntrega(cfg);
    const pays = payMethods(cfg);
    const loc = storeLocation(cfg);
    const place = locationLabel(cfg, { full: true });
    const col = (title, body) => `<div class="at-close-col"><h3>${title}</h3>${body}</div>`;
    const cols = [];
    if (h.activo) cols.push(col('Horario', `${openStatusPill(cfg, 'at-open')}<ul class="at-hours">${h.dias.map((d, i) => `<li><span>${DIAS[i]}</span><span class="at-num">${d.cerrado ? 'Cerrado' : `${fmtHora(d.abre)} – ${fmtHora(d.cierra)}`}</span></li>`).join('')}</ul>`));
    if (ent) {
      const parts = [];
      if (ent.recojo) parts.push('Recojo en tienda');
      if (ent.delivery) parts.push(`Delivery ${ent.costo ? formatPEN(ent.costo) : 'gratis'}${ent.costo && ent.gratisDesde ? `, gratis desde ${formatPEN(ent.gratisDesde)}` : ''}`);
      cols.push(col('Entrega', `<p>${esc(parts.join('. '))}.</p>${ent.delivery && ent.zonas ? `<p class="at-soft">${esc(ent.zonas)}</p>` : ''}`));
    }
    if (pays.length) cols.push(col('Pagos', `<p>${esc(pays.map((m) => PAGO_LABEL[m]).join(', '))}</p>`));
    if (place || (loc && loc.direccion)) cols.push(col('Dónde', `${loc && loc.direccion ? `<p>${esc(loc.direccion)}</p>` : ''}${place ? `<p class="at-soft">${esc(place)}</p>` : ''}<a class="at-link" href="${esc(mapsUrl(cfg))}" target="_blank" rel="noopener">Cómo llegar</a>`));
    box.innerHTML = `
      <div class="at-close-wrap">
        <div class="at-close-head">
          <h2 class="at-close-title">Pide por WhatsApp, te respondemos en persona</h2>
          ${phone ? `<a class="at-btn at-btn-light" href="https://wa.me/${phone}" target="_blank" rel="noopener">Escribir a ${esc(cfg.nombre)}</a>` : ''}
        </div>
        ${cols.length ? `<div class="at-close-grid at-cols-${cols.length}">${cols.join('')}</div>` : ''}
        <p class="at-close-word" aria-hidden="true">${esc(cfg.nombre)}</p>
      </div>`;
    atFitWord();
  }
};


/* =============================================================================
   ARCO · basada en el diseño "Magnata" de Google Stitch
   Portada a pantalla completa: fondo con hojas, un arco, una figura sin fondo y el
   NOMBRE DE LA TIENDA en letra grande. El nombre se ajusta solo para no tocar la figura:
   se lee la silueta (la transparencia de la imagen) fila por fila y se busca el tamaño
   más grande que cabe a su izquierda. El catálogo aparece al bajar.
   ========================================================================== */
const AC_FIG = '/assets/img/arco-figura.webp';
const AC_NAME = '#7a3a17';
let acScroll = null;
let acResize = null;
let acProfile = null; // { src, rows: [borde izquierdo (0..1) por fila, o null] }

/** Color del nombre: el de la tienda si se lee sobre el fondo durazno; si no, el café de la referencia. */
function acColor(cfg) {
  const c = hexToRgb(cfg && cfg.colorPrimario);
  const wall = hexToRgb('#fbe9dc');
  const r = (a, b) => { const x = luminance(a) + 0.05, y = luminance(b) + 0.05; return Math.max(x, y) / Math.min(x, y); };
  document.body.style.setProperty('--ac-name', c && r(c, wall) >= 3 ? rgbCss(c) : rgbCss(hexToRgb(AC_NAME)));
}

function acStop() {
  if (acScroll) window.removeEventListener('scroll', acScroll);
  if (acResize) window.removeEventListener('resize', acResize);
  acScroll = acResize = null;
  document.body.classList.remove('ac-scrolled', 'ac-all');
}

/** Borde izquierdo de la figura en cada fila (lee la transparencia de la imagen). */
function acReadProfile(img) {
  if (acProfile && acProfile.src === img.currentSrc) return acProfile;
  const cols = 80, rows = 120;
  const c = document.createElement('canvas');
  c.width = cols; c.height = rows;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(img, 0, 0, cols, rows);
  let d;
  try { d = g.getImageData(0, 0, cols, rows).data; } catch (e) { return null; }
  const out = [];
  for (let y = 0; y < rows; y++) {
    let left = null;
    for (let x = 0; x < cols; x++) if (d[(y * cols + x) * 4 + 3] > 40) { left = x / cols; break; }
    out.push(left);
  }
  acProfile = { src: img.currentSrc, rows: out };
  return acProfile;
}

/** Ajusta el tamaño del nombre para que quepa a la izquierda de la figura, sin tocarla. */
function acFit() {
  const hero = $('acHero');
  const name = hero && hero.querySelector('.ac-name');
  const fig = hero && hero.querySelector('.ac-fig');
  if (!hero || !name) return;
  const H = hero.clientHeight, W = hero.clientWidth;
  const hr = hero.getBoundingClientRect();
  const phone = H > W * 1.05; // pantallas verticales (celular, tablet de pie)
  const pad = Math.max(20, W * 0.05);
  const gap = Math.max(16, W * 0.02);
  const prof = fig && fig.complete && fig.naturalWidth ? acReadProfile(fig) : null;
  const fr = fig && fig.isConnected ? fig.getBoundingClientRect() : null;
  // Hasta dónde puede llegar el texto (borde izquierdo de la figura entre dos alturas)
  const arch = hero.querySelector('.ac-arch');
  const ar = arch ? arch.getBoundingClientRect() : null;
  const limit = (top, bottom) => {
    let m = W - pad;
    // el arco tampoco se toca (su borde izquierdo, donde el texto cae a su altura)
    if (ar && bottom + gap > ar.top - hr.top + ar.width * 0.3) m = Math.min(m, ar.left - hr.left - gap);
    if (!prof || !fr) return m;
    prof.rows.forEach((x, i) => {
      if (x === null) return;
      const y = fr.top - hr.top + (i + 0.5) * fr.height / prof.rows.length;
      if (y >= top - gap && y <= bottom + gap) m = Math.min(m, fr.left - hr.left + x * fr.width - gap);
    });
    return m;
  };
  const center = H * (phone ? 0.27 : 0.4);
  const maxSize = Math.min(H * (phone ? 0.15 : 0.27), W * (phone ? 0.21 : 0.16));
  let best = null;
  // Primero busca un tamaño que deje el nombre en 2 líneas como máximo; si no hay, acepta más líneas.
  const lh = (size) => size * (parseFloat(getComputedStyle(name).lineHeight) / parseFloat(getComputedStyle(name).fontSize) || 1);
  for (const maxLines of [2, 9]) {
  for (let size = maxSize; size >= (maxLines === 2 ? Math.max(28, maxSize * 0.42) : 28); size *= 0.94) {
    name.style.fontSize = `${size.toFixed(1)}px`;
    name.style.maxWidth = `${W - 2 * pad}px`;
    let h = name.offsetHeight;
    let room = limit(center - h / 2, center + h / 2) - pad;
    name.style.maxWidth = `${Math.max(60, room)}px`;
    h = name.offsetHeight;
    room = limit(center - h / 2, center + h / 2) - pad;
    const wordsFit = name.scrollWidth <= name.clientWidth + 1;
    if (wordsFit && name.offsetWidth <= room + 1 && h <= H * (phone ? 0.34 : 0.46) && h <= lh(size) * maxLines + 2) { best = size; break; }
  }
  if (best) break;
  }
  if (!best) { name.style.fontSize = '28px'; name.style.maxWidth = `${W - 2 * pad}px`; }
  name.style.left = `${pad}px`;
  // En PC las hojas del fondo empiezan a media altura: el nombre no baja de ~53 % para no pisarlas
  const top = center - name.offsetHeight / 2;
  name.style.top = `${Math.max(phone ? 96 : 110, phone ? top : Math.min(top, H * 0.53 - name.offsetHeight))}px`;
  name.classList.add('is-fit');
}


/** Datos de "La marca" (Arco, Órbita): foto de portada, título, texto y cómo comprar. */
function tplBrandInfo(cfg) {
  const foto = storePortadas(cfg)[0];
  const p = (cfg.redes && cfg.redes.portada) || {};
  const titulo = String(p.titulo || '').trim() || cfg.slogan || cfg.nombre;
  const texto = String(p.texto || '').trim();
  const phone = normalizeWhatsapp(cfg.whatsapp);
  const pays = payMethods(cfg);
  const ent = storeEntrega(cfg);
  const place = locationLabel(cfg, { full: true });
  const datos = [];
  const st = openStatus(cfg);
  if (st) datos.push(['Horario', st.text]);
  if (ent) datos.push(['Entrega', [ent.recojo ? 'Recojo en tienda' : '', ent.delivery ? `Delivery ${ent.costo ? formatPEN(ent.costo) : 'gratis'}` : ''].filter(Boolean).join(' · ')]);
  if (pays.length) datos.push(['Pagos', pays.map((m) => PAGO_LABEL[m]).join(' · ')]);
  if (place) datos.push(['Dónde', place]);
  return { foto, titulo, texto, phone, datos };
}

const TplArco = {
  hero(cfg) {
    const fig = tplFigura(cfg, 'arco') || AC_FIG;
    $('heroContainer').innerHTML = `
      <section id="acHero" class="ac-hero" aria-label="${esc(cfg.nombre)}">
        <div class="ac-wall" aria-hidden="true"></div>
        <div class="ac-arch" aria-hidden="true"></div>
        <img class="ac-fig" src="${esc(fig)}" alt="" decoding="async" fetchpriority="high" draggable="false">
        <h1 class="ac-name">${esc(cfg.nombre)}</h1>
      </section>`;
    const img = $('acHero').querySelector('.ac-fig');
    acProfile = null;
    const fit = () => requestAnimationFrame(acFit);
    if (img.complete) fit();
    else {
      img.addEventListener('load', fit, { once: true });
      img.addEventListener('error', () => { img.remove(); fit(); }, { once: true });
    }
    if (document.fonts && document.fonts.load) document.fonts.load("600 100px 'Cormorant'").then(fit).catch(() => {});
    acStop();
    acResize = () => fit();
    acScroll = () => document.body.classList.toggle('ac-scrolled', window.scrollY > window.innerHeight * 0.6);
    window.addEventListener('resize', acResize, { passive: true });
    window.addEventListener('scroll', acScroll, { passive: true });
    acScroll();
    this.nav();
  },
  /** Menú de la portada: Colección y La marca (como en el diseño de Stitch). */
  nav() {
    if ($('acNav')) return;
    const nav = document.createElement('nav');
    nav.id = 'acNav';
    nav.className = 'ac-nav';
    nav.setAttribute('aria-label', 'Secciones');
    nav.innerHTML = '<a href="#catalogGridSection">Colección</a><a href="#acBrand">La marca</a>';
    $('navBrandContainer').after(nav);
  },
  categories() {
    tplTextTabs('ac-tab', 'is-on', false);
  },
  products() {
    const list = tplFilteredProducts();
    tplSetHeading(list.length);
    if (!searchTerm && selectedCatId === 'all') $('catalogTitle').textContent = 'Colección';
    // Con pestañas visibles el título "Colección" ya va encima de ellas; no repetirlo.
    document.body.classList.toggle('ac-all', !searchTerm && selectedCatId === 'all' && !$('categorySection').classList.contains('is-hidden'));
    const grid = $('storeProductGrid');
    grid.className = 'ac-grid';
    grid.innerHTML = list.length ? list.map((p, i) => {
      const qty = cartQtyOf(p.id);
      const pct = discountPct(p);
      const desc = String(p.descripcion || '').split('\n')[0].trim();
      return `
      <article class="ac-card">
        <div class="ac-media" onclick="openTplDetail(${jsArg(p.id)})">
          ${imgTag(p, 500, 'ac-img', i)}
          ${pct ? `<span class="ac-tag">−${pct}%</span>` : ''}
          ${heartButton(p, 'ac-heart')}
        </div>
        <h3 class="ac-pname" onclick="openTplDetail(${jsArg(p.id)})">${esc(prodName(p))}</h3>
        ${desc ? `<p class="ac-pdesc">${esc(desc)}</p>` : ''}
        <p class="ac-price">${formatPEN(p.precio)} ${oldPrice(p, 'ac-old')}</p>
        ${qty ? `
        <div class="ac-step" role="group" aria-label="Cantidad de ${esc(prodName(p))}">
          <button type="button" onclick="tplStep(${jsArg(p.id)}, -1)" aria-label="Quitar uno">${MINUS_SVG}</button>
          <span>${qty} en tu bolsa</span>
          <button type="button" onclick="tplStep(${jsArg(p.id)}, 1)" aria-label="Agregar uno">${PLUS_SVG}</button>
        </div>` : `<button type="button" class="ac-add" onclick="tplStep(${jsArg(p.id)}, 1)">Añadir a la bolsa</button>`}
      </article>`;
    }).join('') : tplEmpty();
    this.brand();
  },
  /** "La marca": foto de portada de la tienda, su texto y cómo comprar. */
  brand() {
    const cfg = storeData.config;
    let box = $('acBrand');
    if (!box) {
      box = document.createElement('section');
      box.id = 'acBrand';
      box.className = 'ac-brand';
      $('catalogGridSection').after(box);
    }
    const { foto, titulo, texto, phone, datos } = tplBrandInfo(cfg);
    box.innerHTML = `
      <div class="ac-brand-wrap ${foto ? '' : 'no-photo'}">
        ${foto ? `<div class="ac-brand-photo"><img src="${esc(imgUrl(foto, 1600))}" alt="" loading="lazy" decoding="async" onerror="this.parentNode.remove()"></div>` : ''}
        <div class="ac-brand-copy">
          <h2>${esc(titulo)}</h2>
          ${texto ? `<p class="ac-brand-text">${esc(texto)}</p>` : ''}
          ${datos.length ? `<dl class="ac-facts">${datos.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>` : ''}
          ${phone ? `<a class="ac-btn" href="https://wa.me/${phone}" target="_blank" rel="noopener">Escribir por WhatsApp</a>` : ''}
        </div>
      </div>`;
  }
};


/* =============================================================================
   ÓRBITA · basada en el diseño "Magnata" (carrusel orbital de cristal)
   1) Portada: el NOMBRE de la tienda gigante y una figura sin fondo al lado.
   2) Destacados: tarjeta de cristal con hasta 4 productos; el producto entra y sale
      girando en arco, el fondo toma el color de cada producto y las cápsulas de abajo
      se agrandan con el nombre y el precio.
   3) Colección con filtros en píldora.
   ========================================================================== */
const OR_FIG = '/assets/img/orbita-figura.webp';
const OR_CREAM = '#F7F3EB';
const OR_GOLD = '#9A7A3F';
const OR_SPOTS = ['20% 25%', '75% 25%', '30% 70%', '70% 65%'];
let orList = [];
let orIdx = 0;
let orBusy = false;
let orScroll = null;
let orResize = null;
let orObs = null;
let orSize = null;

/** Color del nombre y detalles: el de la tienda si se lee sobre la crema; si no, dorado oscuro. */
function orColor(cfg) {
  const c = hexToRgb(cfg && cfg.colorPrimario);
  const cream = hexToRgb(OR_CREAM);
  const r = (a, b) => { const x = luminance(a) + 0.05, y = luminance(b) + 0.05; return Math.max(x, y) / Math.min(x, y); };
  document.body.style.setProperty('--or-gold', rgbCss(c && r(c, cream) >= 3 ? c : hexToRgb(OR_GOLD)));
}

function orStop() {
  if (orScroll) window.removeEventListener('scroll', orScroll);
  if (orResize) window.removeEventListener('resize', orResize);
  if (orObs) orObs.disconnect();
  if (orSize) orSize.disconnect();
  orScroll = orResize = orObs = orSize = null;
  orBusy = false;
  document.body.classList.remove('or-scrolled', 'or-past');
}

/** El nombre lo más grande posible sin cortar palabras (máximo 3 líneas). */
function orFitName() {
  const name = document.querySelector('#orHero .or-name');
  if (!name) return;
  const box = name.parentElement;
  const W = box.clientWidth;
  const H = $('orHero').clientHeight;
  if (W < 40 || H < 40) return; // portada oculta todavía: se mide cuando aparezca
  const phone = window.innerHeight > window.innerWidth * 1.05;
  const maxSize = Math.min(W * (phone ? 0.3 : 0.24), H * (phone ? 0.13 : 0.26), 184);
  const lh = 0.9;
  let size = maxSize;
  for (; size > 28; size *= 0.94) {
    name.style.fontSize = `${size.toFixed(1)}px`;
    if (name.scrollWidth <= name.clientWidth + 1 && name.offsetHeight <= size * lh * 3 + 4) break;
  }
  name.style.fontSize = `${Math.max(size, 28).toFixed(1)}px`;
  name.classList.add('is-fit');
}

/** Color principal de una foto de producto (ignora el fondo, que se toma de la esquina). */
function orTone(img) {
  try {
    const n = 24;
    const c = document.createElement('canvas');
    c.width = c.height = n;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(img, 0, 0, n, n);
    const d = g.getImageData(0, 0, n, n).data;
    const bg = [d[0], d[1], d[2]];
    let r = 0, gg = 0, b = 0, k = 0;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] < 128) continue;
      const dist = Math.abs(d[i] - bg[0]) + Math.abs(d[i + 1] - bg[1]) + Math.abs(d[i + 2] - bg[2]);
      if (dist < 60) continue;
      r += d[i]; gg += d[i + 1]; b += d[i + 2]; k++;
    }
    return k > 12 ? rgbHex([r, gg, b].map((v) => Math.round(v / k))) : '';
  } catch (e) { return ''; }
}

/** Fondo de color detrás del cristal (mezcla suave con la crema). */
function orAmbient(i, hex) {
  const el = document.querySelector(`#orOrbit .or-amb[data-i="${i}"]`);
  if (!el || !hexToRgb(hex)) return;
  el.style.background = `radial-gradient(circle at ${OR_SPOTS[i % 4]}, ${rgbHex(mixHex(hex, '#ffffff', 0.25))} 0%, ${hex} 42%, ${rgbHex(mixHex(hex, OR_CREAM, 0.8))} 100%)`;
}

function orSyncText() {
  const p = orList[orIdx];
  if (!p) return;
  $('orTitle').textContent = prodName(p);
  $('orDesc').textContent = String(p.descripcion || '').split('\n')[0].trim().slice(0, 160);
  const qty = cartQtyOf(p.id);
  $('orBuyLabel').textContent = qty ? `${qty} en tu bolsa · añadir otro` : 'Añadir a la bolsa';
  $('orPrice').textContent = `· ${formatPEN(p.precio)}`;
}

/** Cambia el producto del carrusel: sale abajo a la derecha, entra desde arriba a la derecha. */
function orGo(n) {
  const len = orList.length;
  if (!len) return;
  const next = ((n % len) + len) % len;
  if (next === orIdx || orBusy) return;
  const reduced = atReduced();
  orBusy = !reduced;
  const prev = orIdx;
  orIdx = next;
  const stage = $('orOrbit');
  stage.querySelectorAll('.or-amb').forEach((el) => el.classList.toggle('is-on', Number(el.dataset.i) === next));
  stage.querySelectorAll('.or-thumb').forEach((el) => {
    const on = Number(el.dataset.i) === next;
    el.classList.toggle('is-on', on);
    el.setAttribute('aria-selected', String(on));
  });
  const a = stage.querySelector(`.or-bag[data-i="${prev}"]`);
  const b = stage.querySelector(`.or-bag[data-i="${next}"]`);
  b.classList.remove('is-out', 'is-on');
  b.classList.add('is-in');
  void b.offsetWidth; // para que la entrada empiece desde arriba
  a.classList.remove('is-on');
  a.classList.add('is-out');
  b.classList.remove('is-in');
  b.classList.add('is-on');
  const text = $('orText');
  text.classList.add('is-hidden-text');
  setTimeout(() => { orSyncText(); text.classList.remove('is-hidden-text'); }, reduced ? 0 : 220);
  setTimeout(() => { a.classList.remove('is-out'); a.classList.add('is-in'); orBusy = false; }, reduced ? 0 : 660);
}

function orBuy() {
  const p = orList[orIdx];
  if (p) tplStep(p.id, 1);
}

function orDetail() {
  const p = orList[orIdx];
  if (p) openTplDetail(p.id);
}

/** Animación al aparecer en pantalla (solo una vez por elemento). */
function orReveal() {
  const els = document.querySelectorAll('.or-reveal:not(.is-in)');
  if (!('IntersectionObserver' in window) || atReduced()) { els.forEach((el) => el.classList.add('is-in')); return; }
  if (!orObs) {
    orObs = new IntersectionObserver((entries) => entries.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add('is-in'); orObs.unobserve(e.target); }
    }), { threshold: 0.12 });
  }
  els.forEach((el) => orObs.observe(el));
}

function orOrbitMarkup(cfg) {
  orList = featuredProducts(4);
  orIdx = 0;
  if (orList.length < 2) return '';
  const bags = orList.map((p, i) => `
        <div class="or-bag ${i ? 'is-in' : 'is-on'}" data-i="${i}" onclick="orDetail()">
          ${imgTag(p, 700, 'or-bag-img', i)}
        </div>`).join('');
  const thumbs = orList.map((p, i) => `
          <button type="button" class="or-thumb ${i ? '' : 'is-on'}" data-i="${i}" role="tab" aria-selected="${!i}" aria-label="${esc(prodName(p))}" onclick="orGo(${i})">
            <span class="or-thumb-img">${imgTag(p, 120, 'or-thumb-pic')}</span>
            <span class="or-thumb-meta"><span>${esc(prodName(p))}</span><span>${formatPEN(p.precio)}</span></span>
          </button>`).join('');
  return `
    <section id="orOrbit" class="or-orbit" aria-label="Destacados">
      <div class="or-ambient" aria-hidden="true">${orList.map((p, i) => `<span class="or-amb ${i ? '' : 'is-on'}" data-i="${i}"></span>`).join('')}</div>
      <div class="or-glass or-reveal">
        <div class="or-info">
          <span class="or-mini">${esc(cfg.nombre)}</span>
          <div id="orText" class="or-text">
            <h2 id="orTitle"></h2>
            <p id="orDesc"></p>
          </div>
          <div class="or-actions">
            <button type="button" class="or-buy" onclick="orBuy()"><span id="orBuyLabel">Añadir a la bolsa</span> <span id="orPrice" class="or-buy-price"></span></button>
            <button type="button" class="or-more" onclick="orDetail()">Ver detalle</button>
          </div>
          <div class="or-thumbs-row">
            <div class="or-thumbs" role="tablist" aria-label="Productos destacados">${thumbs}</div>
            <button type="button" class="or-next" onclick="orGo(orIdx + 1)" aria-label="Siguiente producto">${prSvg('right', 'h-4 w-4')}</button>
          </div>
        </div>
        <div class="or-stage">
          <span class="or-ring" aria-hidden="true"></span><span class="or-ring is-2" aria-hidden="true"></span>
          ${bags}
          <span class="or-shadow" aria-hidden="true"></span>
        </div>
      </div>
    </section>`;
}

const TplOrbita = {
  hero(cfg) {
    const fig = tplFigura(cfg, 'orbita') || OR_FIG;
    const cv = tplCover(cfg);
    $('heroContainer').innerHTML = `
      <section id="orHero" class="or-hero" aria-label="${esc(cfg.nombre)}">
        <div class="or-copy">
          <h1 class="or-name">${esc(cv.titulo)}</h1>
          ${cv.texto ? `<p class="or-slogan">${esc(cv.texto)}</p>` : ''}
        </div>
        <div class="or-figwrap"><img class="or-fig" src="${esc(fig)}" alt="" decoding="async" fetchpriority="high" draggable="false" onerror="this.remove()"></div>
      </section>
      ${orOrbitMarkup(cfg)}`;
    orStop();
    const fit = () => requestAnimationFrame(orFitName);
    fit();
    if (document.fonts && document.fonts.load) document.fonts.load("700 100px 'Fraunces'").then(fit).catch(() => {});
    // Carrusel: texto inicial, color de cada producto y deslizar con el dedo
    const orbit = $('orOrbit');
    if (orbit) {
      orSyncText();
      orbit.querySelectorAll('.or-bag img').forEach((img) => {
        const i = Number(img.closest('.or-bag').dataset.i);
        const paint = () => orAmbient(i, orTone(img) || cfg.colorPrimario);
        if (img.complete && img.naturalWidth) paint(); else img.addEventListener('load', paint, { once: true });
      });
      orList.forEach((p, i) => orAmbient(i, cfg.colorPrimario));
      const stage = orbit.querySelector('.or-stage');
      let x0 = null;
      stage.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; }, { passive: true });
      stage.addEventListener('touchend', (e) => {
        if (x0 === null) return;
        const dx = e.changedTouches[0].clientX - x0;
        x0 = null;
        if (Math.abs(dx) > 40) orGo(orIdx + (dx < 0 ? 1 : -1));
      }, { passive: true });
    }
    orResize = () => fit();
    if ('ResizeObserver' in window) { orSize = new ResizeObserver(fit); orSize.observe($('orHero')); }
    orScroll = () => {
      document.body.classList.toggle('or-scrolled', window.scrollY > 40);
      document.body.classList.toggle('or-past', window.scrollY > window.innerHeight * 0.6);
    };
    window.addEventListener('resize', orResize, { passive: true });
    window.addEventListener('scroll', orScroll, { passive: true });
    orScroll();
    this.nav();
    orReveal();
  },
  /** Menú en computadora: Destacados, Colección y La marca. */
  nav() {
    if ($('orNav')) return;
    const nav = document.createElement('nav');
    nav.id = 'orNav';
    nav.className = 'or-nav';
    nav.setAttribute('aria-label', 'Secciones');
    nav.innerHTML = `${orList.length >= 2 ? '<a href="#orOrbit">Destacados</a>' : ''}<a href="#catalogGridSection">Colección</a>`;
    $('navBrandContainer').after(nav);
  },
  categories() {
    tplTextTabs('or-pill', 'is-on', false);
  },
  products() {
    const list = tplFilteredProducts();
    tplSetHeading(list.length);
    if (!searchTerm && selectedCatId === 'all') $('catalogTitle').textContent = 'Colección';
    const grid = $('storeProductGrid');
    grid.className = 'or-grid';
    grid.innerHTML = list.length ? list.map((p, i) => {
      const qty = cartQtyOf(p.id);
      const pct = discountPct(p);
      const desc = String(p.descripcion || '').split('\n')[0].trim();
      return `
      <article class="or-card or-reveal">
        <div class="or-media" onclick="openTplDetail(${jsArg(p.id)})">
          ${imgTag(p, 600, 'or-img', i)}
          ${pct ? `<span class="or-tag">−${pct}%</span>` : ''}
          ${heartButton(p, 'or-heart')}
        </div>
        <div class="or-meta">
          <div class="min-w-0">
            <h3 class="or-pname" onclick="openTplDetail(${jsArg(p.id)})">${esc(prodName(p))}</h3>
            ${desc ? `<p class="or-pdesc">${esc(desc)}</p>` : ''}
          </div>
          <p class="or-price">${formatPEN(p.precio)}${oldPrice(p, 'or-old')}</p>
        </div>
        ${qty ? `
        <div class="or-step" role="group" aria-label="Cantidad de ${esc(prodName(p))}">
          <button type="button" onclick="tplStep(${jsArg(p.id)}, -1)" aria-label="Quitar uno">${MINUS_SVG}</button>
          <span>${qty} en tu bolsa</span>
          <button type="button" onclick="tplStep(${jsArg(p.id)}, 1)" aria-label="Agregar uno">${PLUS_SVG}</button>
        </div>` : `<button type="button" class="or-add" onclick="tplStep(${jsArg(p.id)}, 1)">Añadir a la bolsa</button>`}
      </article>`;
    }).join('') : tplEmpty();
    if ($('orOrbit')) orSyncText();
    orReveal();
  }
};


/* =============================================================================
   GRANO · cafetería / café en empaques (referencia de diseño de tienda de café)
   Papel claro con ramas de cafeto dibujadas, cabecera en cápsula verde, el nombre al
   centro y debajo un medio círculo verde con zigzag y aro dorado: encima el empaque
   (la "figura" de la tienda) y a sus pies granos de café. Tarjetas con la parte de
   arriba en arco.
   ========================================================================== */
const GR_PACK = '/assets/img/grano-empaque.webp?v=2';
let grSize = null;
let grResize = null;

function grStop() {
  if (grSize) grSize.disconnect();
  if (grResize) window.removeEventListener('resize', grResize);
  grSize = grResize = null;
}

/** El nombre en 1 o 2 líneas, lo más grande posible sin cortar palabras. */
function grFitName() {
  const name = document.querySelector('#grHero .gr-name');
  if (!name) return;
  const W = name.parentElement.clientWidth;
  if (W < 40) return; // portada oculta: se mide cuando aparezca
  const max = Math.min(W * 0.16, 96);
  let size = max;
  for (; size > 26; size *= 0.94) {
    name.style.fontSize = `${size.toFixed(1)}px`;
    if (name.scrollWidth <= name.clientWidth + 1 && name.offsetHeight <= size * 1.12 * 2 + 4) break;
  }
  name.style.fontSize = `${Math.max(size, 26).toFixed(1)}px`;
  name.classList.add('is-fit');
}


const TplGrano = {
  hero(cfg) {
    const propia = tplFigura(cfg, 'grano');
    const fig = propia || GR_PACK;
    // Granos de café: siempre con el empaque de ejemplo; con tu imagen, solo si los pides
    const beans = !propia || !!(cfg.redes && cfg.redes.granosFigura);
    const cv = tplCover(cfg, 'Ver productos');
    const intro = cv.texto;
    const phone = normalizeWhatsapp(cfg.whatsapp);
    const count = (storeData.productos || []).length;
    $('heroContainer').innerHTML = `
      <section id="grHero" class="gr-hero" aria-label="${esc(cfg.nombre)}">
        <img class="gr-rama is-l" src="/assets/img/grano-rama-1.webp" alt="" aria-hidden="true">
        <img class="gr-rama is-r" src="/assets/img/grano-rama-2.webp" alt="" aria-hidden="true">
        <div class="gr-copy">
          <h1 class="gr-name">${esc(cv.titulo)}</h1>
          ${intro ? `<p class="gr-intro">${esc(intro)}</p>` : ''}
          <div class="gr-cta">
            ${count ? `<a href="#catalogGridSection" class="gr-btn">${esc(cv.boton)} ${ARROW_SVG}</a>` : ''}
            ${phone ? `<a href="https://wa.me/${phone}" target="_blank" rel="noopener" class="gr-link">Escríbenos</a>` : ''}
          </div>
        </div>
        <div class="gr-stage${beans ? '' : ' is-solo'}">
          <div class="gr-arch" aria-hidden="true"></div>
          <img class="gr-pack" src="${esc(fig)}" alt="" decoding="async" fetchpriority="high" draggable="false" onerror="this.src='${GR_PACK}'">
          ${beans ? '<img class="gr-beans" src="/assets/img/grano-granos.webp?v=2" alt="" aria-hidden="true" decoding="async">' : ''}
        </div>
      </section>`;
    if (propia) tplTrimAlpha(document.querySelector('#grHero .gr-pack'));
    grStop();
    const fit = () => requestAnimationFrame(grFitName);
    fit();
    if (document.fonts && document.fonts.load) document.fonts.load("700 60px 'Roboto Slab'").then(fit).catch(() => {});
    if ('ResizeObserver' in window) { grSize = new ResizeObserver(fit); grSize.observe($('grHero')); }
    grResize = fit;
    window.addEventListener('resize', grResize, { passive: true });
    this.nav(cfg);
  },
  /** Menú dentro de la cápsula (en computadora). */
  nav(cfg) {
    if ($('grNav')) return;
    const phone = normalizeWhatsapp(cfg.whatsapp);
    const nav = document.createElement('nav');
    nav.id = 'grNav';
    nav.className = 'gr-nav';
    nav.setAttribute('aria-label', 'Secciones');
    nav.innerHTML = `<a href="#" onclick="scrollToTop(event)" class="is-on">Inicio</a><a href="#catalogGridSection">Productos</a>${phone ? `<a href="https://wa.me/${phone}" target="_blank" rel="noopener">Contacto</a>` : ''}`;
    $('navBrandContainer').after(nav);
  },
  categories() {
    tplTextTabs('gr-tab', 'is-on', false);
  },
  products() {
    const list = tplFilteredProducts();
    tplSetHeading(list.length);
    if (!searchTerm && selectedCatId === 'all') $('catalogTitle').textContent = 'Productos';
    const grid = $('storeProductGrid');
    grid.className = 'gr-grid';
    grid.innerHTML = list.length ? list.map((p, i) => {
      const qty = cartQtyOf(p.id);
      const pct = discountPct(p);
      const desc = String(p.descripcion || '').split('\n')[0].trim();
      return `
      <article class="gr-card">
        <div class="gr-media" onclick="openTplDetail(${jsArg(p.id)})">
          ${imgTag(p, 500, 'gr-img', i)}
          ${pct ? `<span class="gr-tag">−${pct}%</span>` : ''}
          ${heartButton(p, 'gr-heart')}
        </div>
        <div class="gr-body">
          <h3 class="gr-pname" onclick="openTplDetail(${jsArg(p.id)})">${esc(prodName(p))}</h3>
          ${desc ? `<p class="gr-pdesc">${esc(desc)}</p>` : ''}
          <p class="gr-price">${formatPEN(p.precio)} ${oldPrice(p, 'gr-old')}</p>
          ${qty ? `
          <div class="gr-step" role="group" aria-label="Cantidad de ${esc(prodName(p))}">
            <button type="button" onclick="tplStep(${jsArg(p.id)}, -1)" aria-label="Quitar uno">${MINUS_SVG}</button>
            <span>${qty} en tu pedido</span>
            <button type="button" onclick="tplStep(${jsArg(p.id)}, 1)" aria-label="Agregar uno">${PLUS_SVG}</button>
          </div>` : `<button type="button" class="gr-add" onclick="tplStep(${jsArg(p.id)}, 1)">Agregar al pedido</button>`}
        </div>
      </article>`;
    }).join('') : tplEmpty();
  }
};

/* ==================== FOCO ====================
   Para tiendas con pocos productos, en una sola pantalla: un tablero blanco sobre fondo menta,
   el nombre en grande a la derecha y una fila de tarjetas. La elegida se pone verde y más grande,
   con su descripción, precio y "Agregar al pedido". No hay más secciones abajo. */
let fcActive = '';
let fcKeys = null;
let fcResize = null;
let fcDrag = null;

function fcStop() {
  if (fcKeys) document.removeEventListener('keydown', fcKeys);
  if (fcResize) window.removeEventListener('resize', fcResize);
  fcKeys = fcResize = null;
}

/** Medidas de las tarjetas según el ancho disponible. */
function fcSizes(W) {
  const wa = Math.round(Math.min(316, Math.max(248, W * 0.27), W - 40));
  const wi = Math.round(Math.min(212, Math.max(150, W * 0.155)));
  return { wa, wi, gap: W < 640 ? 14 : 20 };
}

/**
 * Coloca las tarjetas con transform (se deslizan suave, sin volver a dibujarlas).
 * La elegida queda al centro; solo se muestran las que entran completas: las demás se desvanecen.
 */
function fcLayout(animate = true) {
  const track = $('fcTrack');
  if (!track) return;
  const cards = [...track.querySelectorAll('.fc-card')];
  const n = cards.length;
  if (!n) return;
  const side = track.clientWidth < 640 ? 16 : 40;
  const W = track.clientWidth - side * 2;
  const sz = fcSizes(W);
  const { wa, gap } = sz;
  // Si solo entra la elegida (celular), todas miden lo mismo y se deslizan como páginas
  const solo = wa + 2 * (sz.wi + gap) > W;
  const wi = solo ? wa : sz.wi;
  track.style.setProperty('--fc-wa', wa + 'px');
  track.style.setProperty('--fc-wi', wi + 'px');
  const a = Math.max(0, cards.findIndex((c) => c.dataset.id === fcActive));
  const fitsAll = wa + (n - 1) * (wi + gap) <= W;
  const k = Math.max(0, Math.floor((W - wa) / 2 / (wi + gap)));
  const half = Math.floor(n / 2);
  const still = !animate || atReduced();
  // Alto fijo: se reserva el de la tarjeta elegida más alta, así la página no sube ni baja al cambiar
  if (!animate || !track._fcH || track._fcH.wa !== wa) {
    track.classList.add('is-measuring');
    const was = cards.map((c) => c.classList.contains('is-on'));
    cards.forEach((c) => c.classList.remove('is-on'));
    const off = cards.map((c) => c.offsetHeight);
    let max = 0;
    cards.forEach((c) => { c.classList.add('is-on'); max = Math.max(max, c.offsetHeight); c.classList.remove('is-on'); });
    cards.forEach((c, i) => c.classList.toggle('is-on', was[i]));
    void track.offsetWidth;
    track.classList.remove('is-measuring');
    track._fcH = { wa, off, max };
    track.style.gridTemplateRows = max + 'px';
  }
  const H = track._fcH;
  const xOf = (o) => (solo ? o * (wa + gap) : o === 0 ? 0 : Math.sign(o) * (wa / 2 + gap + (Math.abs(o) - 1) * (wi + gap) + wi / 2));
  const put = (c, x, y) => { c.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`; };
  cards.forEach((c, i) => {
    let o = i - a;
    let x;
    let visible = true;
    const prevO = c.dataset.o === undefined ? null : Number(c.dataset.o);
    const wasVisible = prevO !== null && !c.classList.contains('is-off');
    if (fitsAll) {
      // Todas entran: fila centrada, la elegida crece en su sitio
      let left = -(wa + (n - 1) * (wi + gap)) / 2;
      for (let j = 0; j < i; j++) left += (j === a ? wa : wi) + gap;
      x = left + (i === a ? wa : wi) / 2;
    } else {
      // Carrusel circular: la elegida al centro y a cada lado las que entran completas
      o = ((o % n) + n) % n;
      if (o > half) o -= n;
      // Con cantidad par, la tarjeta del extremo opuesto sigue del lado en que estaba
      if (n % 2 === 0 && o === half && prevO !== null && prevO < 0) o = -half;
      x = xOf(o);
      visible = Math.abs(o) <= k;
    }
    const y = i === a ? 0 : Math.max(0, (H.max - (H.off[i] || 0)) / 2);
    c.dataset.o = o;
    if (still) {
      c.style.transition = 'none';
      put(c, x, y);
    } else if (!fitsAll && visible && !wasVisible) {
      // Entra: aparece desde afuera de su lado y se desliza (nunca encima de otra)
      c.style.transition = 'none';
      const dir = Math.sign(o) || Math.sign(prevO || 1);
      put(c, xOf(dir * (Math.abs(o) + 1)), y);
      c.classList.add('is-off');
      void c.offsetWidth;
      c.style.transition = '';
      put(c, x, y);
    } else if (!fitsAll && !visible && wasVisible && Math.abs(o - prevO) > 1) {
      // Sale por un extremo: se va hacia afuera de su lado mientras se desvanece
      put(c, xOf(Math.sign(prevO) * (Math.abs(prevO) + 1)), y);
    } else if (!visible && !wasVisible) {
      c.style.transition = 'none';
      put(c, x, y);
    } else {
      put(c, x, y);
    }
    c.classList.toggle('is-on', i === a);
    c.classList.toggle('is-off', !visible);
    c.setAttribute('aria-current', i === a ? 'true' : 'false');
    c.setAttribute('aria-hidden', visible ? 'false' : 'true');
    c.tabIndex = visible && i !== a ? 0 : -1;
    if (c.style.transition === 'none') { void c.offsetWidth; c.style.transition = ''; }
  });
  const arrows = $('fcArrows');
  if (arrows) {
    arrows.hidden = n < 2;
    arrows.style.setProperty('--fc-arrow-x', (wa / 2) + 'px');
    arrows.style.setProperty('--fc-arrow-y', ((wa - 40) / 2) + 'px');
  }
  const dots = $('fcDots');
  if (dots) {
    const show = !fitsAll && n > 1;
    dots.hidden = !show;
    if (show) {
      dots.innerHTML = n <= 12
        ? cards.map((c, i) => `<button type="button" class="fc-dot${i === a ? ' is-on' : ''}" onclick="fcGo(${jsArg(c.dataset.id)})" aria-label="Producto ${i + 1} de ${n}"${i === a ? ' aria-current="true"' : ''}></button>`).join('')
        : `<span class="fc-count">${a + 1} / ${n}</span>`;
    }
  }
}

function fcGo(id) {
  if (!id || id === fcActive) return;
  fcActive = id;
  fcLayout(true);
}

function fcMove(d) {
  const cards = [...document.querySelectorAll('#fcTrack .fc-card')];
  if (cards.length < 2) return;
  const i = Math.max(0, cards.findIndex((c) => c.dataset.id === fcActive));
  fcGo(cards[(i + d + cards.length) % cards.length].dataset.id);
}

/** Deslizar con el dedo (o arrastrar) para pasar de producto. */
function fcSwipeInit(track) {
  track.addEventListener('pointerdown', (e) => { fcDrag = { x: e.clientX, y: e.clientY, moved: false }; });
  track.addEventListener('pointermove', (e) => {
    if (!fcDrag || fcDrag.moved) return;
    const dx = e.clientX - fcDrag.x;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(e.clientY - fcDrag.y)) { fcDrag.moved = true; fcMove(dx < 0 ? 1 : -1); }
  });
  const end = () => { if (fcDrag && !fcDrag.moved) fcDrag = null; };
  track.addEventListener('pointerup', end);
  track.addEventListener('pointercancel', () => { fcDrag = null; });
  // Si fue un deslizamiento, que no cuente como toque en una tarjeta
  track.addEventListener('click', (e) => { if (fcDrag && fcDrag.moved) { e.stopPropagation(); e.preventDefault(); } fcDrag = null; }, true);
}

const FC_PREV = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const FC_NEXT = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';

function fcCta(p) {
  const qty = cartQtyOf(p.id);
  const name = esc(prodName(p));
  return qty ? `
    <div class="fc-step" role="group" aria-label="Cantidad de ${name}">
      <button type="button" onclick="tplStep(${jsArg(p.id)}, -1)" aria-label="Quitar uno">${MINUS_SVG}</button>
      <span>${qty} en tu pedido</span>
      <button type="button" onclick="tplStep(${jsArg(p.id)}, 1)" aria-label="Agregar uno">${PLUS_SVG}</button>
    </div>` : `<button type="button" class="fc-add" onclick="tplStep(${jsArg(p.id)}, 1)">Agregar al pedido</button>`;
}

const TplFoco = {
  hero(cfg) {
    const p = (cfg.redes && cfg.redes.portada) || {};
    const title = String(p.titulo || '').trim() || cfg.nombre;
    const intro = String(p.texto || '').trim() || cfg.slogan || '';
    const phone = normalizeWhatsapp(cfg.whatsapp);
    $('heroContainer').innerHTML = `
      <section id="fcHero" class="fc-board" aria-label="${esc(cfg.nombre)}">
        <span class="fc-circle" aria-hidden="true"></span>
        <div class="fc-top">
          <div class="fc-side">
            <div id="fcCats" class="fc-cats" role="group" aria-label="Categorías"></div>
          </div>
          <div class="fc-head">
            <h1 class="fc-name">${esc(title)}</h1>
            ${intro ? `<p class="fc-intro">${esc(intro)}</p>` : ''}
            ${phone ? `<a href="https://wa.me/${phone}" target="_blank" rel="noopener" class="fc-link">Escríbenos por WhatsApp</a>` : ''}
          </div>
        </div>
        <div class="fc-stage">
          <div id="fcTrack" class="fc-track" role="list" aria-label="Productos"></div>
          <div id="fcArrows" class="fc-arrows" hidden>
            <button type="button" class="fc-arrow is-prev" onclick="fcMove(-1)" aria-label="Producto anterior">${FC_PREV}</button>
            <button type="button" class="fc-arrow is-next" onclick="fcMove(1)" aria-label="Producto siguiente">${FC_NEXT}</button>
          </div>
        </div>
        <div id="fcDots" class="fc-dots" hidden></div>
      </section>`;
    fcStop();
    fcKeys = (e) => {
      if (e.altKey || e.ctrlKey || e.metaKey || /INPUT|TEXTAREA|SELECT/.test((e.target && e.target.tagName) || '')) return;
      if (document.querySelector('.modal-backdrop:not(.is-hidden)')) return;
      if (e.key === 'ArrowRight') { e.preventDefault(); fcMove(1); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); fcMove(-1); }
    };
    document.addEventListener('keydown', fcKeys);
    let raf = 0;
    fcResize = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => fcLayout(false)); };
    window.addEventListener('resize', fcResize);
    fcSwipeInit($('fcTrack'));
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => fcLayout(false));
    this.nav(cfg);
  },
  nav(cfg) {
    const phone = normalizeWhatsapp(cfg.whatsapp);
    const nav = document.createElement('nav');
    nav.id = 'fcNav';
    nav.className = 'fc-nav';
    nav.setAttribute('aria-label', 'Secciones');
    nav.innerHTML = `<a href="#fcHero" class="is-on">Productos</a>${phone ? `<a href="https://wa.me/${phone}" target="_blank" rel="noopener">Contacto</a>` : ''}`;
    $('navBrandContainer').after(nav);
  },
  categories() {
    show('categorySection', false);
    const box = $('fcCats');
    if (!box) return;
    const items = tplCategoryItems();
    box.innerHTML = items.length > 1 ? items.map((c) => `<button type="button" onclick="filterByCategory(${jsArg(c.id)})" aria-pressed="${selectedCatId === c.id}" class="fc-cat">${esc(c.name)}</button>`).join('') : '';
  },
  products() {
    const track = $('fcTrack');
    if (!track) return;
    const list = tplFilteredProducts();
    const sig = list.map((p) => p.id).join('|');
    // Solo cambió el pedido: se actualiza el botón, sin volver a dibujar ni mover nada
    if (list.length && track.dataset.sig === sig) {
      list.forEach((p) => {
        const box = track.querySelector(`.fc-card[data-id="${CSS.escape(String(p.id))}"] .fc-cta`);
        if (box) box.innerHTML = fcCta(p);
      });
      return;
    }
    track.dataset.sig = sig;
    track._fcH = null;
    // Al inicio la elegida va al medio, para que se vean tarjetas a ambos lados (como en una vitrina)
    if (!list.some((p) => p.id === fcActive)) fcActive = (list[Math.floor((list.length - 1) / 2)] || {}).id || '';
    track.innerHTML = list.length ? list.map((p, i) => {
      const name = esc(prodName(p));
      const pct = discountPct(p);
      const desc = String(p.descripcion || '').trim();
      return `
      <article class="fc-card" data-id="${esc(p.id)}" role="listitem" aria-label="${name}" style="--fc-i:${i}"
        onclick="fcGo(${jsArg(p.id)})" onkeydown="if (event.target === this && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); fcGo(${jsArg(p.id)}); }">
        <div class="fc-media" onclick="if (this.parentNode.classList.contains('is-on')) openTplDetail(${jsArg(p.id)})">
          ${imgTag(p, 700, 'fc-img', i)}
          ${pct ? `<span class="fc-tag">−${pct}%</span>` : ''}
        </div>
        <div class="fc-body">
          <h3 class="fc-pname">${name}</h3>
          <p class="fc-price"><span>${formatPEN(p.precio)}</span>${oldPrice(p, 'fc-old')}</p>
          <div class="fc-extra"><div class="fc-extra-in">
            ${desc ? `<p class="fc-pdesc">${esc(desc)}</p>` : ''}
            <div class="fc-cta">${fcCta(p)}</div>
            <button type="button" class="fc-more" onclick="openTplDetail(${jsArg(p.id)})">Ver detalle</button>
          </div></div>
        </div>
      </article>`;
    }).join('') : `<div class="fc-empty">${tplEmpty()}</div>`;
    track.classList.toggle('is-empty', !list.length);
    track.querySelectorAll('.fc-card').forEach((c) => { delete c.dataset.o; });
    fcLayout(false);
    if (!list.length) { const ar = $('fcArrows'); if (ar) ar.hidden = true; const d = $('fcDots'); if (d) d.hidden = true; }
  }
};

/* ==================== GIRO (premium) ====================
   Un producto a la vez, en grande: a la izquierda la foto sobre un color suave que cambia,
   a la derecha el nombre, precio y "Agregar al pedido". En la unión, miniaturas redondas.
   Al cambiar, la foto sale girando hacia arriba (o abajo) y entra la siguiente girando. */
const GI_TINTS = ['#E9DCCB', '#D3DBE0', '#DECAB8', '#D7DDCD', '#E7D5D2', '#D8D3E2', '#E6DEC4'];
let giActive = '';
let giKeys = null;
let giDrag = null;

function giStop() {
  if (giKeys) document.removeEventListener('keydown', giKeys);
  giKeys = null;
  const b = $('giHero');
  if (giWheel && b) b.removeEventListener('wheel', giWheel);
  giWheel = null;
}

const giPad = (n) => String(n).padStart(2, '0');
let giWheel = null;
let giWheelAt = 0;
let giWheelSum = 0;
let giWheelLast = 0;

/** ¿Se puede pasar al producto siguiente (1) o anterior (-1)? */
function giCanMove(d) {
  const photos = [...document.querySelectorAll('#giHero .gi-photo')];
  if (photos.length < 2) return false;
  const i = photos.findIndex((x) => x.dataset.id === giActive);
  return d > 0 ? i < photos.length - 1 : i > 0;
}

function giInView() {
  const b = $('giHero');
  if (!b) return false;
  const r = b.getBoundingClientRect();
  const vh = window.innerHeight;
  return r.top < vh * 0.5 && r.bottom > vh * 0.5;
}

/** Foto con fondo transparente (PNG/WebP recortado): se muestra sin tarjeta blanca. */
function giCheckCut(img) {
  try {
    const c = document.createElement('canvas');
    c.width = 24; c.height = 24;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(img, 0, 0, 24, 24);
    const d = g.getImageData(0, 0, 24, 24).data;
    let clear = 0;
    let white = 0;
    let edge = 0;
    // Bordes: si varios píxeles son transparentes, la foto está recortada;
    // si casi todo el borde es blanco, el blanco se funde con el color de atrás
    for (let y = 0; y < 24; y++) for (let x = 0; x < 24; x++) {
      if (x > 1 && x < 22 && y > 1 && y < 22) continue;
      const k = (y * 24 + x) * 4;
      edge++;
      if (d[k + 3] < 200) clear++;
      else if (d[k] > 242 && d[k + 1] > 242 && d[k + 2] > 242) white++;
    }
    const fig = img.closest('.gi-photo');
    if (!fig) return;
    fig.classList.toggle('is-cut', clear >= 12);
    fig.classList.toggle('is-white', clear < 12 && white >= edge * 0.85);
  } catch (e) { /* imagen de otro sitio: se deja la tarjeta normal */ }
}

/** Muestra el producto `id`. dir: 1 = siguiente (entra desde abajo), -1 = anterior (desde arriba). */
function giGo(id, dir) {
  const board = $('giHero');
  if (!board) return;
  const photos = [...board.querySelectorAll('.gi-photo')];
  const texts = [...board.querySelectorAll('.gi-text')];
  const thumbs = [...board.querySelectorAll('.gi-thumb')];
  const n = photos.length;
  if (!n) return;
  const to = Math.max(0, photos.findIndex((x) => x.dataset.id === String(id)));
  const from = photos.findIndex((x) => x.classList.contains('is-on'));
  if (to === from) return;
  giActive = photos[to].dataset.id;
  const d = dir || (from < 0 || to > from ? 1 : -1);
  board.style.setProperty('--gi-out', String(-d));
  // La que entra empieza del lado contrario, sin animación; luego se suelta
  const enter = [photos[to], texts[to]];
  enter.forEach((el) => { el.classList.add('is-pre'); el.style.setProperty('--gi-p', String(d)); });
  void board.offsetWidth;
  enter.forEach((el) => { el.classList.remove('is-pre'); el.style.removeProperty('--gi-p'); });
  photos.forEach((el, i) => { const on = i === to; el.classList.toggle('is-on', on); el.setAttribute('aria-hidden', String(!on)); });
  texts.forEach((el, i) => {
    const on = i === to;
    el.classList.toggle('is-on', on);
    el.setAttribute('aria-hidden', String(!on));
    el.inert = !on;
  });
  // Solo 6 miniaturas a la vista (4 en celular); al avanzar se van reemplazando en orden
  const win = window.matchMedia('(min-width: 900px)').matches ? 6 : 4;
  const start = Math.max(0, Math.min(to - Math.floor(win / 2) + 1, n - win));
  thumbs.forEach((el, i) => {
    const on = i === to;
    el.classList.toggle('is-on', on);
    el.hidden = i < start || i >= start + win;
    if (on) el.setAttribute('aria-current', 'true'); else el.removeAttribute('aria-current');
  });
  const stage = $('giStage');
  if (stage) stage.style.setProperty('--gi-tint', GI_TINTS[to % GI_TINTS.length]);
  // La miniatura elegida siempre a la vista dentro de su columna (sin mover la página)
  const rail = $('giRail');
  const t = thumbs[to];
  if (rail && t) {
    if (rail.scrollHeight > rail.clientHeight + 2) rail.scrollTo({ top: t.offsetTop - (rail.clientHeight - t.offsetHeight) / 2, behavior: from < 0 ? 'auto' : 'smooth' });
    if (rail.scrollWidth > rail.clientWidth + 2) rail.scrollTo({ left: t.offsetLeft - (rail.clientWidth - t.offsetWidth) / 2, behavior: from < 0 ? 'auto' : 'smooth' });
  }
}

function giMove(k) {
  const photos = [...document.querySelectorAll('#giHero .gi-photo')];
  if (photos.length < 2) return;
  const i = photos.findIndex((x) => x.classList.contains('is-on'));
  giGo(photos[(i + k + photos.length) % photos.length].dataset.id, k);
}

/** Deslizar con el dedo (o arrastrar con el mouse) para cambiar de producto. */
function giSwipeInit(el) {
  if (!el) return;
  el.addEventListener('pointerdown', (e) => { if (e.button === 0) giDrag = { x: e.clientX, y: e.clientY, moved: false }; });
  el.addEventListener('pointerup', (e) => {
    if (!giDrag) return;
    const dx = e.clientX - giDrag.x;
    const dy = e.clientY - giDrag.y;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) { giDrag.moved = true; giMove(dx < 0 ? 1 : -1); }
    setTimeout(() => { giDrag = null; }, 0);
  });
  el.addEventListener('pointercancel', () => { giDrag = null; });
  el.addEventListener('click', (e) => { if (giDrag && giDrag.moved) { e.preventDefault(); e.stopPropagation(); } }, true);
}

function giCta(p) {
  const qty = cartQtyOf(p.id);
  const name = esc(prodName(p));
  return qty ? `
    <div class="gi-step" role="group" aria-label="Cantidad de ${name}">
      <button type="button" onclick="tplStep(${jsArg(p.id)}, -1)" aria-label="Quitar uno">${MINUS_SVG}</button>
      <span>${qty} en tu pedido</span>
      <button type="button" onclick="tplStep(${jsArg(p.id)}, 1)" aria-label="Agregar uno">${PLUS_SVG}</button>
    </div>` : `<button type="button" class="gi-add" onclick="tplStep(${jsArg(p.id)}, 1)">Agregar al pedido</button>`;
}

const GI_UP = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 15l6-6 6 6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const GI_DOWN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';

/** Giro: el nombre de la tienda en blanco muy suave llenando todo el fondo, con distintas
    tipografías, tamaños y direcciones, acomodado como rompecabezas para que nada se encime. */
const GI_FONTS = [
  { f: 'Playfair Display', w: 600, i: 1 }, { f: 'Dancing Script', w: 700 }, { f: 'Jost', w: 500, up: 1 },
  { f: 'Bodoni Moda', w: 600 }, { f: 'Cormorant', w: 500, i: 1 }, { f: 'Fraunces', w: 700 },
  { f: 'Montserrat', w: 800, up: 1 }, { f: 'Roboto Slab', w: 400 }, { f: 'EB Garamond', w: 400, i: 1 },
  { f: 'Space Mono', w: 400, up: 1 },
];
const GI_SIZES = [104, 80, 64, 50, 40, 32, 26, 21, 17, 14, 12];
const GI_TURNS = [0, 0, 90, -90, 0, -7, 7, 0, 90, -90];
let giWordsTimer = 0;

function giWords(cfg) {
  const name = String((cfg && cfg.nombre) || '').trim();
  if (!name) return '';
  clearTimeout(giWordsTimer);
  giWordsTimer = setTimeout(() => giWordsFill(name), 0);
  return '<div class="tpl-words gi-words" aria-hidden="true"></div>';
}

function giWordsFill(name) {
  const box = document.querySelector('#pageBackdrop .gi-words');
  if (!box) return;
  const loads = GI_FONTS.map((s) => document.fonts.load(`${s.i ? 'italic ' : ''}${s.w} 40px "${s.f}"`).catch(() => {}));
  Promise.all(loads).then(() => {
    if (!box.isConnected) return;
    box.textContent = '';
    box.dataset.w = String(innerWidth);
    const W = box.clientWidth, H = box.clientHeight;
    if (!W || !H) return;
    const C = 6; // celda de la grilla de ocupación (px)
    const gw = Math.ceil(W / C), gh = Math.ceil(H / C);
    const occ = new Uint8Array(gw * gh);
    let seed = 0;
    for (const ch of name) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
    const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    const free = (x, y, w, h) => {
      for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (occ[j * gw + i]) return false;
      return true;
    };
    // En pantallas anchas el tablero tapa el centro: ese espacio se marca como ocupado
    const card = document.getElementById('giHero');
    if (card && W >= 900) {
      const r = card.getBoundingClientRect();
      const x0 = Math.max(0, Math.floor(r.left / C) + 2), x1 = Math.min(gw, Math.ceil(r.right / C) - 2);
      const y0 = Math.max(0, Math.floor(r.top / C) + 2), y1 = Math.min(gh, Math.ceil(r.bottom / C) - 2);
      for (let j = y0; j < y1; j++) if (x1 > x0) occ.fill(1, j * gw + x0, j * gw + x1);
    }
    const scale = Math.min(1, Math.max(.45, W / 1500));
    const frag = document.createDocumentFragment();
    let placed = 0;
    GI_SIZES.forEach((base, si) => {
      const size = Math.max(11, Math.round(base * scale));
      const tries = 30 + si * 45;
      for (let t = 0; t < tries && placed < 600; t++) {
        const st = GI_FONTS[Math.floor(rnd() * GI_FONTS.length)];
        const turn = GI_TURNS[Math.floor(rnd() * GI_TURNS.length)];
        const el = document.createElement('span');
        el.className = 'gi-w';
        el.textContent = st.up ? name.toUpperCase() : name;
        el.style.cssText = `font:${st.i ? 'italic ' : ''}${st.w} ${size}px "${st.f}";${st.up ? 'letter-spacing:.3em;' : ''}`;
        box.appendChild(el);
        const w = el.offsetWidth, h = el.offsetHeight;
        const rad = Math.abs(turn) * Math.PI / 180;
        const bw = Math.ceil((w * Math.cos(rad) + h * Math.sin(rad)) / C) + 1;
        const bh = Math.ceil((w * Math.sin(rad) + h * Math.cos(rad)) / C) + 1;
        let ok = false;
        if (bw < gw && bh < gh) {
          for (let k = 0; k < 120 && !ok; k++) {
            const x = Math.floor(rnd() * (gw - bw)), y = Math.floor(rnd() * (gh - bh));
            if (!free(x, y, bw, bh)) continue;
            for (let j = y; j < y + bh; j++) occ.fill(1, j * gw + x, j * gw + x + bw);
            el.style.left = `${x * C + (bw * C - w) / 2}px`;
            el.style.top = `${y * C + (bh * C - h) / 2}px`;
            if (turn) el.style.transform = `rotate(${turn}deg)`;
            ok = true;
          }
        }
        box.removeChild(el);
        if (ok) { frag.appendChild(el); placed++; }
      }
    });
    box.appendChild(frag);
  });
}

addEventListener('resize', () => {
  const box = document.querySelector('#pageBackdrop .gi-words');
  if (!box || Math.abs(innerWidth - Number(box.dataset.w || 0)) < 60) return;
  clearTimeout(giWordsTimer);
  const name = storeData && storeData.config && storeData.config.nombre;
  if (name) giWordsTimer = setTimeout(() => giWordsFill(String(name).trim()), 300);
});

const TplGiro = {
  hero(cfg) {
    const p = (cfg.redes && cfg.redes.portada) || {};
    const title = String(p.titulo || '').trim() || cfg.nombre;
    const intro = String(p.texto || '').trim() || cfg.slogan || '';
    const phone = normalizeWhatsapp(cfg.whatsapp);
    $('heroContainer').innerHTML = `
      <section id="giHero" class="gi-board" aria-label="${esc(cfg.nombre)}" aria-roledescription="carrusel">
        <div id="giStage" class="gi-stage">
          <span class="gi-plate" aria-hidden="true"></span>
          <div id="giPhotos" class="gi-photos"></div>
          <span class="gi-mark" aria-hidden="true">${esc(cfg.nombre)}</span>
        </div>
        <div id="giNav" class="gi-nav">
          <button type="button" class="gi-arrow gi-prev" onclick="giMove(-1)" aria-label="Producto anterior">${GI_UP}</button>
          <div id="giRail" class="gi-rail" role="group" aria-label="Elegir producto"></div>
          <button type="button" class="gi-arrow gi-next" onclick="giMove(1)" aria-label="Producto siguiente">${GI_DOWN}</button>
        </div>
        <div class="gi-panel">
          <header class="gi-head">
            <h1 class="gi-store">${esc(title)}</h1>
            ${intro ? `<p class="gi-intro">${esc(intro)}</p>` : ''}
            <div id="giCats" class="gi-cats" role="group" aria-label="Categorías"></div>
          </header>
          <div id="giTexts" class="gi-texts" aria-live="polite"></div>
          <footer class="gi-foot">
            ${phone ? `<a href="https://wa.me/${phone}" target="_blank" rel="noopener" class="gi-wa">Escríbenos por WhatsApp</a>` : '<span></span>'}
          </footer>
        </div>
      </section>`;
    giStop();
    giKeys = (e) => {
      if (e.altKey || e.ctrlKey || e.metaKey || /INPUT|TEXTAREA|SELECT/.test((e.target && e.target.tagName) || '')) return;
      if (document.querySelector('.modal-backdrop:not(.is-hidden)')) return;
      const inside = e.target && e.target.closest && e.target.closest('#giHero');
      const down = e.key === 'ArrowDown' || e.key === 'PageDown';
      const up = e.key === 'ArrowUp' || e.key === 'PageUp';
      // ↑ ↓ también cambian de producto cuando el tablero está a la vista (en el primero/último dejan bajar la página)
      if (e.key === 'ArrowRight' || (down && (inside || giInView()) && giCanMove(1))) { e.preventDefault(); giMove(1); }
      else if (e.key === 'ArrowLeft' || (up && (inside || giInView()) && giCanMove(-1))) { e.preventDefault(); giMove(-1); }
    };
    document.addEventListener('keydown', giKeys);
    giWheel = (e) => {
      if (e.ctrlKey || Math.abs(e.deltaY) < Math.abs(e.deltaX) || Math.abs(e.deltaY) < 4) return;
      const d = e.deltaY > 0 ? 1 : -1;
      if (!giCanMove(d)) return; // en el primero o el último producto la página sigue normal
      e.preventDefault();
      const now = Date.now();
      // Rueda de mouse: cada "clic" de la rueda cambia de producto, con una pausa corta.
      // Touchpad: muchos movimientos pequeños seguidos (inercia); se suman y se espera a que se calme.
      const notch = e.deltaMode === 1 || Math.abs(e.deltaY) >= 50;
      if (now - giWheelAt < (notch ? 420 : 650)) { if (!notch) giWheelAt = now; return; }
      if (!notch) {
        if (now - giWheelLast > 250 || Math.sign(giWheelSum) !== d) giWheelSum = 0;
        giWheelLast = now;
        giWheelSum += e.deltaY;
        if (Math.abs(giWheelSum) < 30) return;
      }
      giWheelSum = 0;
      giWheelAt = now;
      giMove(d);
    };
    $('giHero').addEventListener('wheel', giWheel, { passive: false });
    giSwipeInit($('giStage'));
    giSwipeInit($('giTexts'));
  },
  categories() {
    show('categorySection', false);
    const box = $('giCats');
    if (!box) return;
    const items = tplCategoryItems();
    box.innerHTML = items.length > 1 ? items.map((c) => `<button type="button" onclick="filterByCategory(${jsArg(c.id)})" aria-pressed="${selectedCatId === c.id}" class="gi-cat">${esc(c.name)}</button>`).join('') : '';
  },
  products() {
    const board = $('giHero');
    if (!board) return;
    const list = tplFilteredProducts();
    const sig = list.map((p) => p.id).join('|');
    // Solo cambió el pedido: se actualiza el botón, sin volver a dibujar
    if (list.length && board.dataset.sig === sig) {
      list.forEach((p) => {
        const box = board.querySelector(`.gi-text[data-id="${CSS.escape(String(p.id))}"] .gi-cta`);
        if (box) box.innerHTML = giCta(p);
      });
      return;
    }
    board.dataset.sig = sig;
    const n = list.length;
    const total = giPad(n);
    $('giPhotos').innerHTML = list.map((p, i) => {
      const pct = discountPct(p);
      return `
      <figure class="gi-photo" data-id="${esc(p.id)}" aria-hidden="true" onclick="if (this.classList.contains('is-on')) openTplDetail(${jsArg(p.id)})">
        ${imgTag(p, 900, 'gi-img', i < 2 ? i : 9)}
        ${pct ? `<span class="gi-tag">−${pct}%</span>` : ''}
      </figure>`;
    }).join('');
    $('giTexts').innerHTML = n ? list.map((p, i) => {
      const desc = String(p.descripcion || '').trim();
      return `
      <article class="gi-text" data-id="${esc(p.id)}" aria-hidden="true" aria-roledescription="producto" aria-label="${i + 1} de ${n}">
        <p class="gi-count gi-l" style="--gi-k:0"><b>${giPad(i + 1)}</b><i aria-hidden="true"></i><span>${total}</span></p>
        <h2 class="gi-name gi-l" style="--gi-k:1">${esc(prodName(p))}</h2>
        <p class="gi-price gi-l" style="--gi-k:2"><span>${formatPEN(p.precio)}</span>${oldPrice(p, 'gi-old')}</p>
        ${desc ? `<p class="gi-desc gi-l" style="--gi-k:3">${esc(desc)}</p>` : ''}
        <div class="gi-actions gi-l" style="--gi-k:4">
          <div class="gi-cta">${giCta(p)}</div>
          <button type="button" class="gi-more" onclick="openTplDetail(${jsArg(p.id)})">Ver detalle</button>
        </div>
      </article>`;
    }).join('') : `<div class="gi-empty">${tplEmpty()}</div>`;
    $('giPhotos').querySelectorAll('.gi-img').forEach((img) => {
      if (img.complete && img.naturalWidth) giCheckCut(img);
      else img.addEventListener('load', () => giCheckCut(img), { once: true });
    });
    const rail = $('giRail');
    rail.innerHTML = n > 1 ? list.map((p, i) => `
      <button type="button" class="gi-thumb" data-id="${esc(p.id)}" onclick="giGo(${jsArg(p.id)})" aria-label="${esc(prodName(p))} (${i + 1} de ${n})">
        ${p.imagenes && p.imagenes[0] ? `<img src="${firstImg(p, 120)}" alt="" loading="lazy" decoding="async" onerror="fallbackImg(this)">` : `<span>${i + 1}</span>`}
      </button>`).join('') : '';
    rail.hidden = n < 2;
    $('giNav').hidden = n < 2;
    board.classList.toggle('is-empty', !n);
    if (!n) return;
    if (!list.some((p) => p.id === giActive)) giActive = list[0].id;
    // Primera vez: sin animación de entrada (ya la tiene el tablero)
    board.classList.add('is-still');
    giGo(giActive, 1);
    requestAnimationFrame(() => requestAnimationFrame(() => board.classList.remove('is-still')));
  }
};

/* ==================== DESFILE (premium) ====================
   Un producto por pantalla. Izquierda blanca: nombre del producto (con la foto 3 detrás), qué es y sus
   características, y abajo el nombre de la tienda casi transparente (con la foto 4 detrás).
   Derecha de un color vivo distinto por producto: la foto 1 (el producto completo) sobre la foto 2,
   tamaños del mismo producto arriba (100 ml, 200 ml…) y botones de precio, pedido, ubicación y WhatsApp.
   La rueda del mouse o las flechas ↑ ↓ pasan una pantalla completa. */
const DS_COLORS = ['#1D4FD8', '#F2A900', '#0EA5E9', '#E11D74', '#10B26C', '#7C3AED', '#FF5A1F', '#DC2626', '#0D9488', '#C026D3', '#65A30D', '#2563EB'];
let dsWheel = null;
let dsKeys = null;
let dsObs = null;
let dsLock = 0;
let dsGroups = [];

function dsStop() {
  if (dsWheel) window.removeEventListener('wheel', dsWheel);
  if (dsKeys) document.removeEventListener('keydown', dsKeys);
  if (dsObs) dsObs.disconnect();
  dsWheel = dsKeys = dsObs = null;
  document.documentElement.classList.remove('ds-snap');
  const m = $('dsMenu');
  if (m) m.remove();
}

/** Color vivo de cada producto: nunca se repite (después de la lista, se reparte el círculo de colores). */
function dsColor(i) {
  if (i < DS_COLORS.length) return DS_COLORS[i];
  const h = Math.round((i * 137.508 + 20) % 360);
  return `hsl(${h} 78% 46%)`;
}

const DS_QTY = /\s*[-–·,(]?\s*(\d+(?:[.,]\d+)?\s*(?:ml|cl|l|lt|lts|litros?|g|gr|grs|gramos?|kg|kilos?|oz|onzas?|unid(?:ades)?|und|uds|u|piezas?|pzas?)\.?)\)?\s*$/i;
/** "Perfume Azul 100 ml" → { base: "Perfume Azul", qty: "100 ml" } */
function dsSplitQty(name) {
  const m = String(name || '').match(DS_QTY);
  if (!m || m.index < 2) return { base: String(name || '').trim(), qty: '' };
  return { base: name.slice(0, m.index).trim(), qty: m[1].replace(/\s+/g, ' ').trim() };
}

/** Junta en una pantalla el mismo producto en distintas cantidades. */
function dsGroup(list) {
  const groups = [];
  const by = {};
  list.forEach((p) => {
    const s = dsSplitQty(prodName(p));
    const k = s.qty ? s.base.toLowerCase() : `#${p.id}`;
    if (!by[k]) { by[k] = { base: s.qty ? s.base : prodName(p), items: [], v: 0 }; groups.push(by[k]); }
    by[k].items.push({ p, qty: s.qty });
  });
  return groups;
}

/** Nombre en dos tonos: la primera palabra en color y fuerte, el resto fino. */
function dsTitle(name) {
  const s = String(name || '').trim();
  const i = s.indexOf(' ');
  return i < 0 ? `<b>${esc(s)}</b>` : `<b>${esc(s.slice(0, i))}</b> <span>${esc(s.slice(i + 1))}</span>`;
}

/** Qué es (primera línea de la descripción o la categoría) y características (lo demás). */
function dsAbout(p) {
  const lines = String(p.descripcion || '').split(/\n+/).map((x) => x.trim()).filter(Boolean);
  const cat = (storeData && (storeData.categorias || []).find((c) => c.id === p.idCat)) || null;
  if (lines.length > 1) return { what: lines[0], feats: lines.slice(1).join('\n') };
  return { what: cat ? cat.nombre : '', feats: lines[0] || '' };
}

const DS_ICON = {
  price: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8Z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><circle cx="7.5" cy="7.5" r="1.5" fill="currentColor"/></svg>',
  bag: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 8h14l-1 12H6L5 8Z M9 8V6a3 3 0 0 1 6 0v2" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/></svg>',
  pin: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21Z" fill="none" stroke="currentColor" stroke-width="1.7"/><circle cx="12" cy="9.5" r="2.4" fill="none" stroke="currentColor" stroke-width="1.7"/></svg>',
  wa: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l1.3-4A8 8 0 1 1 8.3 19L4 20Z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M9 9.5c.3 2.2 2.3 4.2 4.5 4.6l1-1.1 1.8.8-.4 1.6c-3.6.2-7.4-3.6-7.2-7.2l1.6-.4.8 1.8-1.1.9Z" fill="currentColor"/></svg>',
  share: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="6" cy="12" r="2.3" fill="none" stroke="currentColor" stroke-width="1.7"/><circle cx="17" cy="6" r="2.3" fill="none" stroke="currentColor" stroke-width="1.7"/><circle cx="17" cy="18" r="2.3" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="m8 11 7-4M8 13l7 4" stroke="currentColor" stroke-width="1.7"/></svg>',
  down: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14m-6-6 6 6 6-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  menu: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 8h14M5 12h14M5 16h9" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  close: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>'
};

function dsMapsUrl(cfg) {
  const u = storeLocation(cfg);
  const q = [u.direccion, locationLabel(cfg, { full: true })].filter(Boolean).join(', ');
  return q ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}` : '';
}

/** Compra: precio grande, un botón principal y dos íconos pequeños (WhatsApp y compartir). */
function dsSide(cfg, p) {
  const phone = normalizeWhatsapp(cfg.whatsapp);
  const qty = cartQtyOf(p.id);
  const wa = phone ? `https://wa.me/${phone}?text=${encodeURIComponent(`Hola, me interesa: ${prodName(p)} (${formatPEN(p.precio)})`)}` : '';
  const pct = discountPct(p);
  return `
    <p class="ds-price"><b>${formatPEN(p.precio)}</b>${pct ? ` <s>${formatPEN(p.precioAnterior)}</s>` : ''}</p>
    <div class="ds-buy">
      <button type="button" class="ds-add${qty ? ' is-on' : ''}" onclick="tplStep(${jsArg(p.id)}, 1)" aria-label="Agregar ${esc(prodName(p))} al pedido">${DS_ICON.bag}<span>${qty ? `${qty} en tu pedido · Agregar` : 'Agregar al pedido'}</span></button>
      ${wa ? `<a class="ds-ico" href="${esc(wa)}" target="_blank" rel="noopener" aria-label="Preguntar por WhatsApp">${DS_ICON.wa}</a>` : ''}
      <button type="button" class="ds-ico" onclick="dsShare(${jsArg(p.id)})" aria-label="Compartir">${DS_ICON.share}</button>
    </div>
    <button type="button" class="ds-more" onclick="openTplDetail(${jsArg(p.id)})">Ver detalle</button>`;
}

function dsShare(id) {
  const p = (storeData.productos || []).find((x) => x.id === id);
  const url = window.location.href.split('#')[0];
  const data = { title: p ? prodName(p) : document.title, url };
  if (navigator.share) { navigator.share(data).catch(() => {}); return; }
  if (navigator.clipboard) navigator.clipboard.writeText(url).then(() => showToast('Enlace copiado.'), () => {});
}

/** Lo que cambia al elegir otra cantidad: se dibuja por partes para no mover la pantalla. */
/* Foto con fondo blanco liso: se quita el blanco que toca los bordes (recorte automático),
   así el producto queda sobre el color sin un cuadro blanco. Solo en el navegador; la foto guardada no cambia. */
const dsCutCache = new Map();
/** Quita el fondo blanco/claro parejo de una foto (pone alfa en `d`). Devuelve el recuadro del producto,
    o null si la foto no tiene ese tipo de fondo. Es estricto con el color: la crema, el merengue o el
    bizcocho claro no se confunden con el fondo. */
function dsCutMask(d, W, H) {
  const N = W * H;
  // Color del fondo = mediana de los píxeles del borde
  const rs = [], gs = [], bs = [];
  const pick = (k) => { const i = k * 4; rs.push(d[i]); gs.push(d[i + 1]); bs.push(d[i + 2]); };
  for (let x = 0; x < W; x += 2) { pick(x); pick((H - 1) * W + x); }
  for (let y = 0; y < H; y += 2) { pick(y * W); pick(y * W + W - 1); }
  const med = (a) => a.sort((p, q) => p - q)[a.length >> 1];
  const bg = [med(rs), med(gs), med(bs)];
  // Solo fondos claros y parejos (blanco, gris claro, crema muy claro)
  if (Math.min(...bg) < 225 || Math.max(...bg) - Math.min(...bg) > 18) return null;
  const dist = new Uint8Array(N);
  for (let k = 0; k < N; k++) {
    const i = k * 4;
    dist[k] = d[i + 3] < 200 ? 0 : Math.max(Math.abs(d[i] - bg[0]), Math.abs(d[i + 1] - bg[1]), Math.abs(d[i + 2] - bg[2]));
  }
  let edge = 0, near = 0;
  for (let x = 0; x < W; x += 3) { edge += 2; near += (dist[x] <= 10) + (dist[(H - 1) * W + x] <= 10); }
  for (let y = 0; y < H; y += 3) { edge += 2; near += (dist[y * W] <= 10) + (dist[y * W + W - 1] <= 10); }
  if (near < edge * 0.85) return null;
  // Relleno desde los bordes: solo píxeles casi iguales al fondo (tolerancia baja),
  // así la crema, el merengue o el bizcocho claro no se borran.
  const T = 3;
  const seen = new Uint8Array(N);
  const stack = [];
  const push = (k) => { if (!seen[k] && dist[k] <= T) { seen[k] = 1; stack.push(k); } };
  for (let x = 0; x < W; x++) { push(x); push((H - 1) * W + x); }
  for (let y = 0; y < H; y++) { push(y * W); push(y * W + W - 1); }
  let removed = 0;
  while (stack.length) {
    const k = stack.pop(); removed++;
    const x = k % W;
    if (x > 0) push(k - 1);
    if (x < W - 1) push(k + 1);
    if (k >= W) push(k - W);
    if (k + W < N) push(k + W);
  }
  if (removed < N * 0.08) return null;
  // Dos pasadas finas por el contorno: se quita el ruido casi blanco de la compresión
  for (let pass = 0; pass < 2; pass++) {
    const add = [];
    for (let k = 0; k < N; k++) {
      if (seen[k] || dist[k] > 12) continue;
      const x = k % W;
      if ((x > 0 && seen[k - 1]) || (x < W - 1 && seen[k + 1]) || (k >= W && seen[k - W]) || (k + W < N && seen[k + W])) add.push(k);
    }
    add.forEach((k) => { seen[k] = 1; });
  }
  // Puntitos blancos sueltos rodeados de fondo
  for (let k = W; k < N - W; k++) {
    if (seen[k] || dist[k] > 40) continue;
    const x = k % W;
    if (x === 0 || x === W - 1) continue;
    if (seen[k - 1] + seen[k + 1] + seen[k - W] + seen[k + W] + seen[k - W - 1] + seen[k - W + 1] + seen[k + W - 1] + seen[k + W + 1] >= 6) seen[k] = 1;
  }
  // Borde suave: franja de 3 px alrededor del producto. Cada píxel se vuelve más
  // transparente cuanto más se parece al fondo, y luego se suaviza la franja para que
  // no quede un contorno blanco dentado (efecto de papel rasgado).
  const R = 3;
  const ring = new Uint8Array(N); // 0 = fondo o interior; 1..R = distancia al fondo
  let front = [];
  for (let k = 0; k < N; k++) {
    if (seen[k]) continue;
    const x = k % W;
    if ((x > 0 && seen[k - 1]) || (x < W - 1 && seen[k + 1]) || (k >= W && seen[k - W]) || (k + W < N && seen[k + W])) { ring[k] = 1; front.push(k); }
  }
  for (let r = 2; r <= R; r++) {
    const next = [];
    front.forEach((k) => {
      const x = k % W;
      const nb = [x > 0 ? k - 1 : -1, x < W - 1 ? k + 1 : -1, k >= W ? k - W : -1, k + W < N ? k + W : -1];
      nb.forEach((j) => { if (j >= 0 && !seen[j] && !ring[j]) { ring[j] = r; next.push(j); } });
    });
    front = next;
  }
  const alpha = new Float32Array(N);
  const SR = [0, 90, 60, 40];
  for (let k = 0; k < N; k++) {
    if (seen[k]) alpha[k] = 0;
    else if (ring[k]) alpha[k] = Math.min(1, Math.max(0, (dist[k] - T) / SR[ring[k]]));
    else alpha[k] = 1;
  }
  let minX = W, minY = H, maxX = -1, maxY = -1;
  for (let k = 0; k < N; k++) {
    const i = k * 4;
    if (seen[k]) { d[i + 3] = 0; continue; }
    let a = alpha[k];
    if (ring[k]) {
      // Promedio con los vecinos (3×3) para un contorno parejo; nunca más opaco que el propio
      const x = k % W;
      let sum = 0, cnt = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const xx = x + dx; const j = k + dy * W + dx;
        if (xx < 0 || xx >= W || j < 0 || j >= N) continue;
        sum += alpha[j]; cnt++;
      }
      a = Math.min(a, sum / cnt);
      // Se le quita el blanco mezclado al color del borde
      if (a > 0.02 && a < 1) for (let c = 0; c < 3; c++) d[i + c] = Math.max(0, Math.min(255, Math.round((d[i + c] - (1 - a) * bg[c]) / a)));
      d[i + 3] = Math.round(d[i + 3] * a);
    }
    if (d[i + 3] > 0) {
      const x = k % W; const y = (k - x) / W;
      if (x < minX) minX = x; if (x > maxX) maxX = x;
      if (y < minY) minY = y; if (y > maxY) maxY = y;
    }
  }
  if (maxX < 0) return null;
  return { minX, minY, maxX, maxY };
}

function dsCutout(img) {
  const src = img.currentSrc || img.src;
  const apply = (url) => { if (url && img.src !== url) img.src = url; img.classList.add('is-ready'); };
  // La misma foto en dos lugares (portada y producto) se recorta una sola vez
  if (dsCutCache.has(src)) { dsCutCache.get(src).then(apply); return; }
  let finish;
  dsCutCache.set(src, new Promise((r) => { finish = r; }));
  const done = (url) => { apply(url); finish(url || ''); };
  try {
    const W = img.naturalWidth;
    const H = img.naturalHeight;
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(img, 0, 0);
    const im = g.getImageData(0, 0, W, H);
    const d = im.data;
    const box = dsCutMask(d, W, H);
    if (!box) return done('');
    const { minX, minY, maxX, maxY } = box;
    g.putImageData(im, 0, 0);
    // Se recorta el espacio vacío para que el producto se vea grande
    const m = Math.round(Math.max(maxX - minX, maxY - minY) * 0.02);
    const cx = Math.max(0, minX - m); const cy = Math.max(0, minY - m);
    const cw = Math.min(W, maxX + m + 1) - cx; const ch = Math.min(H, maxY + m + 1) - cy;
    const c2 = document.createElement('canvas');
    c2.width = cw; c2.height = ch;
    c2.getContext('2d').drawImage(c, cx, cy, cw, ch, 0, 0, cw, ch);
    c2.toBlob((blob) => {
      if (!blob) return done('');
      done(URL.createObjectURL(blob));
    }, 'image/png');
  } catch (e) { done(''); }
}

function dsFill(slide) {
  const g = dsGroups[Number(slide.dataset.g)];
  if (!g) return;
  const cfg = storeData.config;
  const { p } = g.items[g.v];
  const imgs = p.imagenes || [];
  const about = dsAbout(p);
  const set = (sel, html) => { const el = slide.querySelector(sel); if (el) el.innerHTML = html; };
  set('.ds-bottle', imgTag(p, 900, 'ds-bimg', 0));
  const bimg = slide.querySelector('.ds-bimg');
  if (bimg) {
    if (bimg.complete && bimg.naturalWidth) dsCutout(bimg);
    else {
      bimg.addEventListener('load', () => dsCutout(bimg), { once: true });
      bimg.addEventListener('error', () => bimg.classList.add('is-ready'), { once: true });
    }
  }
  set('.ds-what', about.what ? esc(about.what) : '');
  set('.ds-feats', esc(about.feats));
  set('.ds-side', dsSide(cfg, p));
  const bg = (n) => (imgs[n] ? `url("${esc(imgUrl(imgs[n], n === 1 ? 1400 : 900))}")` : 'none');
  slide.style.setProperty('--ds-img2', bg(1));
  slide.style.setProperty('--ds-img3', bg(2));
  slide.style.setProperty('--ds-img4', bg(3));
  slide.querySelectorAll('.ds-size').forEach((b, i) => b.setAttribute('aria-pressed', String(i === g.v)));
  const tag = slide.querySelector('.ds-off');
  if (tag) { const pct = discountPct(p); tag.hidden = !pct; tag.textContent = pct ? `−${pct}%` : ''; }
  slide.dataset.id = p.id;
}

function dsPick(gi, v) {
  const g = dsGroups[gi];
  const slide = document.querySelector(`.ds-slide[data-g="${gi}"]`);
  if (!g || !slide || g.v === v) return;
  g.v = v;
  slide.classList.remove('is-swap');
  void slide.offsetWidth;
  slide.classList.add('is-swap');
  dsFill(slide);
}

/** Qué va en la primera pantalla de Desfile. La dueña lo elige en Diseño; si falta lo elegido, va el video. */
function dsCoverMode(cfg) {
  const port = (cfg.redes && cfg.redes.portada) || {};
  const m = ['video', 'figura', 'foto', 'producto'].includes(port.desfile) ? port.desfile : 'video';
  if (m === 'figura' && !tplFigura(cfg, 'desfile')) return 'video';
  if (m === 'foto' && !cfg.bannerUrl) return 'video';
  return m;
}

/** Encuadre del video en celular que eligió la dueña (lados, arriba/abajo y tamaño). */
function dsVideoPos(port) {
  const v = (port && port.videoPos) || {};
  const n = (x, min, max, def) => { const k = Number(x); return Number.isFinite(k) ? Math.min(max, Math.max(min, Math.round(k))) : def; };
  return { x: n(v.x, 0, 100, 80), y: n(v.y, 0, 100, 38), z: n(v.z, 50, 200, 100) };
}
function dsVideoPosStyle(port) {
  const p = dsVideoPos(port);
  return `--dv-x:${p.x}%;--dv-y:${p.y}%;--dv-yf:${p.y / 100};--dv-s:${Math.max(100, p.z) / 100};--dv-h:${Math.min(100, p.z)}%`;
}

/** Video de la plantilla (es el mismo para todas las tiendas: no ocupa espacio de la tienda).
    Si la persona pidió menos movimiento o ahorro de datos, se queda la imagen fija. */
function dsCoverVideo(cfg) {
  const port = (cfg.redes && cfg.redes.portada) || {};
  const own = /^\/uploads\/[a-z0-9-]+\/video_[\w.-]+\.(mp4|webm)$/.test(port.video || '') ? port.video : '';
  const calm = (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)
    || (navigator.connection && navigator.connection.saveData);
  const sources = own
    ? `<source src="${esc(own)}" type="video/${own.endsWith('.webm') ? 'webm' : 'mp4'}">`
    : `<source src="/assets/video/desfile-tela.mp4?v=2" type="video/mp4">
            <source src="/assets/video/desfile-tela.webm?v=2" type="video/webm">`;
  return `
        <div class="ds-cover-media${own ? ' is-own' : ''}${dsVideoPos(port).z < 100 ? ' is-fit' : ''}" style="${dsVideoPosStyle(port)}" aria-hidden="true">
          <video class="ds-cover-video" muted loop playsinline ${calm ? '' : 'autoplay'} preload="${calm ? 'metadata' : 'auto'}" ${own ? '' : 'poster="/assets/video/desfile-tela.webp?v=2"'} disablepictureinpicture>
            ${sources}
          </video>
          <span class="ds-cover-tint"></span>
        </div>`;
}

/** Primera pantalla: el nombre del negocio grande con un video de fondo, o una imagen grande
    (imagen sin fondo de la tienda, su foto de portada o un producto destacado sin fondo). */
function dsCover(cfg, list) {
  const port = (cfg.redes && cfg.redes.portada) || {};
  const text = String(port.texto || '').trim() || cfg.slogan || '';
  const place = locationLabel(cfg);
  const mode = dsCoverMode(cfg);
  const withImg = list.filter((p) => p.imagenes && p.imagenes[0]);
  const star = withImg.find((p) => p.destacado) || withImg[0];
  let img = '';
  if (mode === 'figura') img = `<img src="${esc(imgUrl(tplFigura(cfg, 'desfile'), 1100))}" alt="" class="ds-cover-img is-cut is-figure" fetchpriority="high" decoding="async">`;
  else if (mode === 'foto') img = `<img src="${esc(imgUrl(cfg.bannerUrl, 1600))}" alt="" class="ds-cover-img is-photo" fetchpriority="high" onerror="this.remove()">`;
  else if (mode === 'producto' && star) img = `<img src="${esc(imgUrl(star.imagenes[0], 900))}" alt="${esc(prodName(star))}" class="ds-cover-img is-cut" fetchpriority="high" decoding="async">`;
  const video = mode === 'video' || (mode === 'producto' && !star);
  return `
      <section class="ds-slide ds-cover is-in${video ? ' is-video' : ''}" style="--ds-c:${dsColor(0)}" aria-label="${esc(cfg.nombre)}">
        ${video ? dsCoverVideo(cfg) : ''}
        <div class="ds-cover-text">
          ${place ? `<p class="ds-cover-place">${esc(place)}</p>` : ''}
          <h1 class="ds-cover-name">${dsTitle(tplCover(cfg).titulo)}</h1>
          ${text ? `<p class="ds-cover-intro">${esc(text)}</p>` : ''}
        </div>
        <div class="ds-cover-art${img ? '' : ' is-empty'}" aria-hidden="${mode === 'producto' && star ? 'false' : 'true'}">
          ${video ? '' : '<span class="ds-cover-sun" aria-hidden="true"></span>'}
          ${img}
        </div>
      </section>`;
}

function dsSlides() { return [...document.querySelectorAll('.ds-slide')]; }

/** Índice de la pantalla que se ve ahora. */
function dsCurrent() {
  const s = dsSlides();
  const mid = window.innerHeight / 2;
  let best = 0;
  s.forEach((el, i) => { const r = el.getBoundingClientRect(); if (r.top <= mid) best = i; });
  return best;
}

function dsGoTo(i) {
  const s = dsSlides();
  if (!s.length) return;
  if (i >= s.length) { const f = document.querySelector('#storeContent ~ footer'); window.scrollTo({ top: f ? f.offsetTop : document.body.scrollHeight, behavior: 'smooth' }); return; }
  const k = Math.max(0, i);
  window.scrollTo({ top: s[k].getBoundingClientRect().top + window.scrollY, behavior: atReduced() ? 'auto' : 'smooth' });
}

/** Una vuelta de rueda o una flecha = una pantalla. Solo dentro de los productos. */
function dsStep(d) {
  const s = dsSlides();
  if (!s.length) return false;
  const first = s[0].getBoundingClientRect();
  const last = s[s.length - 1].getBoundingClientRect();
  if (last.bottom < window.innerHeight * 0.5 && d > 0) return false; // ya en el pie
  if (first.top > 2 && d < 0) return false;
  if (last.top < -2 && d > 0) return false; // ya bajó del último: sigue normal hasta el pie
  const now = Date.now();
  if (now < dsLock) return true;
  dsLock = now + 850;
  dsGoTo(dsCurrent() + d);
  return true;
}

function dsMenuToggle(open) {
  const m = $('dsMenu');
  if (!m) return;
  m.hidden = !open;
  document.documentElement.classList.toggle('ds-noscroll', open);
  if (open) { const b = m.querySelector('button'); if (b) b.focus(); }
}

const TplDesfile = {
  hero(cfg) {
    $('heroContainer').innerHTML = `
      <section id="dsShow" class="ds-show" aria-label="${esc(cfg.nombre)}">
        <button type="button" class="ds-cart" onclick="openCartDrawer()"><span>Mi pedido</span><b id="dsCartN">0</b></button>
        <div id="dsSlides" class="ds-slides"></div>
      </section>`;
    dsStop();
    dsWheel = (e) => {
      if (e.ctrlKey || Math.abs(e.deltaY) < 4 || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      if ($('dsMenu') && !$('dsMenu').hidden) return;
      if (document.querySelector('.modal-backdrop:not(.is-hidden)')) return;
      if (e.target && e.target.closest && e.target.closest('#cartDrawer, .modal-backdrop')) return;
      if (dsStep(e.deltaY > 0 ? 1 : -1)) e.preventDefault();
    };
    window.addEventListener('wheel', dsWheel, { passive: false });
    dsKeys = (e) => {
      if (e.altKey || e.ctrlKey || e.metaKey || /INPUT|TEXTAREA|SELECT/.test((e.target && e.target.tagName) || '')) return;
      if (document.querySelector('.modal-backdrop:not(.is-hidden)')) return;
      if (e.key === 'Escape') { dsMenuToggle(false); return; }
      const d = { ArrowDown: 1, PageDown: 1, ArrowUp: -1, PageUp: -1 }[e.key];
      if (d && dsStep(d)) e.preventDefault();
    };
    document.addEventListener('keydown', dsKeys);
  },
  categories() {
    show('categorySection', false);
    const box = $('dsMenuCats');
    if (!box) return;
    const items = tplCategoryItems();
    box.innerHTML = items.length > 1 ? items.map((c) => `<button type="button" onclick="filterByCategory(${jsArg(c.id)}); dsMenuToggle(false); dsGoTo(0)" aria-pressed="${selectedCatId === c.id}">${esc(c.name)}</button>`).join('') : '';
  },
  products() {
    const box = $('dsSlides');
    if (!box) return;
    const cfg = storeData.config;
    const list = tplFilteredProducts();
    const n = $('dsCartN');
    if (n) n.textContent = String(cartTotals().qty);
    const sig = list.map((p) => p.id).join('|');
    // Solo cambió el pedido: se actualizan los botones, sin mover nada
    if (list.length && box.dataset.sig === sig) {
      dsSlides().forEach((s) => { const g = dsGroups[Number(s.dataset.g)]; if (g) s.querySelector('.ds-side').innerHTML = dsSide(cfg, g.items[g.v].p); });
      return;
    }
    box.dataset.sig = sig;
    dsGroups = dsGroup(list);
    const total = dsGroups.length;
    box.innerHTML = total ? dsCover(cfg, list) + dsGroups.map((g, gi) => {
      return `
      <article class="ds-slide ds-p" data-g="${gi}" style="--ds-c:${dsColor(gi)}" aria-label="${esc(g.base)} (${gi + 1} de ${total})">
        <div class="ds-left">
          <div class="ds-b">
            <p class="ds-kicker"><span class="ds-count">${giPad(gi + 1)} / ${giPad(total)}</span><span class="ds-what"></span></p>
            <h2 class="ds-name">${dsTitle(g.base)}</h2>
            <p class="ds-feats"></p>
            <div class="ds-side"></div>
          </div>
        </div>
        <div class="ds-right">
          <span class="ds-off" hidden></span>
          ${g.items.length > 1 ? `<div class="ds-sizes" role="group" aria-label="Cantidad">${g.items.map((it, v) => `<button type="button" class="ds-size" onclick="dsPick(${gi}, ${v})" aria-pressed="${v === 0}">${esc(it.qty)}</button>`).join('')}</div>` : ''}
          <div class="ds-stage">
            <div class="ds-bottle"></div>
          </div>
        </div>
      </article>`;
    }).join('') : `<div class="ds-empty">${tplEmpty()}</div>`;
    dsSlides().forEach(dsFill);
    const cimg = box.querySelector('.ds-cover-img.is-cut');
    if (cimg) {
      if (cimg.complete && cimg.naturalWidth) dsCutout(cimg);
      else {
        cimg.addEventListener('load', () => dsCutout(cimg), { once: true });
        cimg.addEventListener('error', () => cimg.classList.add('is-ready'), { once: true });
      }
    }
    // Lista para saltar a un producto desde el menú
    const ml = $('dsMenuList');
    if (ml) ml.innerHTML = dsGroups.map((g, gi) => `<li><button type="button" onclick="dsMenuToggle(false); dsGoTo(${gi + 1})"><span style="background:${dsColor(gi)}"></span>${esc(g.base)}</button></li>`).join('');
    // Animación al llegar a cada pantalla
    if (dsObs) dsObs.disconnect();
    if ('IntersectionObserver' in window) {
      dsObs = new IntersectionObserver((es) => es.forEach((en) => { if (en.isIntersecting) en.target.classList.add('is-in'); }), { threshold: 0.35 });
      dsSlides().forEach((s) => dsObs.observe(s));
    } else dsSlides().forEach((s) => s.classList.add('is-in'));
    // El imán de pantallas (celular) se activa recién con los productos dibujados
    requestAnimationFrame(() => document.documentElement.classList.toggle('ds-snap', dsGroups.length > 0));
    dsFitHeight();
  }
};

/** Cada pantalla mide justo lo que se ve. En iPhone la barra de Safari crece y se achica al bajar:
 *  con una altura fija asomaba un pedazo del producto siguiente. */
let dsFitOn = false;
function dsFitHeight() {
  const set = () => {
    const h = window.innerHeight; // no visualViewport: con zoom de dedos se achica y cortaría la pantalla
    document.documentElement.style.setProperty('--ds-vh', `${h}px`);
  };
  set();
  if (dsFitOn) return;
  dsFitOn = true;
  let t = 0;
  const later = () => { cancelAnimationFrame(t); t = requestAnimationFrame(set); };
  window.addEventListener('resize', later);
  if (window.visualViewport) window.visualViewport.addEventListener('resize', later);
}

/* =============================================================================
   RELATO (premium) · la tienda se cuenta como una historia al bajar.
   Portada con video, cinta con lo que ofrece, frase que se ilumina al leer, índice que sigue
   la lectura, un capítulo por categoría con productos que se mueven (video corto) y fotos
   que cambian, una franja de su tierra y un cierre para pedir. Detalle a pantalla completa
   con galería (video + fotos). Tipografías: Cormorant (títulos) y Jost (textos).
   ========================================================================== */
let rlIO = null;          // aparición de bloques
let rlVidIO = null;       // videos de las tarjetas (solo los que se ven)
let rlOnScroll = null;
let rlOnKey = null;
let rlOnPop = null;
let rlTick = 0;
let rlSheetId = '';

const RL_VIDEO_OK = /^\/(uploads\/[a-z0-9-]+|assets\/demo\/[a-z0-9-]+)\/[\w.-]+\.(mp4|webm)$/;
const rlVideo = (p) => (p && typeof p.video === 'string' && RL_VIDEO_OK.test(p.video) ? p.video : '');
/** Nombre bonito: "PASTA DE CACAO 100g" → "Pasta de cacao 100g" (si casi todo está en mayúsculas). */
function rlName(p) {
  const t = String((p && p.nombre) || '').trim();
  const letras = t.replace(/[^A-Za-zÁÉÍÓÚÑáéíóúñ]/g, '');
  const may = letras.replace(/[^A-ZÁÉÍÓÚÑ]/g, '').length;
  if (letras.length > 3 && may / letras.length > 0.75) {
    const m = t.toLowerCase().replace(/\b(\d+)\s?(g|kg|ml|l|cl)\b/g, '$1 $2');
    return m.charAt(0).toUpperCase() + m.slice(1);
  }
  return t;
}
const rlReduced = () => atReduced() || (navigator.connection && navigator.connection.saveData);
const RL_ICON = {
  bag: '<path d="M6 8h12l-1 12H7L6 8z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>',
  wa: '<path d="M4.5 19.5l1.2-3.6A7.8 7.8 0 1 1 8.6 18.6z"/><path d="M9.3 9.2c.2 2.2 2.3 4.4 4.6 4.8l1-1.1 1.7.8-.3 1.4c-3.6.4-7.4-3.4-7-7l1.4-.3.8 1.7z"/>',
  share: '<circle cx="17.5" cy="6" r="2.2"/><circle cx="6.5" cy="12" r="2.2"/><circle cx="17.5" cy="18" r="2.2"/><path d="M8.5 11l7-4M8.5 13l7 4"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  left: '<path d="M15 5l-7 7 7 7"/>',
  right: '<path d="M9 5l7 7-7 7"/>',
  down: '<path d="M12 5v14M6 13l6 6 6-6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  ig: '<rect x="4" y="4" width="16" height="16" rx="4.5"/><circle cx="12" cy="12" r="3.6"/><circle cx="17" cy="7" r=".6" fill="currentColor"/>',
  tt: '<path d="M14 4v10.5a3.5 3.5 0 1 1-3-3.46"/><path d="M14 4c.4 2.3 1.9 3.8 4.5 4"/>',
  fb: '<path d="M14.5 8H16V4.5h-2a4 4 0 0 0-4 4V11H8v3.5h2V20h3.5v-5.5H16l.5-3.5h-3V9a1 1 0 0 1 1-1z"/>'
};
const rlSvg = (n, cls = 'rl-ic') => `<svg viewBox="0 0 24 24" class="${cls}" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${RL_ICON[n] || ''}</svg>`;

function rlStop() {
  if (rlIO) rlIO.disconnect();
  if (rlVidIO) rlVidIO.disconnect();
  if (rlOnScroll) { window.removeEventListener('scroll', rlOnScroll); window.removeEventListener('resize', rlOnScroll); }
  if (rlOnKey) document.removeEventListener('keydown', rlOnKey);
  if (rlOnPop) window.removeEventListener('popstate', rlOnPop);
  rlIO = rlVidIO = rlOnScroll = rlOnKey = rlOnPop = null;
  cancelAnimationFrame(rlTick);
  ['rlBar', 'rlSheet', 'rlDock'].forEach((id) => { const el = $(id); if (el) el.remove(); });
  document.documentElement.classList.remove('rl-lock');
  rlSheetId = '';
}

/** Nombre partido en palabras; la palabra del medio (o la segunda) va en cursiva. */
function rlTitleWords(text) {
  const w = String(text || '').trim().split(/\s+/).filter(Boolean);
  const k = w.length >= 3 ? Math.floor(w.length / 2) : w.length === 2 ? 1 : -1;
  return w.map((x, i) => `<span class="rl-w"><span style="--d:${i}">${i === k ? `<em>${esc(x)}</em>` : esc(x)}</span></span>`).join(' ');
}

/** Descripción en una línea (para la tarjeta): las líneas se unen con un punto medio. */
const rlLine = (p) => String(p.descripcion || '').split(/\n+/).map((s) => s.replace(/^[-–•✨\s]+|[✨\s]+$/g, '').trim()).filter(Boolean).join(' · ');

/** Capítulos: una categoría por capítulo, en el orden de la tienda; lo que no tiene categoría va al final. */
function rlChapters() {
  const list = tplFilteredProducts();
  const cats = (storeData.categorias || []).slice().sort((a, b) => (a.orden || 0) - (b.orden || 0));
  const out = cats.map((c) => ({ id: c.id, name: niceName(c.nombre), items: list.filter((p) => p.idCat === c.id) })).filter((c) => c.items.length);
  const rest = list.filter((p) => !out.some((c) => c.id === p.idCat));
  if (rest.length) out.push({ id: '_otros', name: out.length ? 'Más productos' : 'Nuestros productos', items: rest });
  return out;
}

/** Botón de compra: "Agregar" o el − cantidad + cuando ya está en el pedido. */
function rlBuy(p, big = false) {
  const q = cartQtyOf(p.id);
  const n = esc(rlName(p));
  if (q) {
    return `<div class="rl-step${big ? ' is-big' : ''}" role="group" aria-label="Cantidad de ${n}">
      <button type="button" onclick="event.stopPropagation(); tplStep(${jsArg(p.id)}, -1)" aria-label="Quitar uno">${rlSvg('minus')}</button>
      <output aria-live="polite">${q}</output>
      <button type="button" onclick="event.stopPropagation(); tplStep(${jsArg(p.id)}, 1)" aria-label="Agregar uno">${rlSvg('plus')}</button>
    </div>`;
  }
  return big
    ? `<button type="button" class="rl-add is-big" onclick="event.stopPropagation(); tplStep(${jsArg(p.id)}, 1)">${rlSvg('bag')}<span>Agregar al pedido</span></button>`
    : `<button type="button" class="rl-add" onclick="event.stopPropagation(); tplStep(${jsArg(p.id)}, 1)" aria-label="Agregar ${n} al pedido">${rlSvg('plus')}</button>`;
}

function rlCard(p, i, lead) {
  const imgs = p.imagenes || [];
  const pct = discountPct(p);
  const v = rlVideo(p);
  const line = rlLine(p);
  return `
    <article class="rl-card rl-rv${lead ? ' is-lead' : ''}" data-id="${esc(p.id)}" style="--i:${i % 2}">
      <button type="button" class="rl-media" onclick="rlOpen(${jsArg(p.id)})" aria-label="Ver ${esc(rlName(p))}">
        ${imgs[0] ? `<img class="rl-img" src="${esc(imgUrl(imgs[0], 900))}" alt="${esc(rlName(p))}" loading="lazy" decoding="async" onerror="fallbackImg(this)">` : '<span class="rl-nophoto">Sin foto</span>'}
        ${imgs[1] ? `<img class="rl-img2" src="${esc(imgUrl(imgs[1], 900))}" alt="" loading="lazy" decoding="async" onerror="this.remove()">` : ''}
        ${v ? `<video class="rl-vid" muted loop playsinline preload="none" disablepictureinpicture aria-hidden="true" data-src="${esc(v)}"></video>` : ''}
        ${pct ? `<span class="rl-off">−${pct}%</span>` : ''}
        ${imgs.length > 1 || v ? `<span class="rl-count">${v ? '<i class="rl-live" aria-hidden="true"></i>' : ''}${v ? 'Video · ' : ''}${imgs.length} ${imgs.length === 1 ? 'foto' : 'fotos'}</span>` : ''}
      </button>
      <div class="rl-info">
        <h3 class="rl-name"><button type="button" onclick="rlOpen(${jsArg(p.id)})">${esc(rlName(p))}</button></h3>
        ${line ? `<p class="rl-line">${esc(line)}</p>` : ''}
        <div class="rl-row">
          <p class="rl-price">${formatPEN(p.precio)}${pct ? ` <s>${formatPEN(p.precioAnterior)}</s>` : ''}</p>
          <div class="rl-buy" data-buy="${esc(p.id)}">${rlBuy(p)}</div>
        </div>
      </div>
    </article>`;
}

/** Cinta que corre: dónde está, qué hace y cómo se pide (solo datos reales de la tienda). */
function rlRibbon(cfg) {
  const place = locationLabel(cfg);
  const cats = rlChapters().map((c) => c.name);
  const items = [place && `Desde ${place}`, ...cats, normalizeWhatsapp(cfg.whatsapp) && 'Pedidos por WhatsApp'].filter(Boolean);
  if (!items.length) return '';
  const row = items.map((t) => `<span>${esc(t)}</span><i aria-hidden="true">✦</i>`).join('');
  return `<div class="rl-ribbon" aria-label="${esc(items.join(' · '))}"><div class="rl-ribbon-in" aria-hidden="true">${row}${row}</div></div>`;
}

const TplRelato = {
  hero(cfg) {
    rlStop();
    const cv = tplCover(cfg, 'Ver la carta');
    const port = (cfg.redes && cfg.redes.portada) || {};
    const vid = typeof port.video === 'string' && RL_VIDEO_OK.test(port.video) ? port.video : '';
    const fotos = storePortadas(cfg);
    const poster = fotos[0] ? esc(imgUrl(fotos[0], 1600)) : '';
    const place = locationLabel(cfg);
    const phone = normalizeWhatsapp(cfg.whatsapp);
    const logo = cfg.logoUrl ? `<img src="${esc(cfg.logoUrl)}" alt="" class="rl-logo" onerror="this.remove()">` : '';
    const band = fotos[1] || fotos[0] || '';
    const socials = socialLinks(cfg).map((s) => {
      const k = /instagram/.test(s.url) ? 'ig' : /tiktok/.test(s.url) ? 'tt' : 'fb';
      return `<a href="${esc(s.url)}" target="_blank" rel="noopener" aria-label="${esc(s.label)}">${rlSvg(k)}</a>`;
    }).join('');
    const media = vid && !rlReduced()
      ? `<video class="rl-hero-vid" autoplay muted loop playsinline preload="auto" disablepictureinpicture ${poster ? `poster="${poster}"` : ''}><source src="${esc(vid)}" type="video/${vid.endsWith('.webm') ? 'webm' : 'mp4'}"></video>`
      : poster ? `<img class="rl-hero-vid" src="${poster}" alt="" fetchpriority="high">` : '';

    // Barra de arriba: logo, nombre, índice (computadora) y pedido. Fija y fuera del contenido.
    const bar = document.createElement('header');
    bar.id = 'rlBar';
    bar.className = 'rl-bar';
    bar.innerHTML = `
      <a href="#rlTop" class="rl-brand" onclick="event.preventDefault(); window.scrollTo({ top: 0, behavior: 'smooth' })">${logo}<span>${esc(cfg.nombre)}</span></a>
      <nav class="rl-nav" id="rlNav" aria-label="Capítulos"></nav>
      <button type="button" class="rl-bag" onclick="openCartDrawer()" aria-label="Ver mi pedido">${rlSvg('bag')}<span class="rl-bag-t">Pedido</span><b id="rlBagN">0</b></button>
      <span class="rl-progress" aria-hidden="true"><i id="rlProgress"></i></span>`;
    document.body.appendChild(bar);

    $('heroContainer').innerHTML = `
      <div class="rl" id="rlTop">
        <section class="rl-hero" aria-label="${esc(cfg.nombre)}">
          <div class="rl-hero-media" id="rlHeroMedia">${media}</div>
          <div class="rl-hero-shade" aria-hidden="true"></div>
          <div class="rl-hero-in">
            ${place ? `<p class="rl-kicker rl-in" style="--d:0">${esc(place)}</p>` : ''}
            <h1 class="rl-hero-t">${rlTitleWords(cv.titulo)}</h1>
            ${cv.texto ? `<p class="rl-hero-p rl-in" style="--d:4">${esc(cv.texto)}</p>` : ''}
            <div class="rl-hero-cta rl-in" style="--d:5">
              <a href="#rlCarta" class="rl-btn" onclick="event.preventDefault(); rlGo('rlCarta')">${esc(cv.boton)}</a>
              ${phone ? `<a href="https://wa.me/${phone}" target="_blank" rel="noopener" class="rl-btn is-ghost">${rlSvg('wa')}<span>WhatsApp</span></a>` : ''}
            </div>
          </div>
          <a href="#rlCarta" class="rl-scroll" onclick="event.preventDefault(); rlGo('rlCarta')" aria-label="Bajar a la carta"><span>Desliza</span><i aria-hidden="true"></i></a>
        </section>
        ${rlRibbon(cfg)}
        ${cfg.slogan ? `
        <section class="rl-intro" aria-label="Sobre ${esc(cfg.nombre)}">
          <p class="rl-eyebrow rl-rv">${esc(cfg.nombre)}</p>
          <p class="rl-manifest" id="rlManifest">${esc(cfg.slogan).split(/\s+/).map((w) => `<span>${w}</span>`).join(' ')}</p>
          <dl class="rl-facts rl-rv" id="rlFacts"></dl>
        </section>` : ''}
        <div class="rl-index" id="rlIndexWrap"><nav class="rl-index-in" id="rlIndex" aria-label="Categorías"></nav></div>
        <div id="rlCarta" class="rl-carta"></div>
        ${band ? `
        <section class="rl-land" aria-label="${esc(place || cfg.nombre)}">
          <div class="rl-land-img" id="rlLand"><img src="${esc(imgUrl(band, 1600))}" alt="" loading="lazy" decoding="async"></div>
          <div class="rl-land-in rl-rv">
            <p class="rl-eyebrow">Hecho en casa</p>
            <h2>${place ? `Desde <em>${esc(place)}</em>` : esc(cfg.nombre)}</h2>
            ${openStatusPill(cfg, 'rl-pill')}
          </div>
        </section>` : ''}
        <section class="rl-end" aria-label="Haz tu pedido">
          <p class="rl-eyebrow rl-rv">Tu pedido</p>
          <h2 class="rl-rv">¿Se te antojó <em>algo</em>?</h2>
          <p class="rl-end-p rl-rv">Elige aquí lo que quieras y envía tu pedido por WhatsApp.</p>
          <div class="rl-end-cta rl-rv">
            <button type="button" class="rl-btn is-dark" onclick="openCartDrawer()">${rlSvg('bag')}<span>Ver mi pedido</span></button>
            ${phone ? `<a href="https://wa.me/${phone}" target="_blank" rel="noopener" class="rl-btn is-line">${rlSvg('wa')}<span>Escribir por WhatsApp</span></a>` : ''}
          </div>
          ${socials ? `<div class="rl-social rl-rv">${socials}</div>` : ''}
        </section>
      </div>`;

    const dock = document.createElement('div');
    dock.id = 'rlDock';
    dock.className = 'rl-dock';
    dock.innerHTML = `<button type="button" onclick="openCartDrawer()"><span id="rlDockT"></span><b>Ver pedido</b></button>`;
    document.body.appendChild(dock);

    // Al bajar: barra sólida, barra de progreso, frase que se ilumina, índice activo y paralaje suave
    rlOnScroll = () => {
      cancelAnimationFrame(rlTick);
      rlTick = requestAnimationFrame(rlFrame);
    };
    window.addEventListener('scroll', rlOnScroll, { passive: true });
    window.addEventListener('resize', rlOnScroll, { passive: true });
    rlOnKey = (e) => {
      if (!rlSheetId) return;
      if (e.key === 'Escape') rlClose();
      if (e.key === 'ArrowRight') rlGal(1);
      if (e.key === 'ArrowLeft') rlGal(-1);
    };
    document.addEventListener('keydown', rlOnKey);
    rlOnPop = () => { if (rlSheetId) rlClose(true); };
    window.addEventListener('popstate', rlOnPop);
    rlFrame();
  },

  categories() {
    show('categorySection', false);
  },

  products() {
    const box = $('rlCarta');
    if (!box) return;
    const chapters = rlChapters();
    const sig = chapters.map((c) => c.id + ':' + c.items.map((p) => p.id).join(',')).join('|');
    rlCartUi();
    // Solo cambió el pedido: se cambian los botones, sin volver a dibujar (los videos siguen)
    if (box.dataset.sig === sig) return;
    box.dataset.sig = sig;
    const total = chapters.reduce((n, c) => n + c.items.length, 0);
    box.innerHTML = chapters.length ? chapters.map((c, ci) => `
      <section class="rl-ch" id="rlCh${ci}" aria-labelledby="rlChT${ci}">
        <header class="rl-ch-head rl-rv">
          <span class="rl-ch-n">${giPad(ci + 1)}</span>
          <h2 class="rl-ch-t" id="rlChT${ci}">${rlTitleWords(c.name)}</h2>
          <p class="rl-ch-c">${c.items.length} ${c.items.length === 1 ? 'producto' : 'productos'}</p>
        </header>
        <div class="rl-grid${c.items.length === 1 ? ' is-one' : ''}">${c.items.map((p, i) => rlCard(p, i, i === 0 && c.items.length !== 2)).join('')}</div>
      </section>`).join('') : `<div class="rl-empty">${tplEmpty()}</div>`;

    // Índice: arriba (computadora) y cinta de capítulos (bajo la portada)
    const links = chapters.map((c, ci) => `<a href="#rlCh${ci}" data-ch="${ci}" onclick="event.preventDefault(); rlGo('rlCh${ci}')">${esc(c.name)}</a>`).join('');
    $('rlIndex').innerHTML = chapters.length > 1 ? links : '';
    $('rlIndexWrap').hidden = chapters.length < 2;
    const nav = $('rlNav');
    if (nav) nav.innerHTML = chapters.length > 1 ? links : '';
    const facts = $('rlFacts');
    if (facts) {
      const place = locationLabel(storeData.config);
      facts.innerHTML = [[total, total === 1 ? 'producto' : 'productos'], [chapters.length, chapters.length === 1 ? 'categoría' : 'categorías'], place ? [place.split(',')[0], (place.split(',')[1] || '').trim() || 'Perú'] : null]
        .filter(Boolean).map(([a, b]) => `<div><dt>${esc(String(a))}</dt><dd>${esc(b)}</dd></div>`).join('');
    }
    rlWatch();
    rlFrame();
  }
};

/** Pedido: cantidades en tarjetas, detalle, barra y botón de abajo. */
function rlCartUi() {
  const { qty, total } = cartTotals();
  const n = $('rlBagN');
  if (n) { if (n.textContent !== String(qty) && qty) { n.classList.remove('is-bump'); void n.offsetWidth; n.classList.add('is-bump'); } n.textContent = String(qty); }
  const dock = $('rlDock');
  if (dock) { dock.classList.toggle('is-on', qty > 0); const t = $('rlDockT'); if (t) t.textContent = `${qty} ${qty === 1 ? 'producto' : 'productos'} · ${formatPEN(total)}`; }
  document.querySelectorAll('.rl-buy[data-buy]').forEach((el) => {
    const p = (storeData.productos || []).find((x) => x.id === el.dataset.buy);
    if (p) el.innerHTML = rlBuy(p, el.classList.contains('is-big'));
  });
}

/** Aparición al entrar en pantalla y videos que se mueven solo cuando se ven. */
function rlWatch() {
  if (rlIO) rlIO.disconnect();
  if (rlVidIO) rlVidIO.disconnect();
  const els = document.querySelectorAll('.rl .rl-rv:not(.is-in)');
  if (!('IntersectionObserver' in window) || rlReduced()) {
    els.forEach((el) => el.classList.add('is-in'));
  } else {
    rlIO = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('is-in'); rlIO.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
    els.forEach((el) => rlIO.observe(el));
  }
  if (rlReduced() || !('IntersectionObserver' in window)) return;
  rlVidIO = new IntersectionObserver((es) => es.forEach((e) => {
    const v = e.target;
    if (e.isIntersecting && e.intersectionRatio >= 0.55) {
      if (!v.src) { v.src = v.dataset.src; v.addEventListener('playing', () => v.closest('.rl-media').classList.add('is-live'), { once: true }); }
      const pr = v.play();
      if (pr && pr.catch) pr.catch(() => {});
    } else if (!v.paused) v.pause();
  }), { threshold: [0, 0.55] });
  document.querySelectorAll('.rl-card .rl-vid').forEach((v) => rlVidIO.observe(v));
}

/** Lo que se mueve con el scroll (una vez por cuadro). */
function rlFrame() {
  const y = window.scrollY;
  const vh = window.innerHeight || 1;
  const bar = $('rlBar');
  if (bar) bar.classList.toggle('is-solid', y > vh * 0.72);
  const max = document.documentElement.scrollHeight - vh;
  const pr = $('rlProgress');
  if (pr) pr.style.transform = `scaleX(${max > 0 ? Math.min(1, y / max) : 0})`;
  if (rlReduced()) return;
  // Portada: el video baja más lento y se oscurece un poco
  const hm = $('rlHeroMedia');
  if (hm && y < vh * 1.2) hm.style.transform = `translate3d(0, ${(y * 0.32).toFixed(1)}px, 0) scale(${(1 + y / vh * 0.06).toFixed(4)})`;
  // Frase: se ilumina palabra por palabra mientras se lee
  const m = $('rlManifest');
  if (m) {
    const r = m.getBoundingClientRect();
    const k = Math.max(0, Math.min(1, (vh * 0.86 - r.top) / (r.height + vh * 0.42)));
    const words = m.children;
    const on = Math.round(k * words.length);
    for (let i = 0; i < words.length; i++) words[i].classList.toggle('is-on', i < on);
  }
  // Índice: el capítulo que se está leyendo
  const chs = document.querySelectorAll('.rl-ch');
  let cur = -1;
  chs.forEach((c, i) => { if (c.getBoundingClientRect().top < vh * 0.42) cur = i; });
  document.querySelectorAll('[data-ch]').forEach((a) => a.classList.toggle('is-on', Number(a.dataset.ch) === cur));
  const idx = $('rlIndex');
  const on = idx && idx.querySelector('.is-on');
  if (on && idx.dataset.cur !== String(cur)) { idx.dataset.cur = String(cur); idx.scrollTo({ left: on.offsetLeft - 16, behavior: 'smooth' }); }
  // Franja de su tierra: la foto se desplaza más lento que la página
  const land = $('rlLand');
  if (land) {
    const r = land.parentElement.getBoundingClientRect();
    if (r.bottom > 0 && r.top < vh) land.style.transform = `translate3d(0, ${((r.top + r.height / 2 - vh / 2) * -0.18).toFixed(1)}px, 0)`;
  }
}

function rlGo(id) {
  const el = $(id);
  if (!el) return;
  const off = ($('rlBar') ? $('rlBar').offsetHeight : 0) + ($('rlIndexWrap') && !$('rlIndexWrap').hidden ? 44 : 0);
  window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - off + 2, behavior: rlReduced() ? 'auto' : 'smooth' });
}

/* ---------- Detalle a pantalla completa ---------- */
function rlOpen(id) {
  const p = (storeData.productos || []).find((x) => x.id === id);
  if (!p) return;
  const old = $('rlSheet');
  if (old) old.remove();
  const imgs = p.imagenes || [];
  const v = rlVideo(p);
  const slides = [
    ...(v ? [`<div class="rl-slide"><video src="${esc(v)}" muted loop playsinline autoplay disablepictureinpicture ${imgs[0] ? `poster="${esc(imgUrl(imgs[0], 900))}"` : ''}></video></div>`] : []),
    ...imgs.map((u, i) => `<div class="rl-slide"><img src="${esc(imgUrl(u, 1600))}" alt="${i ? '' : esc(rlName(p))}" ${i < 2 ? '' : 'loading="lazy"'} decoding="async" onerror="this.parentElement.remove()"></div>`)
  ];
  const n = slides.length;
  const phone = normalizeWhatsapp(storeData.config.whatsapp);
  const wa = phone ? `https://wa.me/${phone}?text=${encodeURIComponent(`Hola, me interesa: ${rlName(p)} (${formatPEN(p.precio)})`)}` : '';
  const pct = discountPct(p);
  const cat = catName(p);
  const desc = String(p.descripcion || '').trim();
  const sh = document.createElement('div');
  sh.id = 'rlSheet';
  sh.className = 'rl-sheet';
  sh.setAttribute('role', 'dialog');
  sh.setAttribute('aria-modal', 'true');
  sh.setAttribute('aria-label', rlName(p));
  sh.innerHTML = `
    <div class="rl-sheet-bg" onclick="rlClose()"></div>
    <div class="rl-sheet-in">
      <button type="button" class="rl-x" onclick="rlClose()" aria-label="Cerrar">${rlSvg('x')}</button>
      <div class="rl-gal">
        <div class="rl-track" id="rlTrack" tabindex="0" aria-label="Fotos de ${esc(rlName(p))}">${slides.join('') || '<div class="rl-slide"><span class="rl-nophoto">Sin foto</span></div>'}</div>
        ${n > 1 ? `
        <button type="button" class="rl-arrow is-l" onclick="rlGal(-1)" aria-label="Anterior">${rlSvg('left')}</button>
        <button type="button" class="rl-arrow is-r" onclick="rlGal(1)" aria-label="Siguiente">${rlSvg('right')}</button>
        <div class="rl-dots" id="rlDots">${slides.map((_, i) => `<button type="button" onclick="rlGal(0, ${i})" aria-label="Ver ${i + 1} de ${n}"${i ? '' : ' aria-current="true"'}></button>`).join('')}</div>` : ''}
      </div>
      <div class="rl-txt">
        ${cat ? `<p class="rl-eyebrow">${esc(cat)}</p>` : ''}
        <h2 class="rl-sheet-t">${esc(rlName(p))}</h2>
        <p class="rl-price is-big">${formatPEN(p.precio)}${pct ? ` <s>${formatPEN(p.precioAnterior)}</s> <span class="rl-off is-inline">−${pct}%</span>` : ''}</p>
        ${desc ? `<div class="rl-desc">${esc(desc)}</div>` : ''}
        <div class="rl-buy is-big" data-buy="${esc(p.id)}">${rlBuy(p, true)}</div>
        <div class="rl-more">
          ${wa ? `<a href="${esc(wa)}" target="_blank" rel="noopener">${rlSvg('wa')}<span>Preguntar por WhatsApp</span></a>` : ''}
          <button type="button" onclick="dsShare(${jsArg(p.id)})">${rlSvg('share')}<span>Compartir</span></button>
        </div>
      </div>
    </div>`;
  document.body.appendChild(sh);
  document.documentElement.classList.add('rl-lock');
  const tr = $('rlTrack');
  tr.addEventListener('scroll', () => {
    const i = Math.round(tr.scrollLeft / Math.max(1, tr.clientWidth));
    document.querySelectorAll('#rlDots button').forEach((b, k) => { if (k === i) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
  }, { passive: true });
  if (!rlSheetId) { try { history.pushState({ rlSheet: 1 }, ''); } catch (e) {} }
  rlSheetId = id;
  requestAnimationFrame(() => sh.classList.add('is-open'));
  setTimeout(() => { const x = sh.querySelector('.rl-x'); if (x) x.focus({ preventScroll: true }); }, 60);
}

function rlGal(d, to) {
  const tr = $('rlTrack');
  if (!tr) return;
  const w = tr.clientWidth;
  const n = tr.children.length;
  const cur = Math.round(tr.scrollLeft / Math.max(1, w));
  const i = to !== undefined ? to : (cur + d + n) % n;
  tr.scrollTo({ left: i * w, behavior: rlReduced() ? 'auto' : 'smooth' });
}

function rlClose(fromHistory) {
  const sh = $('rlSheet');
  const id = rlSheetId;
  rlSheetId = '';
  document.documentElement.classList.remove('rl-lock');
  if (sh) { sh.classList.remove('is-open'); setTimeout(() => sh.remove(), 420); }
  if (!fromHistory) { try { if (history.state && history.state.rlSheet) history.back(); } catch (e) {} }
  const card = id && document.querySelector(`.rl-card[data-id="${CSS.escape(id)}"] .rl-media`);
  if (card) card.focus({ preventScroll: true });
}

/* ==================== COLORES PROPIOS DE CADA PLANTILLA ====================
   Textil, Arco, Órbita y Grano traen sus colores. La tienda puede cambiarlos uno por uno
   (redes.tplColores[plantilla][clave] = '#rrggbb'); si no, van los originales. */
const tplMix = (rgb, target, k) => mixHex(rgbHex(rgb), target, k);
const TPL_COLORES = {
  atelier: [
    { k: 'oscuro', label: 'Barra y portada', def: '#2A1D17', set: (c, s) => { s('--at-ink', c); s('--at-soft', `${rgbCss(c)} / .68`); } },
    { k: 'fondo', label: 'Fondo', def: AT_GROUND, bg: true, set: (c, s) => { s('--at-bg', c); s('--at-surface', tplMix(c, '#000000', 0.05)); } },
    { k: 'acento', label: 'Detalles', def: AT_GREEN, set: (c, s) => { s('--at-accent', c); s('--at-on-accent', luminance(c) > 0.45 ? '42 29 23' : '245 241 233'); } }
  ],
  arco: [
    { k: 'principal', label: 'Color principal', def: '#4A2919', set: (c, s) => { s('--ac-brown', c); s('--ac-caramel', tplMix(c, '#ffffff', 0.3)); } },
    { k: 'nombre', label: 'Nombre de la tienda', def: AC_NAME, set: (c, s) => s('--ac-name', c) },
    { k: 'fondo', label: 'Fondo', def: '#F8F5EF', bg: true, set: (c, s) => { s('--ac-surface', c); s('--ac-low', tplMix(c, '#000000', 0.025)); } }
  ],
  orbita: [
    { k: 'nombre', label: 'Nombre de la tienda', def: '#B08D4F', set: (c, s) => s('--or-name', c) },
    { k: 'dorado', label: 'Detalles', def: OR_GOLD, set: (c, s) => s('--or-gold', c) },
    { k: 'texto', label: 'Texto', def: '#1C1917', set: (c, s) => { s('--or-ink', c); s('--or-line', c); } },
    { k: 'fondo', label: 'Fondo', def: OR_CREAM, bg: true, set: (c, s) => { s('--or-cream', c); s('--or-cream2', tplMix(c, '#000000', 0.04)); } }
  ],
  foco: [
    { k: 'verde', label: 'Tarjeta elegida y nombre', def: '#0F7A55', set: (c, s) => { s('--fc-green', c); s('--fc-ring', tplMix(c, '#ffffff', 0.86)); s('--fc-on', luminance(c) > 0.45 ? '17 24 22' : '255 255 255'); } },
    { k: 'tarjetas', label: 'Otras tarjetas', def: '#EFEDE9', set: (c, s) => s('--fc-card', c) },
    { k: 'fondo', label: 'Fondo', def: '#D5EAE1', bg: true, set: (c, s) => s('--fc-bg', c) }
  ],
  giro: [
    { k: 'panel', label: 'Panel de texto', def: '#F6F1E9', set: (c, s) => s('--gi-panel', c) },
    { k: 'boton', label: 'Botón y detalles', def: '#A47B4F', set: (c, s) => { s('--gi-gold', c); s('--gi-on', luminance(c) > 0.5 ? '33 27 24' : '255 255 255'); } },
    { k: 'texto', label: 'Texto', def: '#2A211D', set: (c, s) => s('--gi-ink', c) },
    { k: 'fondo', label: 'Fondo', def: '#E4DFD8', bg: true, set: (c, s) => s('--gi-bg', c) }
  ],
  grano: [
    { k: 'verde', label: 'Barra y botones', def: '#1F4D3F', set: (c, s) => { s('--gr-green', c); s('--gr-green2', tplMix(c, '#ffffff', 0.1)); } },
    { k: 'titulo', label: 'Título', def: '#8B5A2B', set: (c, s) => s('--gr-brown', c) },
    { k: 'dorado', label: 'Detalles', def: '#B8894B', set: (c, s) => s('--gr-gold', c) },
    { k: 'fondo', label: 'Fondo', def: '#EFEDE8', bg: true, set: (c, s) => s('--gr-paper', c) }
  ]
};

/** Colores que la tienda eligió para esa plantilla (solo los válidos). */
function tplColoresGuardados(cfg, id) {
  const all = cfg && cfg.redes && cfg.redes.tplColores;
  const o = all && typeof all === 'object' && all[id] && typeof all[id] === 'object' ? all[id] : {};
  const out = {};
  (TPL_COLORES[id] || []).forEach((d) => { if (/^#[0-9a-f]{6}$/i.test(o[d.k] || '')) out[d.k] = o[d.k]; });
  return out;
}

let tplColorProps = [];
function applyTplColors(id, cfg) {
  const defs = TPL_COLORES[id];
  if (!defs) return;
  const saved = tplColoresGuardados(cfg, id);
  const s = (name, v) => { document.body.style.setProperty(name, Array.isArray(v) ? rgbCss(v) : v); tplColorProps.push(name); };
  defs.forEach((d) => {
    const c = hexToRgb(saved[d.k]);
    if (!c) return;
    d.set(c, s);
    if (d.bg) {
      document.body.style.backgroundColor = saved[d.k];
      const bd = $('pageBackdrop');
      bd.style.backgroundColor = saved[d.k];
      if (id === 'grano') bd.style.backgroundBlendMode = 'multiply'; // la textura de papel toma el color
    }
  });
}

function clearTplColors() {
  tplColorProps.forEach((p) => document.body.style.removeProperty(p));
  tplColorProps = [];
}

const TPL_RENDER = {
  relato: TplRelato,
  desfile: TplDesfile,
  giro: TplGiro,
  grano: TplGrano,
  foco: TplFoco,
  orbita: TplOrbita,
  arco: TplArco,
  atelier: TplAtelier,
  principal: TplPrincipal,
  neon: TplNeon,
  vitrina: TplVitrina,
  artesanal: TplArtesanal,
  boutique: TplBoutique,
  mercado: TplMercado,
  editorial: TplEditorial
};

const tplRenderer = () => TPL_RENDER[activeTpl.id] || null;

/** Detalle de producto según la plantilla. */
function openTplDetail(id) {
  if (activeTpl.id === 'vitrina' && customElements.get('glass-product-detail-card')) return openGlassDetail(id);
  if (activeTpl.id === 'artesanal' && customElements.get('artisan-curved-hero')) return TplArtesanal.detail(id);
  if (activeTpl.id === 'relato' && $('rlCarta')) return rlOpen(id);
  openProductDetailModal(id);
}

// Teclado: Enter sobre una tarjeta de vidrio o artesanal abre el detalle
document.addEventListener('keydown', (e) => {
  const el = e.target;
  if (e.key !== 'Enter' || !el || !el.dataset || !el.dataset.id) return;
  if (el.localName === 'glass-product-card' || el.localName === 'artisan-popout-card') {
    e.preventDefault();
    openTplDetail(el.dataset.id);
  }
});

/** Barra de navegación inferior (market-pill-nav de glass-ui). */
function pillNavAccent() {
  if (activeTpl.id === 'neon') return document.body.style.getPropertyValue('--neon-hex') || '#ff6a00';
  const cfg = (storeData && storeData.config) || {};
  return hexToRgb(cfg.colorPrimario) ? cfg.colorPrimario : '#0f4c81';
}

function onPillNav(e) {
  const id = e.detail && e.detail.id;
  const nav = e.currentTarget;
  if (id === 'inicio') window.scrollTo({ top: 0, behavior: 'smooth' });
  if (id === 'buscar') {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setTimeout(() => { const s = $('searchMobile'); if (s && s.offsetParent) s.focus(); else { const d = $('searchDesktop'); if (d) d.focus(); } }, 350);
  }
  if (id === 'favoritos') {
    if (loadFavs().length) { filterByCategory(FAV_CAT); $('catalogGridSection').scrollIntoView({ behavior: 'smooth' }); }
    else showToast('Toca el corazón de un producto para guardarlo aquí.');
  }
  if (id === 'pedido') openCartDrawer();
  if (id !== 'inicio') setTimeout(() => nav.setAttribute('active', 'inicio'), 700);
}

/** Cabecera, cinta superior y barra inferior según la plantilla.
 *  Devuelve true si la plantilla muestra su propia barra de pedido (se oculta la flotante). */
function tplChrome() {
  const r = tplRenderer();
  const cfg = storeData && storeData.config;
  // Cinta superior (Boutique)
  if (r && r.topbar && cfg && !$('tplTopbar')) {
    const bar = document.createElement('div');
    bar.id = 'tplTopbar';
    bar.innerHTML = r.topbar(cfg);
    $('storeHeader').before(bar);
  }
  const { qty, total } = storeData ? cartTotals() : { qty: 0, total: 0 };

  // Artesanal: artisan-checkout-bar
  if (activeTpl.id === 'artesanal' && storeData) {
    let dock = $('tplDock');
    if (!dock) {
      dock = document.createElement('div');
      dock.id = 'tplDock';
      dock.className = 'ar-dock';
      dock.innerHTML = '<div class="mx-auto max-w-md"><artisan-checkout-bar id="arBar"></artisan-checkout-bar></div>';
      document.body.appendChild(dock);
      const bar = $('arBar');
      bar.addEventListener('bag-click', openCartDrawer);
      bar.addEventListener('buy-now', openCartDrawer);
    }
    show(dock, qty > 0);
    $('arBar').setAttribute('count', String(qty));
    $('arBar').setAttribute('label', `Ver pedido · ${formatPEN(total)}`);
    return qty > 0;
  }

  // Neón, Vitrina y Mercado: market-pill-nav en el celular
  if (r && r.dock && storeData) {
    let dock = $('tplDock');
    if (!dock) {
      dock = document.createElement('div');
      dock.id = 'tplDock';
      dock.className = 'pn-dock';
      const variant = activeTpl.id === 'vitrina' && activeTpl.dark ? 'dark-wave' : r.dock.variant;
      dock.innerHTML = `<market-pill-nav id="tplNav" layout="mobile" variant="${variant}" active="inicio"></market-pill-nav>`;
      document.body.appendChild(dock);
      $('tplNav').addEventListener('nav-change', onPillNav);
      $('tplNav').addEventListener('brand-click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
    }
    const nav = $('tplNav');
    nav.setAttribute('accent', pillNavAccent());
    const items = `inicio:Inicio:home|buscar:Buscar:search|pedido:Mi pedido:bag:${qty ? 1 : 0}`;
    if (nav.getAttribute('items') !== items) nav.setAttribute('items', items);
    show(dock, true);
    return window.matchMedia('(max-width: 767px)').matches; // en computadora se usa la barra flotante normal
  }
  const dock = $('tplDock');
  if (dock) show(dock, false);
  // Desfile tiene su propio botón "Mi pedido" arriba
  if (activeTpl.id === 'relato') { if (storeData) rlCartUi(); return true; }
  if (activeTpl.id === 'desfile') { const n = $('dsCartN'); if (n && storeData) n.textContent = String(qty); return true; }
  return false;
}
