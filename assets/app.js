/* =============================================================================
   CATALOKO · Frontend multi-tienda
   Habla con el backend de Google Apps Script definido en assets/config.js
   ========================================================================== */

const CFG = window.APP_CONFIG || {};
const API_URL = CFG.API_URL;
const MARCA = CFG.MARCA || 'Cataloko';
const SESSION_STORAGE_KEY = 'plat_session_v1';
const STORE_CACHE_PREFIX = 'plat_store_cache_v1_';
const CART_STORAGE_PREFIX = 'plat_cart_v1_';
const STORE_CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutos
const RESERVED_SLUGS = ['admin', 'superadmin', 'index.html', 'assets', 'login', 'api'];

const DEFAULT_THEME = { colorPrimario: '#0F4C81', colorAcento: '#E11D48', colorFondo: '#F8FAFC' };
const BRAND_THEME = { colorPrimario: '#1E2547', colorAcento: '#E3263B', colorFondo: '#F7F8FB' };
const BRAND_LOGO = '/assets/brand/logo-256.webp';
const BRAND_FAVICON = '/assets/brand/logo-48.png';
const BACKDROPS = [
  { id: 'liso', name: 'Liso' },
  { id: 'degradado', name: 'Degradado' },
  { id: 'puntos', name: 'Puntos' },
  { id: 'cuadricula', name: 'Cuadrícula' },
  { id: 'rayas', name: 'Rayas' },
  { id: 'ondas', name: 'Ondas' },
  { id: 'confeti', name: 'Confeti' },
  { id: 'imagen', name: 'Mi imagen' }
];
const PALETTES = [
  { name: 'Azul', p: '#0F4C81', a: '#E11D48', b: '#F8FAFC' },
  { name: 'Esmeralda', p: '#065F46', a: '#D97706', b: '#F6FBF9' },
  { name: 'Vino', p: '#701A75', a: '#EC4899', b: '#FDF8FC' },
  { name: 'Terracota', p: '#9A3412', a: '#EA580C', b: '#FFFBF7' },
  { name: 'Grafito', p: '#1E293B', a: '#F59E0B', b: '#F8FAFC' },
  { name: 'Lavanda', p: '#5B21B6', a: '#F472B6', b: '#FAF8FF' }
];

// Estado global
let currentSlug = '';
let storeData = null; // { config, categorias, productos }
let selectedCatId = 'all';
let searchTerm = '';
let cartItems = [];

let session = loadSavedSession(); // { token, user: { id, usuario, rol, slug } }
let activeAdminSlug = '';
let adminStoreData = null;
let currentStoreAdminTab = 'home';
let panelSub = { design: 'plantilla', data: 'tienda' }; // parte abierta dentro de Diseño y Datos
let editorPhotos = [];
let configBackdrop = { tipo: 'liso', url: '' };
let configPortadas = []; // fotos de portada (la primera es la principal)
let configTplColores = {}; // colores cambiados de cada plantilla { atelier: { fondo: '#...' } }
let configFiguras = {}; // imagen sin fondo elegida para cada plantilla { arco, orbita, grano }
let configTpl = { id: 'clasico', variante: '' }; // plantilla elegida en el panel (sin guardar aún)
let configLogo = { tamano: 'normal', forma: '' };
let tplUsage = null; // { plantillaId: nº de tiendas que la usan }

let activeDetailProduct = null;
let activeDetailPhotoIdx = 0;
let activeDetailQty = 1;

/* ==================== UTILIDADES ==================== */
const $ = (id) => document.getElementById(id);
const show = (el, visible = true) => (typeof el === 'string' ? $(el) : el).classList.toggle('is-hidden', !visible);

/** Escapa texto para insertarlo en HTML (evita que datos de la hoja inyecten código). */
function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
/** Argumento seguro para atributos onclick="fn(...)". */
const jsArg = (value) => esc(JSON.stringify(String(value ?? '')));
/** Solo permite enlaces http(s). */
const safeUrl = (url) => (/^https?:\/\//i.test(String(url || '').trim()) ? String(url).trim() : '');
/** Imágenes: las fotos de nuestro servidor (/uploads/...) o enlaces https. Nada más (ni javascript:, ni data:). */
const safeImgUrl = (url) => {
  const u = String(url || '').trim();
  return /^\/uploads\/[a-z0-9-]+\/[A-Za-z0-9_.-]+$/.test(u) || /^https:\/\/[^\s"'<>()\\]+$/i.test(u) ? u : '';
};

function refreshIcons() {
  if (window.lucide) window.lucide.createIcons();
}

/** Pide a Google Drive la foto al ancho necesario (miniaturas más livianas). */
function imgUrl(url, width) {
  const u = String(url || '');
  // Fotos del servidor: /uploads/<tienda>/<foto>.webp con tamaños -w160, -w500 y -w900
  const local = u.match(/^(\/uploads\/[a-z0-9-]+\/[A-Za-z0-9_.-]+?)(?:-w\d+)?\.webp$/);
  if (local) {
    const w = [160, 500, 900].find((x) => x >= width);
    return w ? `${local[1]}-w${w}.webp` : `${local[1]}.webp`;
  }
  if (!/^https:\/\/lh3\.googleusercontent\.com\/d\//.test(u)) return u;
  return u.replace(/=[whs]\d+[^/]*$/, '') + `=w${width}`;
}

/** Ubicación guardada por la tienda (en Redes_JSON). */
function storeLocation(cfg) {
  const u = (cfg && cfg.redes && cfg.redes.ubicacion) || {};
  return {
    direccion: String(u.direccion || '').trim(),
    region: String(u.region || '').trim(),
    provincia: String(u.provincia || '').trim(),
    distrito: String(u.distrito || '').trim()
  };
}

/** "Lince, Lima" — distrito y provincia/región sin repetir nombres. */
function locationLabel(cfg, { full = false } = {}) {
  const u = storeLocation(cfg);
  const prov = /^prov\. const\./i.test(u.provincia) ? '' : u.provincia;
  const parts = [u.distrito, prov, u.region].filter(Boolean)
    .filter((v, i, arr) => arr.findIndex((x) => x.toLowerCase() === v.toLowerCase()) === i);
  if (!full) return parts.slice(0, 2).join(', ');
  return parts.join(', ');
}

function mapsUrl(cfg) {
  const u = storeLocation(cfg);
  const q = [u.direccion, u.distrito, u.provincia, u.region, 'Perú'].filter(Boolean).join(', ');
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
}

function fallbackImg(imgEl) {
  imgEl.onerror = null;
  imgEl.removeAttribute('src');
  imgEl.classList.add('opacity-0');
  if (imgEl.parentElement) imgEl.parentElement.classList.add('bg-slate-100');
}

function normalizeSlug(raw) {
  return String(raw || '')
    .toLowerCase()
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

function normalizeWhatsapp(raw) {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.length === 9 && digits[0] === '9') return (CFG.CODIGO_PAIS || '51') + digits;
  return digits;
}

function formatPEN(val) {
  return `${CFG.MONEDA || 'S/'} ${Number(val || 0).toFixed(2)}`;
}

function discountPct(p) {
  const old = Number(p.precioAnterior);
  const now = Number(p.precio);
  return old > now && old > 0 ? Math.round(((old - now) / old) * 100) : 0;
}

function initials(name) {
  return String(name || MARCA).trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
}

const isHttp = () => /^https?:$/.test(window.location.protocol);

function storeUrl(slug) {
  if (isHttp()) return `${window.location.origin}/${slug}`;
  return `https://${CFG.DOMINIO || 'cataloko.net.pe'}/${slug}`;
}

function showToast(msg, type = 'info') {
  if (type === 'error' && Date.now() - limitModalAt < 1500) return; // ya se mostró el aviso de límite
  const container = $('toastContainer');
  container.innerHTML = ''; // una notificación a la vez
  const el = document.createElement('div');
  const icon = type === 'error' ? 'alert-circle' : type === 'success' ? 'check' : 'info';
  const iconColor = type === 'error' ? 'text-rose-400' : type === 'success' ? 'text-emerald-400' : 'text-sky-300';
  el.className = 'animate-fade pointer-events-auto flex items-center gap-2 rounded-full bg-slate-900/95 px-4 py-2.5 text-sm font-medium text-white shadow-lift';
  el.innerHTML = `<i data-lucide="${icon}" class="h-4 w-4 shrink-0 ${iconColor}"></i><span></span>`;
  el.lastChild.textContent = msg;
  container.appendChild(el);
  refreshIcons();
  setTimeout(() => {
    el.style.transition = 'opacity .25s';
    el.style.opacity = '0';
    setTimeout(() => el.remove(), 250);
  }, 2800);
}

function setLoading(visible, label = 'Cargando...') {
  $('globalLoadingText').textContent = label;
  show('globalLoading', visible);
}

function scrollToTop(e) {
  if (e) e.preventDefault();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function lockScroll(locked) {
  document.body.classList.toggle('overflow-hidden', locked);
}

/* ==================== TEMA (COLORES POR TIENDA) ==================== */
function hexToRgb(hex) {
  let h = String(hex || '').replace('#', '').trim();
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  if (!/^[0-9a-f]{6}$/i.test(h)) return null;
  const n = parseInt(h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function luminance([r, g, b]) {
  const ch = [r, g, b].map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
}

/** Blanco o casi negro, el que tenga mejor contraste con el color dado. */
function readableOn(rgb) {
  const L = luminance(rgb);
  const contrastWhite = 1.05 / (L + 0.05);
  const contrastDark = (L + 0.05) / (luminance([15, 23, 42]) + 0.05);
  return contrastWhite >= contrastDark ? '255 255 255' : '15 23 42';
}

function themeVars(cfg = {}) {
  const primary = hexToRgb(cfg.colorPrimario) || hexToRgb(DEFAULT_THEME.colorPrimario);
  const accent = hexToRgb(cfg.colorAcento) || hexToRgb(DEFAULT_THEME.colorAcento);
  const page = hexToRgb(cfg.colorFondo) || hexToRgb(DEFAULT_THEME.colorFondo);
  return {
    '--primary': primary.join(' '),
    '--on-primary': readableOn(primary),
    '--accent': accent.join(' '),
    '--on-accent': readableOn(accent),
    '--page': page.join(' ')
  };
}

/** Atributo style con los colores de una tienda (para tarjetas y vistas previas). */
function themeStyle(cfg) {
  return Object.entries(themeVars(cfg)).map(([k, v]) => `${k}:${v}`).join(';');
}

function applyStoreTheme(cfg = {}) {
  const root = document.documentElement.style;
  const vars = themeVars(cfg);
  Object.entries(vars).forEach(([k, v]) => root.setProperty(k, v));
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', `rgb(${vars['--page'].replace(/ /g, ',')})`);
}

function setFavicon(url) {
  const link = $('favicon');
  if (link) link.href = url || BRAND_FAVICON;
}

function svgBg(svg) {
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

function cssUrl(url) {
  return safeImgUrl(url).replace(/["'()\\\s]/g, (c) => encodeURIComponent(c));
}

function normalizeBackdrop(fondo) {
  const tipo = fondo && BACKDROPS.some((b) => b.id === fondo.tipo) ? fondo.tipo : 'liso';
  return { tipo, url: (fondo && safeImgUrl(fondo.url)) || '' };
}

/** CSS del fondo de pantalla. Usa las variables de color del elemento (--primary, --accent, --page). */
function backdropCss(fondo, cfg = {}) {
  const f = normalizeBackdrop(fondo);
  const P = 'rgb(var(--primary)';
  const A = 'rgb(var(--accent)';
  const hexP = hexToRgb(cfg.colorPrimario) ? cfg.colorPrimario : DEFAULT_THEME.colorPrimario;
  const hexA = hexToRgb(cfg.colorAcento) ? cfg.colorAcento : DEFAULT_THEME.colorAcento;
  switch (f.tipo) {
    case 'degradado':
      return `background-image:radial-gradient(circle at 0% 0%, ${P} / .22), transparent 45%), radial-gradient(circle at 100% 20%, ${A} / .18), transparent 40%), radial-gradient(circle at 30% 100%, ${P} / .14), transparent 50%);`;
    case 'puntos':
      return `background-image:radial-gradient(${P} / .18) 1.6px, transparent 1.9px);background-size:22px 22px;`;
    case 'cuadricula':
      return `background-image:linear-gradient(${P} / .09) 1px, transparent 1px), linear-gradient(90deg, ${P} / .09) 1px, transparent 1px);background-size:28px 28px;`;
    case 'rayas':
      return `background-image:repeating-linear-gradient(135deg, ${P} / .07) 0 14px, transparent 14px 28px);`;
    case 'ondas':
      return `background-image:${svgBg(`<svg xmlns="http://www.w3.org/2000/svg" width="120" height="44" viewBox="0 0 120 44"><path d="M0 22 Q15 6 30 22 T60 22 T90 22 T120 22" fill="none" stroke="${hexP}" stroke-opacity=".16" stroke-width="2.5"/></svg>`)};background-size:120px 44px;`;
    case 'confeti':
      return `background-image:${svgBg(`<svg xmlns="http://www.w3.org/2000/svg" width="180" height="180" viewBox="0 0 180 180"><g fill-opacity=".22"><circle cx="20" cy="30" r="5" fill="${hexP}"/><rect x="120" y="20" width="12" height="12" rx="3" transform="rotate(25 126 26)" fill="${hexA}"/><path d="M70 90l9 15h-18z" fill="${hexA}"/><circle cx="150" cy="120" r="7" fill="${hexP}"/><rect x="30" y="140" width="16" height="6" rx="3" transform="rotate(-30 38 143)" fill="${hexP}"/><circle cx="100" cy="160" r="4" fill="${hexA}"/><rect x="160" y="70" width="5" height="16" rx="2.5" transform="rotate(40 162 78)" fill="${hexA}"/></g></svg>`)};background-size:180px 180px;`;
    case 'imagen':
      return f.url
        ? `background-image:linear-gradient(rgb(var(--page) / .78), rgb(var(--page) / .78)), url("${cssUrl(f.url)}");background-size:cover;background-position:center;`
        : '';
    default:
      return '';
  }
}

function applyBackdrop(fondo, cfg = {}) {
  const css = backdropCss(fondo, cfg);
  $('pageBackdrop').style.cssText = css;
  document.body.classList.toggle('bg-art', !!css);
}

/* ==================== COMPRESIÓN DE IMÁGENES ==================== */
function compressImageToBase64(file, maxWidth = 900, quality = 0.78, { alpha = false } = {}) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let w = img.width;
        let h = img.height;
        if (w > maxWidth) {
          h = Math.round((h * maxWidth) / w);
          w = maxWidth;
        }
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (alpha) {
          // Imagen sin fondo: se mantiene la transparencia (WebP; Safari antiguo no lo genera → PNG)
          ctx.drawImage(img, 0, 0, w, h);
          const webp = canvas.toDataURL('image/webp', 0.9);
          resolve(webp.startsWith('data:image/webp') ? webp : canvas.toDataURL('image/png'));
          return;
        }
        ctx.fillStyle = '#ffffff'; // PNG con transparencia → fondo blanco al pasar a JPEG
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = reject;
      img.src = ev.target.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

/* ==================== API (APPS SCRIPT) ==================== */
async function apiGet(paramsObj) {
  const qs = new URLSearchParams(paramsObj).toString();
  const res = await fetch(`${API_URL}?${qs}`, { method: 'GET' });
  if (!res.ok) throw new Error('Error de red al consultar la API.');
  return res.json();
}

/** Catálogo público desde la API del servidor (/api/tienda). */
const pendingFresh = {}; // slug → actualización en curso tras guardar en el panel
const SAVED_PREFIX = 'plat_saved_v1_';

/** ¿Esta tienda se guardó hace poco en este navegador? Entonces se pide la versión recién actualizada. */
function savedRecently(slug) {
  try { return Date.now() - Number(localStorage.getItem(SAVED_PREFIX + slug) || 0) < 3 * 60 * 1000; } catch (e) { return false; }
}

async function apiGetStore(slug, { fresh = false } = {}) {
  if (isHttp()) {
    // Si se acaba de guardar, se espera esa actualización en lugar de leer la copia anterior
    if (pendingFresh[slug]) {
      const data = await pendingFresh[slug];
      delete pendingFresh[slug];
      if (data && (data.ok || data.notFound || data.suspended)) return data;
    }
    try {
      const wantFresh = fresh || savedRecently(slug);
      // no-store: el navegador no reutiliza una respuesta anterior
      const res = await fetch(`/api/tienda?slug=${encodeURIComponent(slug)}${wantFresh ? '&fresh=1' : ''}`, { cache: 'no-store' });
      const type = res.headers.get('content-type') || '';
      if (type.includes('application/json')) {
        const data = await res.json();
        if (res.ok || data.notFound || data.suspended) return data;
      }
    } catch (e) {}
  }
  return apiGet({ action: 'getStore', slug });
}

async function apiPost(payloadObj) {
  const body = { ...payloadObj };
  if (session && session.token && !body.token) body.token = session.token;
  const res = await fetch(API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  let data;
  try { data = await res.json(); } catch (e) { throw new Error('Error de red al enviar datos.'); }
  if (data.authError) {
    clearSavedSession();
    openLoginModal();
  }
  // Espacio y productos de la tienda (vienen en las respuestas del panel)
  if (data.uso && String(body.action || '').startsWith('admin_') && adminStoreData) {
    adminStoreData.uso = data.uso;
    renderAdminUsage();
  }
  if (data.limite) showLimitModal(data);
  if (data.ok && /^admin_(save|delete|toggle)_(product|category)$/.test(String(body.action || ''))) {
    invalidateStore(activeAdminSlug);
    clearTimeout(apiPost.reload);
    apiPost.reload = setTimeout(() => loadPanelPreview(true), 400);
  }
  return data;
}

/* ---------- Límites de cada tienda: aviso con WhatsApp para pedir ampliación ---------- */
let limitModalAt = 0;
function showLimitModal(res) {
  limitModalAt = Date.now();
  const cfg = (adminStoreData && adminStoreData.config) || {};
  const tipo = res.limite === 'productos' ? 'productos' : 'espacio para fotos';
  const ventas = normalizeWhatsapp(CFG.WHATSAPP_VENTAS);
  const texto = `Hola, soy la tienda ${cfg.nombre || ''} (${storeUrl(activeAdminSlug || cfg.slug || '').replace(/^https?:\/\//, '')}). Quiero pedir una ampliación de ${tipo}.`;
  let m = $('limitModal');
  if (!m) {
    m = document.createElement('div');
    m.id = 'limitModal';
    m.className = 'modal-backdrop items-center justify-center p-4';
    m.onclick = (e) => { if (e.target === m) closeLimitModal(); };
    document.body.appendChild(m);
  }
  m.innerHTML = `
    <div class="relative w-full max-w-sm animate-fade rounded-3xl bg-white p-6 text-center shadow-lift" role="alertdialog" aria-modal="true" aria-labelledby="limitTitle" aria-describedby="limitText">
      <div class="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 text-amber-600"><i data-lucide="alert-circle" class="h-6 w-6"></i></div>
      <h2 id="limitTitle" class="mt-3 text-lg font-bold text-slate-900">Llegaste a tu límite</h2>
      <p id="limitText" class="mt-2 text-sm leading-relaxed text-slate-600">${esc(res.error || '')}</p>
      <div class="mt-5 grid gap-2">
        ${ventas ? `<a href="https://wa.me/${ventas}?text=${encodeURIComponent(texto)}" target="_blank" rel="noopener" class="btn-whatsapp py-3 text-sm"><i data-lucide="message-circle" class="h-4 w-4"></i> Pedir ampliación por WhatsApp</a>` : ''}
        <button type="button" onclick="closeLimitModal()" class="btn-soft py-2.5 text-sm">Entendido</button>
      </div>
    </div>`;
  show(m, true);
  lockScroll(true);
  refreshIcons();
}
function closeLimitModal() {
  show('limitModal', false);
  lockScroll(false);
}

/** Barras de espacio y productos en el panel de la tienda. */
function renderAdminUsage() {
  const box = $('adminUsage');
  if (!box) return;
  const u = adminStoreData && adminStoreData.uso;
  if (!u) { box.innerHTML = ''; return; }
  const MB = 1024 * 1024;
  const bar = (label, used, total, txt) => {
    const pct = total ? Math.min(100, Math.round((used / total) * 100)) : 0;
    const tone = pct >= 100 ? 'bg-rose-500' : pct >= 85 ? 'bg-amber-500' : 'bg-emerald-500';
    return `<div class="min-w-0 flex-1">
      <div class="flex items-baseline justify-between gap-2 text-xs"><span class="font-semibold text-slate-700">${label}</span><span class="text-slate-500">${txt}</span></div>
      <div class="mt-1 h-2 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-label="${label}" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><div class="h-full rounded-full ${tone}" style="width:${pct}%"></div></div>
    </div>`;
  };
  const lleno = u.bytes >= u.limiteMb * MB * 0.85 || u.productos >= u.limiteProductos * 0.85;
  const mbTxt = (b) => (b / MB).toLocaleString('es-PE', { maximumFractionDigits: b < 10 * MB ? 1 : 0 });
  box.innerHTML = `<div class="card mt-3 flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:gap-6">
    ${bar('Espacio para fotos', u.bytes, u.limiteMb * MB, `${mbTxt(u.bytes)} de ${nf(u.limiteMb)} MB`)}
    ${bar('Productos', u.productos, u.limiteProductos, `${nf(u.productos)} de ${nf(u.limiteProductos)}`)}
    ${lleno ? `<button type="button" onclick="showLimitModal({ limite: ${u.productos >= u.limiteProductos * 0.85 ? "'productos'" : "'espacio'"}, error: 'Estás cerca de tu límite. Si necesitas más, pide una ampliación.' })" class="shrink-0 text-xs font-semibold text-emerald-700 hover:underline">Pedir más</button>` : ''}
  </div>`;
}

/* ==================== SESIÓN Y RUTAS ==================== */
function loadSavedSession() {
  try {
    const raw = sessionStorage.getItem(SESSION_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    return null;
  }
}

function saveSession(sess) {
  session = sess;
  try { sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(sess)); } catch (e) {}
}

function clearSavedSession() {
  session = null;
  try { sessionStorage.removeItem(SESSION_STORAGE_KEY); } catch (e) {}
}

function detectInitialRoute() {
  const params = new URLSearchParams(window.location.search);
  const redirectedPath = params.get('p');
  const parts = (redirectedPath || (isHttp() ? window.location.pathname : '')).split('/').filter(Boolean);
  const first = (parts[0] || '').toLowerCase();

  const querySlug = normalizeSlug(params.get('tienda') || params.get('slug') || '');
  const wantsAdmin = params.get('admin') === '1' || first === 'admin' || first === 'superadmin';
  const pathSlug = first && !RESERVED_SLUGS.includes(first) ? normalizeSlug(first) : '';

  return { slug: querySlug || pathSlug, wantsAdmin };
}

async function initApp() {
  initPanelPreview();
  renderPalettePresets();
  const route = detectInitialRoute();
  if (route.slug) currentSlug = route.slug;

  if (route.wantsAdmin) {
    if (session && session.token) {
      routeAuthenticatedUser();
    } else {
      showStoreMode();
      renderStoreWelcomeNoSlug();
      openLoginModal();
    }
    return;
  }

  showStoreMode();
  if (currentSlug) await loadPublicStore(currentSlug);
  else renderStoreWelcomeNoSlug();
}

function setMode(mode) {
  if (mode !== 'store') clearPlantilla();
  if (mode !== 'store' && window.kokoShow) window.kokoShow(false);
  if (mode !== 'store') marcarPresencia('_panel');
  show('storeMode', mode === 'store');
  show('storeAdminMode', mode === 'storeAdmin');
  show('superAdminMode', mode === 'superAdmin');
  if (mode !== 'store') {
    show('floatingCartBar', false);
    document.body.style.paddingBottom = '';
    // En los paneles la dirección es /admin (no la de una tienda)
    if (isHttp() && window.location.pathname !== '/admin') {
      try { window.history.pushState({ admin: true }, '', '/admin'); } catch (e) {}
    }
  }
  updatePanelButton();
  window.scrollTo(0, 0);
  refreshIcons();
}

function updatePanelButton() {
  show('headerPanelBtn', !!(session && session.token));
}

function goToPanel() {
  routeAuthenticatedUser();
}

const showStoreMode = () => setMode('store');
const showStoreAdminMode = () => setMode('storeAdmin');
const showSuperAdminMode = () => setMode('superAdmin');

function routeAuthenticatedUser() {
  if (!session || !session.user) {
    showStoreMode();
    openLoginModal();
    return;
  }
  if (session.user.rol === 'SUPER_ADMIN') {
    showSuperAdminMode();
    loadSuperAdminStores();
  } else {
    openStoreAdminIntranet(session.user.slug, false);
  }
}

function handleQuickSlugSubmit(e) {
  e.preventDefault();
  const slug = normalizeSlug($('quickSlugInput').value);
  if (!slug) {
    showToast('Escribe el nombre de la tienda.', 'error');
    return;
  }
  openPublicStoreSlug(slug);
}

function openPublicStoreSlug(slug) {
  const clean = normalizeSlug(slug);
  if (!clean) return;
  currentSlug = clean;
  try {
    const next = isHttp() ? `/${encodeURIComponent(clean)}` : `${window.location.pathname}?tienda=${encodeURIComponent(clean)}`;
    window.history.pushState({ slug: clean }, '', next);
  } catch (e) {}
  showStoreMode();
  loadPublicStore(clean);
}

// Ruta actual sin el #ancla: los saltos dentro de la página (#vitrina) no deben recargar la vista
let lastRouteKey = window.location.pathname + window.location.search;
const routeKey = () => window.location.pathname + window.location.search;
const originalPushState = window.history.pushState.bind(window.history);
window.history.pushState = (state, title, url) => {
  originalPushState(state, title, url);
  lastRouteKey = routeKey();
};

window.addEventListener('popstate', () => {
  if (routeKey() === lastRouteKey) return;
  lastRouteKey = routeKey();
  const route = detectInitialRoute();
  if (route.wantsAdmin) {
    if (session && session.token) routeAuthenticatedUser();
    return;
  }
  showStoreMode();
  if (route.slug) {
    currentSlug = route.slug;
    loadPublicStore(route.slug);
  } else {
    currentSlug = '';
    renderStoreWelcomeNoSlug();
  }
});

/* ==================== TIENDA PÚBLICA ==================== */
function getCachedStore(slug) {
  try {
    const raw = localStorage.getItem(STORE_CACHE_PREFIX + slug);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (Date.now() - parsed.ts > STORE_CACHE_TTL_MS) return null;
    return parsed.data;
  } catch (e) {
    return null;
  }
}

function setCachedStore(slug, data) {
  try { localStorage.setItem(STORE_CACHE_PREFIX + slug, JSON.stringify({ ts: Date.now(), data })); } catch (e) {}
}

function clearCachedStore(slug) {
  try { localStorage.removeItem(STORE_CACHE_PREFIX + slug); } catch (e) {}
}

/** Tras guardar cambios: borra la copia local y pide la versión recién guardada. */
function invalidateStore(slug) {
  clearCachedStore(slug);
  try { localStorage.setItem(SAVED_PREFIX + slug, String(Date.now())); } catch (e) {}
  if (isHttp() && slug) {
    pendingFresh[slug] = fetch(`/api/tienda?slug=${encodeURIComponent(slug)}&fresh=1`, { cache: 'no-store' })
      .then((r) => r.json())
      .catch(() => null);
    fetch('/api/vitrina?fresh=1', { cache: 'no-store' }).catch(() => {});
  }
}

function brandMarkup(cfg, { size = 'md' } = {}) {
  if (!cfg) {
    const box = size === 'sm' ? 'h-8 w-8' : 'h-9 w-9';
    return `<img src="${BRAND_LOGO}" alt="" class="${box} shrink-0 rounded-full">
      <span class="cl-wordmark font-display text-lg font-extrabold tracking-tight sm:text-xl"><span class="text-[#1E2547]">Cata</span><span class="text-[#E3263B]">loko</span></span>`;
  }
  // Plantilla Principal: logo en círculo con el nombre y la frase al lado (como un letrero)
  if (size !== 'sm' && typeof activeTpl !== 'undefined' && activeTpl.id === 'principal') {
    const logo = cfg.logoUrl ? logoMarkup(cfg, 'header', { defaultForma: 'circulo', px: { normal: 52, grande: 60, xl: 68 }[storeLogo(cfg).tamano] }) : '';
    return `${logo}<span class="pr-brand min-w-0"><span class="pr-brand-name">${esc(cfg.nombre)}</span>${cfg.slogan ? `<span class="pr-brand-sub">${esc(cfg.slogan)}</span>` : ''}</span>`;
  }
  // Plantilla Giro: debajo del nombre, el distrito y la provincia en letra pequeña
  if (size !== 'sm' && typeof activeTpl !== 'undefined' && activeTpl.id === 'giro') {
    const place = locationLabel(cfg);
    const logo = cfg.logoUrl ? logoMarkup(cfg, 'header') : '';
    return `${logo}<span class="gi-brand min-w-0"><span class="gi-brand-name">${esc(cfg.nombre)}</span>${place ? `<span class="gi-brand-place">${esc(place)}</span>` : ''}</span>`;
  }
  if (cfg.logoUrl) return logoMarkup(cfg, size === 'sm' ? 'footer' : 'header');
  // Sin logo: el nombre de la tienda como marca, sin íconos de relleno
  const text = size === 'sm' ? 'text-base' : 'text-lg sm:text-xl';
  return `<span class="truncate font-display ${text} font-extrabold tracking-tight text-slate-900">${esc(cfg.nombre)}</span>`;
}

/* ---- Pagos, entrega y horario de la tienda (guardados en Redes_JSON) ---- */
const DIAS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
const PAGO_LABEL = { yape: 'Yape', plin: 'Plin', efectivo: 'Efectivo', transferencia: 'Transferencia' };
const BUYER_KEY = 'plat_buyer_v1'; // gitleaks:allow (nombre de almacenamiento del navegador, no es un secreto)
const toNum = (v) => { const n = Number(String(v ?? '').replace(',', '.')); return Number.isFinite(n) && n > 0 ? n : 0; };
const phone9 = (v) => { const d = String(v || '').replace(/\D/g, ''); return d.length >= 9 ? d.slice(-9) : ''; };
const fmtPhone = (d) => d.replace(/(\d{3})(\d{3})(\d{3})/, '$1 $2 $3');

function storePago(cfg) {
  const p = (cfg && cfg.redes && cfg.redes.pago) || {};
  return { yape: phone9(p.yape), plin: phone9(p.plin), titular: String(p.titular || '').trim(), qr: safeImgUrl(p.qr), efectivo: !!p.efectivo, banco: String(p.banco || '').trim() };
}

function payMethods(cfg) {
  const raw = (cfg && cfg.redes && cfg.redes.pago) || {};
  if (!raw.activo) return []; // la tienda no activó los pagos: el pedido funciona como antes
  const p = storePago(cfg);
  return [p.yape && 'yape', p.plin && 'plin', p.efectivo && 'efectivo', p.banco && 'transferencia'].filter(Boolean);
}

function storeEntrega(cfg) {
  const e = (cfg && cfg.redes && cfg.redes.entrega) || {};
  if (!e.activo || (!e.recojo && !e.delivery)) return null; // sin activar: el pedido funciona como antes
  return { recojo: !!e.recojo, delivery: !!e.delivery, costo: toNum(e.costo), gratisDesde: toNum(e.gratisDesde), zonas: String(e.zonas || '').trim() };
}

function deliveryCost(ent, subtotal) {
  if (!ent || !ent.delivery) return 0;
  if (ent.gratisDesde && subtotal >= ent.gratisDesde) return 0;
  return ent.costo;
}

function storeHorario(cfg) {
  const h = (cfg && cfg.redes && cfg.redes.horario) || {};
  const dias = DIAS.map((_, i) => {
    const d = (Array.isArray(h.dias) && h.dias[i]) || {};
    return { cerrado: !!d.cerrado, abre: /^\d{2}:\d{2}$/.test(d.abre) ? d.abre : '09:00', cierra: /^\d{2}:\d{2}$/.test(d.cierra) ? d.cierra : '18:00' };
  });
  return { activo: !!h.activo, dias };
}

const toMin = (hhmm) => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; };
function fmtHora(hhmm) {
  const [h, m] = hhmm.split(':').map(Number);
  const suf = h < 12 ? 'a. m.' : 'p. m.';
  return `${((h + 11) % 12) + 1}${m ? ':' + String(m).padStart(2, '0') : ''} ${suf}`;
}

/** Día (0 = lunes) y minutos actuales en Perú, sin importar la zona horaria del celular. */
function limaNow(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Lima', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(date);
  const get = (t) => (parts.find((x) => x.type === t) || {}).value;
  const day = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].indexOf(get('weekday'));
  return { day, min: Number(get('hour')) * 60 + Number(get('minute')) };
}

/** ¿Está abierta ahora? Devuelve null si la tienda no muestra horario. */
function openStatus(cfg, date) {
  const h = storeHorario(cfg);
  if (!h.activo || h.dias.every((d) => d.cerrado)) return null;
  const { day, min } = limaNow(date);
  const span = (d) => { const a = toMin(d.abre); let c = toMin(d.cierra); if (c <= a) c += 1440; return [a, c]; };
  // Turno de ayer que pasa la medianoche
  const ayer = h.dias[(day + 6) % 7];
  if (!ayer.cerrado) { const [a, c] = span(ayer); if (c > 1440 && min < c - 1440) return { open: true, text: `Abierto ahora · cierra ${fmtHora(ayer.cierra)}` }; }
  const hoy = h.dias[day];
  if (!hoy.cerrado) {
    const [a, c] = span(hoy);
    if (min >= a && min < c) return { open: true, text: `Abierto ahora · cierra ${fmtHora(hoy.cierra)}` };
    if (min < a) return { open: false, text: `Cerrado · abre hoy ${fmtHora(hoy.abre)}` };
  }
  for (let k = 1; k <= 7; k++) {
    const d = h.dias[(day + k) % 7];
    if (!d.cerrado) return { open: false, text: `Cerrado · abre ${k === 1 ? 'mañana' : `el ${DIAS[(day + k) % 7].toLowerCase()}`} ${fmtHora(d.abre)}` };
  }
  return null;
}

/** Etiqueta "Abierto ahora / Cerrado" para las portadas. */
function openStatusPill(cfg, extra = '') {
  const st = openStatus(cfg);
  return st ? `<span class="open-pill ${st.open ? 'is-open' : 'is-closed'} ${extra}"><span class="open-dot" aria-hidden="true"></span>${esc(st.text)}</span>` : '';
}

/* ---- Redes sociales ---- */
const SOCIAL_BASE = { ig: 'https://www.instagram.com/', fb: 'https://www.facebook.com/', tt: 'https://www.tiktok.com/@' };

/** Convierte lo que escribió la tienda (enlace o @usuario) en un enlace a su perfil. Vacío o sin perfil → ''. */
function socialUrl(raw, kind) {
  let v = String(raw || '').trim();
  if (!v) return '';
  const handle = v.match(/^@?([A-Za-z0-9._-]{2,40})$/);
  if (handle && !/\.(com|pe|net|org)$/i.test(handle[1])) return SOCIAL_BASE[kind] + handle[1];
  if (!/^https?:\/\//i.test(v)) v = 'https://' + v;
  try {
    const u = new URL(v);
    if (!/^https?:$/.test(u.protocol) || !/\.[a-z]{2,}$/i.test(u.hostname)) return '';
    const path = u.pathname.replace(/\/+$/, '');
    if (!path || path === '/@') return ''; // solo el dominio, sin perfil: no lleva a ningún lado
    return u.toString();
  } catch (e) {
    return '';
  }
}

function socialLabel(url) {
  const h = (() => { try { return new URL(url).hostname; } catch (e) { return ''; } })();
  if (/instagram\./i.test(h)) return 'Instagram';
  if (/tiktok\./i.test(h)) return 'TikTok';
  if (/(facebook|fb)\./i.test(h)) return 'Facebook';
  if (/youtube\.|youtu\.be/i.test(h)) return 'YouTube';
  return 'Redes sociales';
}

/** Enlaces de redes de la tienda, sin vacíos ni repetidos, con el nombre real de cada red. */
function socialLinks(cfg) {
  const r = (cfg && cfg.redes) || {};
  const out = [];
  [['ig', r.ig], ['fb', r.fb], ['tt', r.tt]].forEach(([kind, raw]) => {
    const url = socialUrl(raw, kind);
    if (url && !out.some((x) => x.url === url)) out.push({ url, label: socialLabel(url) });
  });
  return out;
}

function footerInfoHtml(cfg) {
  const blocks = [];
  const h = storeHorario(cfg);
  if (h.activo) {
    const rows = h.dias.map((d, i) => `<li class="flex justify-between gap-3"><span>${DIAS[i]}</span><span class="font-medium text-slate-900">${d.cerrado ? 'Cerrado' : `${fmtHora(d.abre)} – ${fmtHora(d.cierra)}`}</span></li>`).join('');
    blocks.push(`<div><p class="font-semibold text-slate-900">Horario</p>${openStatusPill(cfg, 'mt-1.5')}<ul class="mt-2 space-y-0.5 text-[13px]">${rows}</ul></div>`);
  }
  const pays = payMethods(cfg);
  if (pays.length) blocks.push(`<div><p class="font-semibold text-slate-900">Formas de pago</p><p class="mt-1">${pays.map((m) => PAGO_LABEL[m]).join(' · ')}</p></div>`);
  const ent = storeEntrega(cfg);
  if (ent) {
    const parts = [];
    if (ent.recojo) parts.push('Recojo en tienda');
    if (ent.delivery) parts.push(`Delivery ${ent.costo ? formatPEN(ent.costo) : 'gratis'}${ent.costo && ent.gratisDesde ? ` (gratis desde ${formatPEN(ent.gratisDesde)})` : ''}`);
    blocks.push(`<div><p class="font-semibold text-slate-900">Entrega</p><p class="mt-1">${esc(parts.join(' · '))}</p>${ent.delivery && ent.zonas ? `<p class="mt-0.5 text-[13px] text-slate-500">${esc(ent.zonas)}</p>` : ''}</div>`);
  }
  return blocks.join('');
}

function setStoreChrome(cfg) {
  const isStore = !!cfg;
  $('navBrandContainer').innerHTML = brandMarkup(cfg);
  $('footerBrandContainer').innerHTML = brandMarkup(cfg, { size: 'sm' });
  $('footerSlogan').textContent = isStore ? (cfg.slogan || '') : 'Catálogos online con pedidos directos por WhatsApp.';
  const loc = isStore ? storeLocation(cfg) : null;
  const fullPlace = isStore ? locationLabel(cfg, { full: true }) : '';
  let addr = $('footerAddress');
  if (!addr) {
    addr = document.createElement('div');
    addr.id = 'footerAddress';
    addr.className = 'text-sm text-slate-600';
    $('footerSlogan').after(addr);
  }
  addr.innerHTML = fullPlace || (loc && loc.direccion)
    ? `<p class="mt-3 font-semibold text-slate-900">Dónde estamos</p>
       ${loc.direccion ? `<p>${esc(loc.direccion)}</p>` : ''}
       ${fullPlace ? `<p>${esc(fullPlace)}</p>` : ''}
       <a href="${esc(mapsUrl(cfg))}" target="_blank" rel="noopener" class="mt-1 inline-block font-semibold text-primary hover:underline">Ver en Google Maps</a>`
    : '';
  const info = $('footerInfo');
  info.innerHTML = isStore ? footerInfoHtml(cfg) : '';
  show(info, !!info.innerHTML);
  $('footerCredit').innerHTML = isStore
    ? `© ${new Date().getFullYear()} ${esc(cfg.nombre)} · Catálogo creado con <a href="/" onclick="event.preventDefault(); openHome()" class="inline-flex items-center gap-1 font-semibold text-slate-500 hover:text-slate-800"><img src="${BRAND_LOGO}" alt="" class="h-4 w-4 rounded-full"> ${esc(MARCA)}</a>`
    : `© ${new Date().getFullYear()} ${esc(MARCA)} · Catálogos online con pedidos por WhatsApp`;

  const contact = [];
  if (isStore) {
    const phone = normalizeWhatsapp(cfg.whatsapp);
    if (phone) {
      contact.push(`<a href="https://wa.me/${phone}" target="_blank" rel="noopener" class="btn border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-700 hover:bg-slate-50">WhatsApp</a>`);
    }
    // Solo redes con un enlace a un perfil real (si están vacías no se muestran)
    socialLinks(cfg).forEach((l) => contact.push(`<a href="${esc(l.url)}" target="_blank" rel="noopener" class="btn border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-700 hover:bg-slate-50">${l.label}</a>`));
  }
  $('footerContact').innerHTML = contact.join('');

  const wa = isStore ? normalizeWhatsapp(cfg.whatsapp) : '';
  const waBtn = $('headerWaBtn');
  if (waBtn) {
    waBtn.href = wa ? `https://wa.me/${wa}` : '#';
    show(waBtn, !!wa && activeTpl.id === 'principal');
  }
  show('searchDesktopWrap', isStore);
  show('searchMobileWrap', isStore);
  show('headerCartBtn', isStore);
  show('headerHomeActions', !isStore && !(session && session.token));
  show('homeNav', !isStore);
  if (window.kokoShow) window.kokoShow(!isStore && !(session && session.token));
  show('homeTagline', !isStore);
  updatePanelButton();
}

function renderStoreWelcomeNoSlug() {
  storeData = null;
  clearPlantilla();
  applyStoreTheme(BRAND_THEME);
  applyBackdrop(null);
  setFavicon(BRAND_FAVICON);
  document.title = `${MARCA} · Tu tienda online con pedidos por WhatsApp`;
  contarVisita('_portada');
  marcarPresencia('_portada');
  setStoreChrome(null);
  show('storeContent', false);
  show('floatingCartBar', false);
  const box = $('storeStatusBox');
  show(box, true);

  const host = esc(CFG.DOMINIO || (isHttp() ? window.location.host : 'cataloko.net.pe'));
  const ventas = normalizeWhatsapp(CFG.WHATSAPP_VENTAS);
  const ventasUrl = ventas ? `https://wa.me/${ventas}?text=${encodeURIComponent('Hola, quiero crear mi tienda en Cataloko')}` : '';
  const ctaAttrs = 'href="#crear-tienda" onclick="if (window.kokoOpen) { event.preventDefault(); kokoOpen(); }"';

  const steps = [
    ['Te creamos tu tienda', `Con tu nombre, tu logo y tu enlace: <span class="whitespace-nowrap font-medium text-slate-900">${host}/tu-tienda</span>.`],
    ['Subes tus productos', 'Desde el celular: fotos, precio, precio de oferta y categoría. Marca como agotado lo que ya no tengas.'],
    ['Compartes el enlace', 'En tu estado de WhatsApp, Instagram o TikTok. Tus clientes eligen y te escriben con el pedido listo.']
  ];
  const features = [
    ['link', 'Un enlace propio', 'Fácil de recordar y de poner en tu biografía.'],
    ['images', 'Varias fotos por producto', 'Con precio anterior para mostrar tus ofertas.'],
    ['palette', 'Con tu identidad', 'Logo, colores y fondo de pantalla a tu gusto.'],
    ['smartphone', 'Se administra desde el celular', 'No necesitas computadora ni conocimientos técnicos.']
  ];

  const stat = (icon, key, label, value = '—') => `
    <div class="flex flex-col items-center gap-2 text-center sm:flex-row sm:gap-4 sm:text-left">
      <span class="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-rose-50 text-[#E3263B] sm:h-14 sm:w-14"><i data-lucide="${icon}" class="h-6 w-6 sm:h-7 sm:w-7"></i></span>
      <div><p class="font-display text-2xl font-extrabold leading-none text-[#1E2547] sm:text-[2rem]" ${key ? `data-stat="${key}"` : ''}>${value}</p><p class="mt-1 text-[11px] font-medium leading-tight text-slate-600 sm:text-[15px] lg:whitespace-nowrap">${label}</p></div>
    </div>`;

  box.innerHTML = `
    <section class="hero-home relative overflow-hidden bg-white">
      <!-- Fondo: foto con zona blanca para el texto (computadora) -->
      <div class="pointer-events-none absolute inset-0 hidden bg-[url('/assets/img/portada-fondo-v7.webp')] bg-[length:auto_100%] bg-right bg-no-repeat lg:block" aria-hidden="true"></div>
      <div class="pointer-events-none absolute inset-y-0 left-0 hidden w-[58%] bg-gradient-to-r from-white via-white/90 to-transparent lg:block xl:w-[46%]" aria-hidden="true"></div>
      <svg class="pointer-events-none absolute -left-10 bottom-24 hidden w-[46rem] text-[#E3263B] lg:block" viewBox="0 0 700 160" fill="none" aria-hidden="true">
        <path d="M0 120 C180 40 360 30 700 150" stroke="currentColor" stroke-width="26" stroke-linecap="round" opacity=".9"/>
        <path d="M0 150 C200 80 420 70 700 170" stroke="#FBD5DA" stroke-width="18" stroke-linecap="round"/>
      </svg>

      <div class="relative mx-auto grid max-w-7xl gap-10 px-4 pb-4 pt-8 sm:px-6 lg:grid-cols-[minmax(0,1fr)_19rem_minmax(0,.62fr)] lg:items-center lg:gap-8 lg:pb-48 lg:pt-12">
        <div class="animate-fade">
          <p class="inline-flex items-center gap-2.5 rounded-full bg-rose-50 py-1.5 pl-1.5 pr-4 text-[13px] font-semibold text-[#1E2547] ring-1 ring-rose-100 sm:text-sm">
            <span class="flex h-5 w-7 overflow-hidden rounded-full ring-1 ring-rose-200" aria-hidden="true"><span class="w-1/3 bg-[#D91023]"></span><span class="w-1/3 bg-white"></span><span class="w-1/3 bg-[#D91023]"></span></span>
            Catálogos online para emprendedoras del Perú
          </p>
          <h1 class="mt-6 font-display text-[2.35rem] font-extrabold leading-[1.06] tracking-tight text-[#1E2547] sm:text-[3.4rem]">
            Tu catálogo online.
            <span class="mt-1 block text-[1.75rem] leading-[1.12] sm:text-[2.6rem]">Vende, comparte y recibe pedidos por <span class="whitespace-nowrap text-[#16A34A]">WhatsApp.<span class="ml-2 inline-flex h-9 w-9 -translate-y-1 items-center justify-center rounded-full bg-[#16A34A] align-middle text-white sm:h-11 sm:w-11"><i data-lucide="message-circle" class="h-5 w-5 sm:h-6 sm:w-6"></i></span></span></span>
          </h1>
          <p class="mt-6 max-w-[34rem] text-base leading-relaxed text-slate-600 sm:text-lg">Publica tus productos con fotos y precios en tu propio enlace. Tus clientes arman su pedido y te llega un mensaje con todo: productos, cantidades, total y dirección de entrega.</p>
          <div class="mt-8 flex flex-wrap items-center gap-3 sm:gap-4">
            <a ${ctaAttrs} class="btn rounded-full bg-[#E3263B] px-7 py-3.5 text-base text-white shadow-[0_14px_30px_-12px_rgb(227_38_59/.75)] hover:bg-[#C91F32]">Quiero mi tienda gratis <i data-lucide="arrow-right" class="h-5 w-5"></i></a>
            <a href="#como-funciona" class="btn rounded-full border-2 border-[#1E2547] bg-white/80 px-6 py-3 text-base text-[#1E2547] hover:bg-white"><i data-lucide="circle-play" class="h-5 w-5"></i> Cómo funciona</a>
          </div>
        </div>

        <!-- Celular con las tiendas reales (en el celular va sobre la foto) -->
        <div class="relative -mx-4 sm:-mx-6 lg:mx-0">
          <img src="/assets/img/portada-movil-v7.webp" alt="" class="absolute inset-0 h-full w-full object-cover object-[50%_0%] lg:hidden" loading="eager" aria-hidden="true">
          <div class="relative px-4 pb-6 pt-56 sm:px-6 sm:pt-72 lg:p-0">
            <div class="relative w-[11.5rem] sm:w-[15rem] lg:w-full">
              <div id="heroCarousel" class="group/carousel" role="region" aria-roledescription="carrusel" aria-label="Tiendas en Cataloko">
                <div class="relative">
                  <div id="heroPhone" class="relative aspect-[9/18.5] lg:aspect-[9/16.5] touch-pan-y select-none overflow-hidden rounded-[2.4rem] border-[8px] border-[#1B1D29] bg-[#1B1D29] shadow-[0_40px_80px_-24px_rgb(30_37_71/.55)]">
                    <div class="absolute inset-0">${renderPhoneMock(null)}</div>
                  </div>
                </div>
                <div class="mt-4 flex w-[min(21rem,calc(100vw-2rem))] items-center justify-between gap-3 rounded-2xl bg-white/90 lg:w-auto px-3 py-1 shadow-sm ring-1 ring-slate-200/70 backdrop-blur lg:bg-white/80">
                  <a id="heroCaption" href="#vitrina" class="min-w-0 text-sm text-slate-600 hover:text-[#1E2547]"><span class="block truncate font-semibold text-[#1E2547]">Tu tienda</span><span class="text-slate-500">Así se verá tu catálogo</span></a>
                  <div id="heroDots" class="-mr-2 flex shrink-0"></div>
                </div>
              </div>
            </div>
          </div>
        </div>
        <div class="hidden lg:block" aria-hidden="true"></div>
      </div>

      <!-- Cifras reales -->
      <div class="relative mx-auto max-w-7xl px-4 pb-10 sm:px-6 lg:absolute lg:inset-x-0 lg:bottom-8 lg:pb-0">
        <div id="heroStats" class="grid grid-cols-3 gap-3 rounded-3xl bg-white px-4 py-5 shadow-[0_20px_50px_-20px_rgb(30_37_71/.35)] ring-1 ring-slate-100 sm:gap-6 sm:px-10 sm:py-6 lg:w-fit lg:gap-0 lg:divide-x lg:divide-slate-200">
          <div class="lg:pr-10">${stat('store', 'tiendas', 'Tiendas activas')}</div>
          <div class="lg:px-10">${stat('package', 'productos', 'Productos publicados')}</div>
          <div class="lg:pl-10">${stat('handshake', '', 'Comisión por venta', '0%')}</div>
        </div>
      </div>
    </section>

    <section id="vitrina" class="mx-auto max-w-6xl scroll-mt-20 px-4 py-20 sm:px-6">
      <div class="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <h2 class="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-[2.5rem] sm:leading-tight">Tiendas que ya venden con Cataloko</h2>
          <p class="mt-2 max-w-xl text-slate-600">Entra a cualquiera y recorre el catálogo como lo haría un cliente.</p>
        </div>
      </div>
      <div id="showcaseGrid" class="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        ${'<div class="card overflow-hidden"><div class="skeleton h-28"></div><div class="space-y-3 p-5"><div class="skeleton h-5 w-1/2 rounded"></div><div class="grid grid-cols-3 gap-2"><div class="skeleton aspect-square rounded-xl"></div><div class="skeleton aspect-square rounded-xl"></div><div class="skeleton aspect-square rounded-xl"></div></div></div></div>'.repeat(2)}
      </div>
    </section>

    <section id="como-funciona" class="scroll-mt-20 border-y border-slate-200/80 bg-white">
      <div class="mx-auto grid max-w-6xl items-center gap-14 px-4 py-20 sm:px-6 md:grid-cols-2">
        <div>
          <h2 class="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-[2.5rem] sm:leading-tight">Así funciona</h2>
          <ol class="mt-10 space-y-8">
            ${steps.map(([t, d], i) => `
              <li class="relative flex gap-5">
                <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 border-[#1E2547] font-display text-base font-extrabold text-[#1E2547]">${i + 1}</span>
                <div class="pt-1.5">
                  <h3 class="text-lg font-bold text-slate-900">${t}</h3>
                  <p class="mt-1 leading-relaxed text-slate-600">${d}</p>
                </div>
              </li>`).join('')}
          </ol>
        </div>
        <figure>
          <div class="mx-auto max-w-md overflow-hidden rounded-3xl border border-slate-200 bg-[#EFEAE2] shadow-card">
            <div class="flex items-center gap-3 bg-[#075E54] px-4 py-3 text-white">
              <img src="${BRAND_LOGO}" alt="" class="h-9 w-9 rounded-full bg-white">
              <span class="text-sm font-semibold">Cataloko</span>
            </div>
            <div class="space-y-2 p-4 text-[13px] leading-snug text-slate-800">
              <div class="ml-auto max-w-[85%] rounded-xl rounded-tr-sm bg-[#D9FDD3] px-3 py-2 shadow-sm">
                <p>Hola <b>Cataloko</b>, quiero hacer este pedido:</p>
                <p class="mt-2">• <b>2x</b> Ekos Frescor 150 ml — S/ 136.00<br>• <b>1x</b> Humor Proprio — S/ 70.00</p>
                <p class="mt-2"><b>Total estimado:</b> S/ 206.00<br><b>Nombre:</b> Ana<br><b>Entrega:</b> Av. Arequipa 1450, Lince</p>
                <p class="mt-1 text-right text-[11px] text-slate-500">10:24</p>
              </div>
            </div>
          </div>
          <figcaption class="mx-auto mt-4 max-w-md text-center text-sm text-slate-500">El mensaje que recibe la tienda cuando un cliente confirma su pedido.</figcaption>
        </figure>
      </div>
    </section>

    <section class="mx-auto max-w-6xl px-4 py-20 sm:px-6">
      <h2 class="max-w-xl text-3xl font-extrabold tracking-tight text-slate-900 sm:text-[2.5rem] sm:leading-tight">Lo necesario para vender, sin complicaciones</h2>
      <div class="mt-12 grid gap-x-10 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
        ${features.map(([, t, d], i) => `
          <div class="border-t-2 border-[#1E2547] pt-5">
            <span class="font-display text-sm font-extrabold text-[#E3263B]">0${i + 1}</span>
            <h3 class="mt-2 font-bold text-slate-900">${t}</h3>
            <p class="mt-1 text-sm leading-relaxed text-slate-600">${d}</p>
          </div>`).join('')}
      </div>
    </section>

    <section id="crear-tienda" class="mx-auto max-w-6xl scroll-mt-20 px-4 pb-20 sm:px-6">
      <div class="rounded-[1.75rem] bg-[#1E2547] px-6 py-14 text-white sm:px-14">
        <div class="flex flex-col items-start justify-between gap-8 md:flex-row md:items-center">
          <div>
            <h2 class="text-3xl font-extrabold tracking-tight sm:text-[2.25rem]">Abre tu tienda esta semana</h2>
            <p class="mt-3 max-w-lg leading-relaxed text-white/75">Koko te ayuda a crearla en 2 minutos, sin esperar a nadie. Si prefieres, escríbenos y te ayudamos por WhatsApp.</p>
          </div>
          <div class="flex shrink-0 flex-wrap gap-3">
            <button type="button" onclick="kokoOpen()" class="btn bg-[#E3263B] px-6 py-3.5 text-base text-white hover:bg-[#C91F32]">Crear mi tienda gratis</button>
            ${ventasUrl ? `<a href="${esc(ventasUrl)}" target="_blank" rel="noopener" class="btn border border-white/25 px-6 py-3.5 text-base text-white hover:bg-white/10">Escribir por WhatsApp</a>` : ''}
            <button onclick="openLoginModal()" class="btn border border-white/25 px-6 py-3.5 text-base text-white hover:bg-white/10">Ya tengo tienda</button>
          </div>
        </div>
      </div>

      <form onsubmit="handleQuickSlugSubmit(event)" class="mx-auto mt-12 flex max-w-lg flex-col items-stretch gap-2 sm:flex-row">
        <label class="flex flex-1 items-center overflow-hidden rounded-xl border border-slate-200 bg-white focus-within:border-primary focus-within:ring-4 focus-within:ring-primary/15">
          <span class="sr-only">Nombre de la tienda</span>
          <span class="pl-4 text-slate-400"><i data-lucide="search" class="h-4 w-4"></i></span>
          <input id="quickSlugInput" type="text" placeholder="¿Buscas una tienda? Escribe su nombre" autocapitalize="none" class="w-full bg-transparent px-3 py-3 text-sm text-slate-900 outline-none">
        </label>
        <button type="submit" class="btn-dark px-5 py-3 text-sm">Ir a la tienda</button>
      </form>
    </section>
  `;
  refreshIcons();
  loadShowcase();
}

/** Celular de muestra en la portada: con la primera tienda de la vitrina o una tienda de ejemplo. */
/** Celular de muestra en la portada: la tienda de la vitrina con más fotos (solo productos reales). */
/** Pantalla de una tienda dentro del celular de la portada (solo productos reales). */
function renderPhoneMock(store) {
  const cfg = store ? store.config : { nombre: 'Tu tienda', slogan: 'Tu frase aquí', ...BRAND_THEME };
  const prods = store ? (store.productos || []).filter((p) => p.imagenes && p.imagenes[0]).slice(0, 4) : [];
  const cartBtn = '<span class="flex h-5 w-5 shrink-0 sm:h-6 sm:w-6 items-center justify-center rounded-full bg-primary text-on-primary"><i data-lucide="shopping-cart" class="h-3 w-3"></i></span>';
  const tile = (p) => `<div class="rounded-xl bg-white p-1.5 shadow-[0_2px_8px_-2px_rgb(15_23_42/.12)]">
      <div class="aspect-square overflow-hidden rounded-lg bg-slate-100"><img src="${esc(imgUrl(p.imagenes[0], 300))}" alt="" loading="lazy" draggable="false" class="h-full w-full object-cover" onerror="fallbackImg(this)"></div>
      <p class="mt-1.5 truncate px-0.5 text-[10px] font-medium text-slate-700">${esc(p.nombre)}</p>
      <div class="flex items-center justify-between gap-1 px-0.5"><p class="whitespace-nowrap text-[10px] font-extrabold text-slate-900 sm:text-[11px]">${formatPEN(p.precio)}</p>${cartBtn}</div>
    </div>`;
  const empty = '<div class="rounded-xl bg-white p-1.5"><div class="aspect-square rounded-lg bg-slate-100"></div><div class="mt-1.5 h-2 w-4/5 rounded bg-slate-100"></div><div class="mt-1.5 h-2 w-1/3 rounded bg-slate-100"></div></div>';
  const body = prods.length
    ? `<div class="grid grid-cols-2 content-start gap-2 px-2.5 pt-2.5">${prods.map(tile).join('')}</div>`
    : `<div class="grid grid-cols-2 content-start gap-2 px-2.5 pt-2.5">${empty.repeat(4)}</div>`;
  const logo = cfg.logoUrl
    ? `<img src="${esc(imgUrl(cfg.logoUrl, 200))}" alt="" draggable="false" class="h-9 w-9 shrink-0 rounded-full bg-white object-contain p-0.5" onerror="this.remove()">`
    : `<span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/20 font-display text-sm font-extrabold">${esc((cfg.nombre || '?').slice(0, 1))}</span>`;
  return `
    <div class="flex h-full flex-col bg-slate-50" style="${themeStyle(cfg)}">
      <div class="relative flex items-center gap-2 bg-primary px-3 pb-3 pt-7 text-on-primary"><span class="absolute left-1/2 top-1.5 h-3.5 w-16 -translate-x-1/2 rounded-full bg-[#1B1D29]" aria-hidden="true"></span>
        ${logo}
        <div class="min-w-0 flex-1">
          <p class="truncate text-[12px] font-extrabold leading-tight">${esc(cfg.nombre)}</p>
          <p class="truncate text-[9.5px] opacity-85">${esc(cfg.slogan || 'Catálogo online')}</p>
        </div>
        <span class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#16A34A] text-white"><i data-lucide="message-circle" class="h-3.5 w-3.5"></i></span>
        <span class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white/20"><i data-lucide="shopping-cart" class="h-3.5 w-3.5"></i></span>
      </div>
      <div class="flex-1 overflow-hidden">${body}</div>
      <div class="m-2.5 flex items-center justify-center gap-1.5 rounded-full bg-[#16A34A] px-3 py-2.5 text-[10.5px] font-bold text-white"><i data-lucide="message-circle" class="h-3.5 w-3.5"></i>Enviar pedido por WhatsApp</div>
    </div>`;
}

let heroCarouselTimer = null;

function stopHeroCarousel() {
  if (heroCarouselTimer) clearInterval(heroCarouselTimer);
  heroCarouselTimer = null;
}

/** Carrusel del celular: recorre todas las tiendas; clic abre la tienda. */
function startHeroCarousel(stores) {
  stopHeroCarousel();
  const phone = $('heroPhone');
  const dots = $('heroDots');
  const caption = $('heroCaption');
  const root = $('heroCarousel');
  if (!phone || !stores.length) return;

  phone.innerHTML = stores.map((st, i) => `
    <a href="/${esc(st.config.slug)}" onclick="event.preventDefault(); openPublicStoreSlug(${jsArg(st.config.slug)})"
       data-slide="${i}" draggable="false" aria-label="Abrir la tienda ${esc(st.config.nombre)}" ${i ? 'tabindex="-1" aria-hidden="true"' : ''}
       class="absolute inset-0 block transition-opacity duration-[400ms] ease-out ${i ? 'pointer-events-none opacity-0' : 'opacity-100'}">${renderPhoneMock(st)}</a>`).join('');
  dots.innerHTML = stores.length > 1 ? stores.map((st, i) => `
    <button type="button" data-dot="${i}" onclick="showHeroSlide(${i}, true)" aria-label="Ver ${esc(st.config.nombre)}"
      class="flex h-11 w-7 items-center justify-center"><span class="h-2 rounded-full transition-all duration-300 ${i ? 'w-2 bg-slate-300' : 'w-5 bg-[#E3263B]'}"></span></button>`).join('') : '';

  let current = 0;
  const setCaption = (st) => {
    caption.href = `/${st.config.slug}`;
    caption.onclick = (e) => { e.preventDefault(); openPublicStoreSlug(st.config.slug); };
    caption.innerHTML = `<span class="block truncate font-semibold text-[#1E2547]">${esc(st.config.nombre)}</span><span class="font-medium text-[#E3263B]">Ver tienda →</span>`;
  };
  window.showHeroSlide = (idx, manual = false) => {
    const slides = phone.querySelectorAll('[data-slide]');
    if (!slides.length) return;
    current = (idx + slides.length) % slides.length;
    slides.forEach((el, i) => {
      const on = i === current;
      el.classList.toggle('opacity-100', on);
      el.classList.toggle('opacity-0', !on);
      el.classList.toggle('pointer-events-none', !on);
      if (on) { el.removeAttribute('tabindex'); el.removeAttribute('aria-hidden'); }
      else { el.setAttribute('tabindex', '-1'); el.setAttribute('aria-hidden', 'true'); }
    });
    dots.querySelectorAll('[data-dot] span').forEach((d, i) => {
      d.className = `h-2 rounded-full transition-all duration-300 ${i === current ? 'w-5 bg-[#E3263B]' : 'w-2 bg-slate-300'}`;
    });
    setCaption(stores[current]);
    if (manual) restart();
  };
  setCaption(stores[0]);

  // Avance automático cada 4,5 s; se detiene al pasar el mouse/enfocar y si se pidió reducir movimiento
  const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let paused = false;
  const restart = () => {
    stopHeroCarousel();
    if (reduced || stores.length < 2) return;
    heroCarouselTimer = setInterval(() => {
      if (!document.body.contains(phone)) return stopHeroCarousel();
      if (!paused && !document.hidden) window.showHeroSlide(current + 1);
    }, 4500);
  };
  // Deslizar con el dedo o arrastrar con el mouse para pasar de tienda
  let startX = null, startY = 0, dragged = false;
  phone.ondragstart = (e) => e.preventDefault();
  phone.onpointerdown = (e) => {
    if (stores.length < 2 || (e.pointerType === 'mouse' && e.button !== 0)) return;
    startX = e.clientX; startY = e.clientY; dragged = false;
  };
  phone.onpointermove = (e) => {
    if (startX === null) return;
    if (Math.abs(e.clientX - startX) > 8 && Math.abs(e.clientX - startX) > Math.abs(e.clientY - startY)) dragged = true;
  };
  const endDrag = (e) => {
    if (startX === null) return;
    const dx = e.clientX - startX;
    startX = null;
    if (dragged && Math.abs(dx) > 40) window.showHeroSlide(current + (dx < 0 ? 1 : -1), true);
  };
  phone.onpointerup = endDrag;
  phone.onpointercancel = () => { startX = null; };
  phone.onpointerleave = endDrag;
  // Un arrastre no debe abrir la tienda
  phone.addEventListener('click', (e) => { if (dragged) { e.preventDefault(); e.stopImmediatePropagation(); dragged = false; } }, true);
  root.onmouseenter = () => { paused = true; };
  root.onmouseleave = () => { paused = false; };
  root.onfocusin = () => { paused = true; };
  root.onfocusout = () => { paused = false; };
  restart();
}

/** Tarjeta de la vitrina: la tienda como se ve hoy (su portada grande, su logo, su color y sus fotos). */
function renderShowcaseCard(store) {
  const cfg = store.config;
  const prods = (store.productos || []).filter((p) => p.imagenes && p.imagenes[0]);
  // Portada: la que eligió la tienda; si no tiene, la foto de su primer producto
  const cover = (typeof storePortadas === 'function' ? storePortadas(cfg)[0] : cfg.bannerUrl) || (prods[0] && prods[0].imagenes[0]) || '';
  const fromProduct = cover && prods[0] && cover === prods[0].imagenes[0];
  const thumbs = prods.slice(fromProduct ? 1 : 0, (fromProduct ? 1 : 0) + 3);
  const thumbsHtml = thumbs.map((p) => `<span class="aspect-square overflow-hidden rounded-xl bg-primary/5"><img src="${esc(imgUrl(p.imagenes[0], 400))}" alt="${esc(p.nombre)}" loading="lazy" decoding="async" class="h-full w-full object-cover transition duration-500 group-hover:scale-105" onerror="fallbackImg(this)"></span>`).join('');
  const logo = cfg.logoUrl
    ? `<span class="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-white shadow-lg ring-4 ring-white"><img src="${esc(imgUrl(cfg.logoUrl, 160))}" alt="" class="h-full w-full object-contain p-1" onerror="this.parentNode.remove()"></span>`
    : `<span class="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-primary font-display text-2xl font-extrabold text-on-primary shadow-lg ring-4 ring-white">${esc(initials(cfg.nombre || '?'))}</span>`;
  const open = openStatus(cfg);
  const place = locationLabel(cfg);
  return `
    <a href="/${esc(cfg.slug)}" onclick="event.preventDefault(); openPublicStoreSlug(${jsArg(cfg.slug)})" class="card group flex flex-col overflow-hidden transition duration-300 hover:-translate-y-1 hover:shadow-lift" style="${themeStyle(cfg)}">
      <div class="relative aspect-[16/10] overflow-hidden bg-primary">
        ${cover ? `<img src="${esc(imgUrl(cover, 900))}" alt="" loading="lazy" decoding="async" class="h-full w-full object-cover transition duration-700 group-hover:scale-[1.04]" onerror="this.remove()">` : ''}
        <span class="absolute inset-0 bg-gradient-to-t from-black/55 via-black/5 to-transparent"></span>
        ${open ? `<span class="absolute right-3 top-3 rounded-full px-2.5 py-1 text-[11px] font-semibold shadow ${open.open ? 'bg-emerald-50 text-emerald-700' : 'bg-white/90 text-slate-600'}">${open.open ? 'Abierto ahora' : 'Cerrado'}</span>` : ''}
        <div class="absolute inset-x-4 bottom-3 flex items-end gap-3">
          ${logo}
          <div class="min-w-0 pb-1 text-white drop-shadow">
            <h3 class="truncate font-display text-lg font-extrabold leading-tight tracking-tight">${esc(cfg.nombre)}</h3>
            ${place ? `<p class="truncate text-xs font-medium text-white/85">${esc(place)}</p>` : ''}
          </div>
        </div>
      </div>
      <div class="flex flex-1 flex-col p-4 sm:p-5">
        ${cfg.slogan ? `<p class="line-clamp-2 text-sm text-slate-600">${esc(cfg.slogan)}</p>` : ''}
        ${thumbsHtml ? `<div class="mt-4 grid grid-cols-3 gap-2">${thumbsHtml}</div>` : ''}
        <div class="mt-auto flex justify-end pt-4">
          <span class="rounded-full bg-primary px-4 py-2 text-xs font-bold text-on-primary transition group-hover:brightness-110">Ver catálogo →</span>
        </div>
      </div>
    </a>`;
}

function showcaseInviteCard() {
  return `
    <a href="#crear-tienda" class="group flex min-h-[18rem] flex-col justify-between rounded-2xl border border-dashed border-slate-300 bg-white/60 p-6 transition hover:border-[#1E2547] hover:bg-white">
      <div>
        <h3 class="text-lg font-bold text-slate-900">Tu tienda podría estar aquí</h3>
        <p class="mt-2 text-sm leading-relaxed text-slate-600">Cada tienda nueva aparece en esta vitrina para que más clientes la descubran.</p>
      </div>
      <span class="inline-flex items-center gap-1 text-sm font-semibold text-[#1E2547]">Quiero mi tienda <i data-lucide="arrow-right" class="h-4 w-4 transition group-hover:translate-x-0.5"></i></span>
    </a>`;
}

/** Tiendas de la vitrina: todas las activas (backend) o, si aún no está disponible, la lista de config.js. */
async function fetchShowcaseStores() {
  const fromList = (data) => (data && data.ok && Array.isArray(data.tiendas) ? data.tiendas.map((t) => ({
    ok: true,
    config: t.config,
    totalProductos: t.totalProductos,
    productos: (t.productos || []).map((p) => ({ nombre: p.nombre, precio: p.precio, imagenes: p.imagen ? [p.imagen] : [] }))
  })) : null);

  if (isHttp()) {
    try {
      const res = await fetch('/api/vitrina', { cache: 'no-store' }); // siempre lo último que guardó cada tienda
      if ((res.headers.get('content-type') || '').includes('application/json')) {
        const list = fromList(await res.json());
        if (list) return list;
      }
    } catch (e) {}
  }
  try {
    const list = fromList(await apiGet({ action: 'listStores' }));
    if (list) return list;
  } catch (e) {}

  // Respaldo: tiendas listadas en assets/config.js
  const slugs = (CFG.VITRINA || []).map(normalizeSlug).filter(Boolean);
  return (await Promise.all(slugs.map(async (slug) => {
    const cached = getCachedStore(slug);
    if (cached && cached.ok) return cached;
    try {
      const res = await apiGetStore(slug);
      if (res && res.ok) {
        setCachedStore(slug, res);
        return res;
      }
    } catch (e) {}
    return null;
  }))).filter(Boolean);
}

async function loadShowcase() {
  // Solo se muestran las tiendas que ya tienen productos publicados
  const stores = (await fetchShowcaseStores()).filter((st) => (st.totalProductos ?? (st.productos || []).length) > 0);
  const grid = $('showcaseGrid');
  if (!grid || currentSlug) return; // la persona ya entró a una tienda
  grid.innerHTML = stores.map(renderShowcaseCard).join('') + showcaseInviteCard();
  // Carrusel con todas las tiendas (primero las que ya tienen fotos)
  const photos = (st) => (st.productos || []).filter((p) => p.imagenes && p.imagenes[0]).length;
  startHeroCarousel(stores.slice().sort((a, b) => photos(b) - photos(a)));
  // Cifras reales de la plataforma
  const totalProducts = stores.reduce((n, st) => n + (st.totalProductos ?? (st.productos || []).length), 0);
  const statT = document.querySelector('[data-stat="tiendas"]');
  const statP = document.querySelector('[data-stat="productos"]');
  if (statT) statT.textContent = stores.length || '—';
  if (statP) statP.textContent = totalProducts || '—';
  refreshIcons();
}

function renderStoreLoading(slug) {
  applyBackdrop(null);
  clearPlantilla();
  show('storeContent', false);
  const box = $('storeStatusBox');
  show(box, true);
  box.innerHTML = `
    <div class="mx-auto max-w-6xl space-y-5 px-4 py-6 sm:px-6" aria-busy="true" aria-label="Cargando /${esc(slug)}">
      <div class="skeleton h-48 rounded-3xl sm:h-64"></div>
      <div class="flex gap-2">${'<div class="skeleton h-9 w-24 rounded-full"></div>'.repeat(3)}</div>
      <div class="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">
        ${'<div class="space-y-2"><div class="skeleton aspect-square rounded-2xl"></div><div class="skeleton h-4 w-3/4 rounded"></div><div class="skeleton h-4 w-1/3 rounded"></div></div>'.repeat(4)}
      </div>
    </div>`;
}

function renderStoreErrorState(title, message, showLoginBtn = false) {
  setStoreChrome(null);
  show('storeContent', false);
  show('floatingCartBar', false);
  const box = $('storeStatusBox');
  show(box, true);
  box.innerHTML = `
    <div class="card animate-fade mx-4 my-10 max-w-lg space-y-3 p-8 text-center sm:mx-auto">
      <div class="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-600"><i data-lucide="store" class="h-6 w-6"></i></div>
      <h2 class="text-lg font-bold text-slate-900 sm:text-xl">${esc(title)}</h2>
      <p class="mx-auto max-w-md text-sm text-slate-600">${esc(message)}</p>
      <div class="flex flex-wrap justify-center gap-2 pt-2">
        <a href="/" onclick="event.preventDefault(); openHome()" class="btn-soft px-4 py-2 text-sm">Ir al inicio</a>
        ${showLoginBtn ? `<button onclick="openLoginModal()" class="btn-dark px-4 py-2 text-sm">Acceso para tiendas</button>` : ''}
      </div>
    </div>`;
  refreshIcons();
}

function openHome() {
  currentSlug = '';
  try { window.history.pushState({}, '', isHttp() ? '/' : window.location.pathname.split('?')[0]); } catch (e) {}
  showStoreMode();
  renderStoreWelcomeNoSlug();
}

async function loadPublicStore(slug) {
  stopHeroCarousel();
  checkout.ship = '';
  checkout.pay = '';
  selectedCatId = 'all';
  searchTerm = '';
  $('searchDesktop').value = '';
  $('searchMobile').value = '';
  cartItems = loadCart(slug);
  updateCartBadge();

  const cached = getCachedStore(slug);
  if (cached && cached.ok) {
    storeData = cached;
    withPanelDraft();
    renderActiveStore();
    avisarPanelListo();
  } else {
    storeData = null;
    renderStoreLoading(slug);
  }

  try {
    const res = await apiGetStore(slug);
    if (slug !== currentSlug) return; // el usuario cambió de tienda mientras cargaba
    if (!res.ok) {
      clearCachedStore(slug);
      if (res.movedTo && slugify(res.movedTo) === res.movedTo) {
        // La tienda cambió de dirección: se abre la nueva
        const u = new URL(location.href);
        if (u.searchParams.has('tienda')) u.searchParams.set('tienda', res.movedTo);
        else u.pathname = '/' + res.movedTo;
        location.replace(u.href);
        return;
      }
      if (res.notFound) renderStoreErrorState('Tienda no encontrada', res.error || `No existe una tienda con el enlace /${slug}.`);
      else if (res.suspended) renderStoreErrorState('Tienda no disponible', res.error || 'Esta tienda no está disponible por el momento.');
      else renderStoreErrorState('No se pudo cargar la tienda', res.error || 'Inténtalo nuevamente en unos minutos.');
      return;
    }
    storeData = res;
    setCachedStore(slug, res);
    withPanelDraft();
    renderActiveStore();
    avisarPanelListo();
  } catch (err) {
    if (!storeData) renderStoreErrorState('Error de conexión', 'Revisa tu conexión a internet e inténtalo nuevamente.');
  }
}

function productBadge(p) {
  const pct = discountPct(p);
  if (pct) return `-${pct}%`;
  return p.destacado ? 'Destacado' : '';
}

let glassDetailId = '';
function openGlassDetail(prodId) {
  const p = ((storeData && storeData.productos) || []).find((x) => x.id === prodId);
  if (!p) return;
  glassDetailId = p.id;
  const card = $('glassDetail');
  Object.entries({
    theme: activeTpl.theme || 'light',
    'product-id': p.id,
    title: p.nombre,
    category: getStoreCategoryName(p.idCat),
    description: p.descripcion || '',
    images: (p.imagenes || []).map((u) => imgUrl(u, 900)).join('|'),
    price: p.precio,
    'old-price': discountPct(p) ? p.precioAnterior : ''
  }).forEach(([k, val]) => card.setAttribute(k, String(val ?? '')));
  if (card.reset) card.reset();
  show('glassDetailModal', true);
  lockScroll(true);
  refreshIcons();
}

function closeGlassDetail() {
  show('glassDetailModal', false);
  lockScroll(false);
}

// Eventos de los componentes de vidrio → pedido real
document.addEventListener('add-to-cart', (e) => {
  const d = e.detail || {};
  if (d.id) addToCartById(d.id, Math.max(1, Number(d.qty) || 1));
});
document.addEventListener('open-product', (e) => {
  if (e.detail && e.detail.id) openGlassDetail(e.detail.id);
});

/* ---- Compartir un producto (enlace /tienda?producto=ID con su foto y precio en WhatsApp) ---- */
function productShareUrl(id) {
  const u = new URL(storeUrl(currentSlug));
  u.searchParams.set('producto', id);
  return u.toString();
}

async function shareProduct(id) {
  const p = ((storeData && storeData.productos) || []).find((x) => x.id === id);
  if (!p) return;
  const url = productShareUrl(id);
  const text = `${niceName(p.nombre)} · ${formatPEN(p.precio)} — ${storeData.config.nombre}`;
  if (navigator.share) {
    try {
      await navigator.share({ title: text, text, url });
      return;
    } catch (e) {
      if (e && e.name === 'AbortError') return;
    }
  }
  window.open(`https://wa.me/?text=${encodeURIComponent(`${text}\n${url}`)}`, '_blank', 'noopener');
}

/** Si el enlace trae ?producto=ID, abre ese producto una sola vez. */
function openDeepLinkedProduct() {
  const params = new URLSearchParams(window.location.search);
  const id = params.get('producto');
  if (!id || !storeData) return;
  if (!(storeData.productos || []).some((p) => p.id === id)) return;
  params.delete('producto');
  const q = params.toString();
  history.replaceState(history.state, '', window.location.pathname + (q ? `?${q}` : '') + window.location.hash);
  setTimeout(() => openTplDetail(id), 250);
}

/** Cuenta una visita al catálogo (una vez por pestaña; no cuenta a la dueña ni al administrador). */
function contarVisita(slug) {
  if (!slug || !isHttp()) return;
  const u = session && session.user;
  if (u && (u.rol === 'SUPER_ADMIN' || u.slug === slug)) return;
  const key = 'plat_visita_' + slug;
  try { if (sessionStorage.getItem(key)) return; sessionStorage.setItem(key, '1'); } catch (e) {}
  const body = JSON.stringify({ action: 'visita', slug });
  try {
    if (navigator.sendBeacon && navigator.sendBeacon(API_URL, new Blob([body], { type: 'application/json' }))) return;
  } catch (e) {}
  fetch(API_URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, keepalive: true }).catch(() => {});
}

/* ---- "Conectados ahora": cada pestaña abierta avisa cada 45 s qué está viendo ---- */
let pulsoDonde = '';
let pulsoTimer = null;
const pulsoPestana = (() => {
  try {
    let id = sessionStorage.getItem('plat_pestana');
    if (!id) { id = Math.random().toString(36).slice(2, 12); sessionStorage.setItem('plat_pestana', id); }
    return id;
  } catch (e) { return Math.random().toString(36).slice(2, 12); }
})();
function enviarPulso() {
  if (!pulsoDonde || !isHttp() || document.visibilityState !== 'visible') return;
  const body = { action: 'pulso', slug: pulsoDonde, pestana: pulsoPestana };
  if (pulsoDonde === '_panel' && session && session.token) body.token = session.token;
  fetch(API_URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), keepalive: true }).catch(() => {});
}
function marcarPresencia(donde) {
  if (donde === pulsoDonde) return;
  pulsoDonde = donde;
  enviarPulso();
  if (!pulsoTimer) {
    pulsoTimer = setInterval(enviarPulso, 45000);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') enviarPulso(); });
  }
}

function renderActiveStore() {
  if (!storeData || !storeData.config) return;
  const cfg = storeData.config;
  document.title = `${cfg.nombre} · Catálogo online`;
  const metaDesc = document.querySelector('meta[name="description"]');
  if (metaDesc) metaDesc.setAttribute('content', cfg.slogan || `Catálogo de ${cfg.nombre}. Haz tu pedido por WhatsApp.`);
  applyStoreTheme(cfg);
  applyBackdrop(cfg.redes && cfg.redes.fondo, cfg);
  applyPlantilla(cfg);
  setFavicon(cfg.logoUrl ? imgUrl(cfg.logoUrl, 64) : BRAND_FAVICON);
  setStoreChrome(cfg);

  show('storeStatusBox', false);
  show('storeContent', true);

  if (!PANEL_PREVIEW) {
    contarVisita(currentSlug);
    marcarPresencia(currentSlug);
  }
  renderStoreHero(cfg);
  renderStoreCategories();
  renderStoreProducts();
  updateCartBadge();
  refreshIcons();
  openDeepLinkedProduct();
}

function renderStoreHero(cfg) {
  const tpl = tplRenderer();
  if (tpl) return tpl.hero(cfg, activeTpl);
  const hero = $('heroContainer');
  const phone = normalizeWhatsapp(cfg.whatsapp);
  const count = (storeData.productos || []).length;
  const cv = tplCover(cfg); // título, texto y botón del panel (vacíos = nombre, frase y "Ver N productos")
  const place = locationLabel(cfg);
  const placeLine = (place ? `<p class="mt-3 text-sm font-medium opacity-90">${esc(place)}</p>` : '') + openStatusPill(cfg, 'mt-3 on-dark');
  const actions = `
    <div class="mt-6 flex flex-wrap gap-2">
      ${count ? `<a href="#catalogGridSection" class="btn bg-white px-5 py-2.5 text-sm text-slate-900 hover:bg-white/90">${esc(cv.boton || `Ver ${count} producto${count === 1 ? '' : 's'}`)}</a>` : ''}
      ${phone ? `<a href="https://wa.me/${phone}" target="_blank" rel="noopener" class="btn border border-white/40 px-5 py-2.5 text-sm text-white hover:bg-white/10">Escribir por WhatsApp</a>` : ''}
    </div>`;

  if (cfg.bannerUrl) {
    hero.innerHTML = `
      <div class="relative overflow-hidden rounded-3xl bg-slate-200 shadow-card">
        <img src="${esc(cfg.bannerUrl)}" alt="" class="h-60 w-full object-cover sm:h-80" onerror="fallbackImg(this)">
        <div class="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-950/30 to-transparent sm:bg-gradient-to-r sm:from-slate-950/70 sm:via-slate-950/35"></div>
        <div class="absolute inset-x-0 bottom-0 p-6 text-white sm:inset-y-0 sm:flex sm:max-w-xl sm:flex-col sm:justify-center sm:p-10">
          <h1 class="text-3xl font-extrabold leading-tight tracking-tight sm:text-5xl">${esc(cv.titulo)}</h1>
          ${cv.texto ? `<p class="mt-2 max-w-md text-sm text-white/85 sm:text-base">${esc(cv.texto)}</p>` : ''}
          ${placeLine}
          <div class="hidden sm:block">${actions}</div>
        </div>
      </div>`;
  } else {
    hero.innerHTML = `
      <div class="rounded-3xl bg-primary px-6 py-10 text-on-primary shadow-card sm:px-10 sm:py-14">
        <div class="max-w-2xl">
          <h1 class="text-3xl font-extrabold leading-tight tracking-tight sm:text-5xl">${esc(cv.titulo)}</h1>
          ${cv.texto ? `<p class="mt-2 max-w-md text-sm opacity-85 sm:text-base">${esc(cv.texto)}</p>` : ''}
          ${placeLine}
          ${actions}
        </div>
      </div>`;
  }
}

function getStoreCategoryName(catId) {
  const found = ((storeData && storeData.categorias) || []).find((c) => c.id === catId);
  return found ? found.nombre : '';
}

function renderStoreCategories() {
  const tpl = tplRenderer();
  if (tpl) return tpl.categories(activeTpl);
  const products = (storeData && storeData.productos) || [];
  // Solo categorías con productos; si hay una sola no tiene sentido mostrar filtros
  const cats = ((storeData && storeData.categorias) || []).filter((c) => products.some((p) => p.idCat === c.id));
  show('categorySection', cats.length > 1);
  if (cats.length <= 1) {
    selectedCatId = 'all';
    $('categoryChips').innerHTML = '';
    return;
  }

  const chip = (id, label, img) => `
    <button onclick="filterByCategory(${jsArg(id)})" class="${selectedCatId === id ? 'chip-on' : 'chip-off'}">
      ${img ? `<img src="${esc(img)}" alt="" class="h-5 w-5 rounded-full object-cover" onerror="this.remove()">` : ''}
      <span>${esc(label)}</span>
    </button>`;
  $('categoryChips').innerHTML = chip('all', 'Todos') + cats.map((c) => chip(c.id, c.nombre, c.imagen)).join('');
}

function filterByCategory(catId) {
  selectedCatId = catId;
  renderStoreCategories();
  renderStoreProducts();
  const grid = $('catalogGridSection');
  if (grid.getBoundingClientRect().top < 0) grid.scrollIntoView({ behavior: 'smooth' });
}

function handleSearchInput(val) {
  searchTerm = val.trim().toLowerCase();
  $('searchDesktop').value = val;
  $('searchMobile').value = val;
  renderStoreProducts();
}

function renderStoreProducts() {
  const tpl = tplRenderer();
  if (tpl) {
    tpl.products(activeTpl);
    refreshIcons();
    return;
  }
  const grid = $('storeProductGrid');
  grid.className = 'grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4';
  const list = (storeData && storeData.productos) || [];

  const filtered = list
    .filter((p) => {
      const okCat = selectedCatId === 'all' || p.idCat === selectedCatId;
      const text = `${p.nombre || ''} ${p.descripcion || ''}`.toLowerCase();
      return okCat && (!searchTerm || text.includes(searchTerm));
    })
    .sort((a, b) => Number(!!b.destacado) - Number(!!a.destacado));

  $('catalogTitle').textContent = searchTerm
    ? 'Resultados'
    : selectedCatId === 'all' ? 'Catálogo' : getStoreCategoryName(selectedCatId) || 'Catálogo';
  $('storeProductCount').textContent = ''; // sin contador: se ve solo (AGENTS.md regla 7)

  if (filtered.length === 0) {
    grid.innerHTML = `
      <div class="col-span-full rounded-3xl border border-dashed border-slate-300 bg-white/60 py-14 text-center">
        <i data-lucide="search-x" class="mx-auto h-8 w-8 text-slate-300"></i>
        <p class="mt-3 text-sm font-semibold text-slate-700">${list.length ? 'No encontramos productos' : 'Pronto habrá productos aquí'}</p>
        <p class="mt-1 text-sm text-slate-500">${list.length ? 'Prueba con otra palabra o categoría.' : 'Vuelve en unos días.'}</p>
      </div>`;
    refreshIcons();
    return;
  }

  grid.innerHTML = filtered.map((p, idx) => {
    const imgs = Array.isArray(p.imagenes) ? p.imagenes : [];
    const pct = discountPct(p);
    const catName = getStoreCategoryName(p.idCat);
    const inCart = (cartItems.find((i) => i.prodId === p.id) || {}).qty || 0;

    return `
      <article class="product-card group flex flex-col">
        <button onclick="openProductDetailModal(${jsArg(p.id)})" class="relative block aspect-square overflow-hidden rounded-2xl bg-white shadow-card" aria-label="Ver ${esc(p.nombre)}">
          ${imgs[0] ? `<img src="${esc(imgUrl(imgs[0], 500))}" alt="${esc(p.nombre)}" ${idx < 4 ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async" onerror="fallbackImg(this)" class="h-full w-full object-cover transition duration-500 group-hover:scale-105">`
                   : `<span class="flex h-full w-full items-center justify-center bg-slate-100 text-slate-300"><i data-lucide="image" class="h-8 w-8"></i></span>`}
          <span class="absolute left-2.5 top-2.5 flex flex-col items-start gap-1">
            ${pct ? `<span class="rounded-lg bg-accent px-2 py-0.5 text-[11px] font-bold text-on-accent">-${pct}%</span>` : ''}
            ${p.destacado ? `<span class="rounded-lg bg-white/90 px-2 py-0.5 text-[11px] font-bold text-slate-800 backdrop-blur">Destacado</span>` : ''}
          </span>
          ${imgs.length > 1 ? `<span class="absolute bottom-2.5 left-2.5 flex items-center gap-1 rounded-lg bg-slate-900/60 px-2 py-0.5 text-[10px] font-semibold text-white backdrop-blur"><i data-lucide="images" class="h-3 w-3"></i> ${imgs.length}</span>` : ''}
        </button>
        <div class="flex flex-1 items-start justify-between gap-2 px-0.5 pt-3">
          <div class="min-w-0">
            ${catName ? `<p class="truncate text-[11px] font-semibold uppercase tracking-wide text-slate-400">${esc(catName)}</p>` : ''}
            <h3 class="line-clamp-2 cursor-pointer text-sm font-semibold leading-snug text-slate-900 hover:text-primary sm:text-[15px]" onclick="openProductDetailModal(${jsArg(p.id)})">${esc(p.nombre)}</h3>
            <div class="mt-1 flex flex-wrap items-baseline gap-x-2">
              <span class="font-display text-base font-extrabold text-slate-900">${formatPEN(p.precio)}</span>
              ${pct ? `<span class="text-xs text-slate-400 line-through">${formatPEN(p.precioAnterior)}</span>` : ''}
            </div>
          </div>
          <button onclick="addToCartById(${jsArg(p.id)}, 1)" class="btn-primary relative h-10 w-10 shrink-0 rounded-full p-0 shadow-card" aria-label="Agregar ${esc(p.nombre)} al pedido">
            <i data-lucide="plus" class="h-5 w-5"></i>
            ${inCart ? `<span class="absolute -right-1 -top-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-accent px-1 text-[10px] font-bold text-on-accent ring-2 ring-white">${inCart}</span>` : ''}
          </button>
        </div>
      </article>`;
  }).join('');
  refreshIcons();
}

/* ==================== DETALLE DE PRODUCTO ==================== */
function openProductDetailModal(prodId) {
  const p = ((storeData && storeData.productos) || []).find((x) => x.id === prodId);
  if (!p) return;
  activeDetailProduct = p;
  activeDetailPhotoIdx = 0;
  activeDetailQty = 1;

  const catName = getStoreCategoryName(p.idCat);
  $('detailCatBadge').textContent = activeTpl.id === 'clasico' ? catName : niceName(catName);
  show('detailCatBadge', !!catName);
  $('detailTitle').textContent = activeTpl.id === 'clasico' ? p.nombre : niceName(p.nombre);
  $('detailPriceVal').textContent = formatPEN(p.precio);
  $('detailDescText').textContent = p.descripcion || '';
  $('detailQtyDisplay').textContent = '1';

  const pct = discountPct(p);
  $('detailOldPriceVal').textContent = pct ? formatPEN(p.precioAnterior) : '';
  $('detailDiscBadge').textContent = pct ? `-${pct}%` : '';
  show('detailDiscBadge', !!pct);

  renderDetailGallery();
  show('productDetailModal', true);
  lockScroll(true);
  refreshIcons();
}

function renderDetailGallery() {
  if (!activeDetailProduct) return;
  const imgs = Array.isArray(activeDetailProduct.imagenes) ? activeDetailProduct.imagenes : [];
  const main = $('detailMainPhoto');
  main.classList.remove('opacity-0');
  main.onerror = () => fallbackImg(main);
  main.src = imgUrl(imgs[activeDetailPhotoIdx] || '', 900);
  main.alt = activeDetailProduct.nombre;

  const multi = imgs.length > 1;
  show('detailPrevPhoto', multi);
  show('detailNextPhoto', multi);
  $('detailThumbRow').innerHTML = multi ? imgs.map((url, idx) => `
    <button onclick="selectDetailPhoto(${idx})" class="h-16 w-16 shrink-0 overflow-hidden rounded-xl border-2 transition ${idx === activeDetailPhotoIdx ? 'border-primary' : 'border-transparent opacity-60 hover:opacity-100'}" aria-label="Foto ${idx + 1}">
      <img src="${esc(imgUrl(url, 160))}" alt="" class="h-full w-full object-cover" onerror="fallbackImg(this)">
    </button>`).join('') : '';
}

function selectDetailPhoto(idx) {
  activeDetailPhotoIdx = idx;
  renderDetailGallery();
}

function stepDetailPhoto(dir) {
  const imgs = (activeDetailProduct && activeDetailProduct.imagenes) || [];
  if (!imgs.length) return;
  activeDetailPhotoIdx = (activeDetailPhotoIdx + dir + imgs.length) % imgs.length;
  renderDetailGallery();
}

function changeDetailQty(delta) {
  activeDetailQty = Math.max(1, activeDetailQty + delta);
  $('detailQtyDisplay').textContent = activeDetailQty;
}

function addDetailProductToCart() {
  if (!activeDetailProduct) return;
  addToCartById(activeDetailProduct.id, activeDetailQty);
  closeProductDetailModal();
}

function closeProductDetailModal() {
  show('productDetailModal', false);
  lockScroll(false);
}

/* ==================== PEDIDO (CARRITO) Y WHATSAPP ==================== */
function loadCart(slug) {
  try {
    const raw = localStorage.getItem(CART_STORAGE_PREFIX + slug);
    const items = raw ? JSON.parse(raw) : [];
    return Array.isArray(items) ? items.filter((i) => i && i.prodId && i.qty > 0) : [];
  } catch (e) {
    return [];
  }
}

function saveCart() {
  if (!currentSlug) return;
  try { localStorage.setItem(CART_STORAGE_PREFIX + currentSlug, JSON.stringify(cartItems)); } catch (e) {}
}

function cartLines() {
  const products = (storeData && storeData.productos) || [];
  return cartItems
    .map((item) => ({ item, p: products.find((x) => x.id === item.prodId) }))
    .filter((l) => l.p);
}

function cartTotals() {
  return cartLines().reduce((acc, { item, p }) => ({
    qty: acc.qty + item.qty,
    total: acc.total + Number(p.precio) * item.qty
  }), { qty: 0, total: 0 });
}

function addToCartById(prodId, qty) {
  const existing = cartItems.find((i) => i.prodId === prodId);
  if (existing) existing.qty += qty;
  else cartItems.push({ prodId, qty });
  saveCart();
  updateCartBadge(true);
  renderStoreProducts();
  showToast('Agregado a tu pedido', 'success');
}

function updateCartBadge(pop = false) {
  const { qty, total } = storeData ? cartTotals() : { qty: 0, total: 0 };
  const badge = $('cartBadge');
  badge.textContent = qty;
  show(badge, qty > 0);
  if (pop) {
    badge.classList.remove('pop');
    void badge.offsetWidth;
    badge.classList.add('pop');
  }
  $('floatingCartCount').textContent = `${qty} producto${qty === 1 ? '' : 's'}`;
  $('floatingCartTotal').textContent = formatPEN(total);
  const storeVisible = !$('storeMode').classList.contains('is-hidden') && !!storeData;
  const ownBar = storeVisible ? tplChrome() : false; // algunas plantillas traen su propia barra de pedido
  const barVisible = storeVisible && qty > 0 && !ownBar;
  show('floatingCartBar', barVisible);
  document.body.style.paddingBottom = barVisible || ownBar ? '5.5rem' : '';
}

function openCartDrawer() {
  const buyer = loadBuyer();
  if (!$('buyerNameInput').value && buyer.nombre) $('buyerNameInput').value = buyer.nombre;
  if (!$('buyerAddressInput').value && buyer.direccion) $('buyerAddressInput').value = buyer.direccion;
  renderCartDrawer();
  show('cartDrawer', true);
  lockScroll(true);
  refreshIcons();
}

function closeCartDrawer() {
  show('cartDrawer', false);
  lockScroll(false);
}

function renderCartDrawer() {
  const container = $('cartListContainer');
  const lines = cartLines();

  if (lines.length === 0) {
    container.innerHTML = `
      <div class="flex flex-col items-center justify-center py-16 text-center">
        <p class="font-display font-bold text-slate-800">Tu pedido está vacío</p>
        <p class="mt-1 text-sm text-slate-500">Agrega productos con el botón +.</p>
        <button onclick="closeCartDrawer()" class="btn-soft mt-5 px-4 py-2 text-sm">Seguir viendo</button>
      </div>`;
    show('cartCheckoutBox', false);
    show('cartSendBar', false);
    refreshIcons();
    return;
  }

  show('cartCheckoutBox', true);
  show('cartSendBar', true);
  container.innerHTML = lines.map(({ item, p }) => {
    const cover = (p.imagenes && p.imagenes[0]) || '';
    return `
      <div class="flex gap-3 rounded-2xl border border-slate-100 bg-white p-3 shadow-card">
        <div class="h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-slate-100">
          ${cover ? `<img src="${esc(imgUrl(cover, 160))}" alt="" class="h-full w-full object-cover" onerror="fallbackImg(this)">` : ''}
        </div>
        <div class="min-w-0 flex-1">
          <h4 class="line-clamp-2 text-sm font-semibold text-slate-900">${esc(p.nombre)}</h4>
          <div class="mt-2 flex items-center justify-between">
            <div class="inline-flex items-center rounded-full border border-slate-200 bg-slate-50">
              <button onclick="changeCartItemQty(${jsArg(p.id)}, -1)" class="h-8 w-8 rounded-l-full text-sm font-bold text-slate-600 hover:bg-slate-200/70" aria-label="Menos">−</button>
              <span class="min-w-[28px] text-center text-sm font-bold text-slate-900">${item.qty}</span>
              <button onclick="changeCartItemQty(${jsArg(p.id)}, 1)" class="h-8 w-8 rounded-r-full text-sm font-bold text-slate-600 hover:bg-slate-200/70" aria-label="Más">+</button>
            </div>
            <span class="font-display text-sm font-extrabold text-slate-900">${formatPEN(Number(p.precio) * item.qty)}</span>
          </div>
        </div>
        <button onclick="removeCartItem(${jsArg(p.id)})" class="self-start p-1 text-slate-300 hover:text-rose-600" aria-label="Quitar"><i data-lucide="trash-2" class="h-4 w-4"></i></button>
      </div>`;
  }).join('');

  renderCheckout();
  refreshIcons();
}

/* ---- Entrega, pago y total en "Tu pedido" ---- */
const checkout = { ship: '', pay: '' };

function loadBuyer() {
  try { return JSON.parse(localStorage.getItem(BUYER_KEY) || '{}') || {}; } catch (e) { return {}; }
}

function saveBuyer() {
  try {
    localStorage.setItem(BUYER_KEY, JSON.stringify({ nombre: $('buyerNameInput').value.trim(), direccion: $('buyerAddressInput').value.trim() }));
  } catch (e) {}
}

function setCheckout(key, value) {
  checkout[key] = value;
  renderCheckout();
}

async function copyText(text, label) {
  try {
    await navigator.clipboard.writeText(text);
    showToast(`${label} copiado`, 'success');
  } catch (e) {
    showToast(text);
  }
}

function checkoutTotals() {
  const cfg = storeData.config;
  const ent = storeEntrega(cfg);
  const subtotal = cartTotals().total;
  const ship = ent && checkout.ship === 'delivery' ? deliveryCost(ent, subtotal) : 0;
  return { subtotal, ship, total: subtotal + ship, ent };
}

function renderCheckout() {
  if (!storeData || !storeData.config) return;
  const cfg = storeData.config;
  const ent = storeEntrega(cfg);
  const pays = payMethods(cfg);
  const pago = storePago(cfg);
  const opt = (key, value, label, sub = '') => `
    <button type="button" onclick="setCheckout('${key}', '${value}')" aria-pressed="${checkout[key] === value}"
      class="flex min-w-0 flex-1 flex-col items-start rounded-xl border-2 px-3 py-2 text-left transition ${checkout[key] === value ? 'border-primary bg-white' : 'border-slate-200 bg-white/70 hover:border-slate-300'}">
      <span class="text-sm font-semibold text-slate-900">${label}</span>${sub ? `<span class="text-[11px] text-slate-500">${sub}</span>` : ''}
    </button>`;

  // Estado de la tienda (abierta / cerrada)
  const st = openStatus(cfg);
  $('cartStatusNote').innerHTML = st && !st.open
    ? `<p class="rounded-xl bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900">${esc(st.text.replace(/\.$/, ''))}. Puedes enviar tu pedido igual: te responderán en su horario.</p>` : '';

  // Entrega
  if (ent) {
    const options = [ent.recojo && 'recojo', ent.delivery && 'delivery'].filter(Boolean);
    if (!options.includes(checkout.ship)) checkout.ship = options[0];
    const sub = cartTotals().total;
    const cost = deliveryCost(ent, sub);
    const loc = storeLocation(cfg);
    const pickupWhere = [loc.direccion, locationLabel(cfg)].filter(Boolean).join(' · ');
    $('cartShipBox').innerHTML = `
      <p class="mb-1.5 text-xs font-semibold text-slate-700">Entrega</p>
      <div class="flex gap-2">
        ${ent.recojo ? opt('ship', 'recojo', 'Recojo en tienda', pickupWhere ? esc(pickupWhere) : 'Sin costo') : ''}
        ${ent.delivery ? opt('ship', 'delivery', 'Delivery', cost ? formatPEN(cost) : 'Gratis') : ''}
      </div>
      ${checkout.ship === 'delivery' && ent.zonas ? `<p class="mt-1.5 text-[11px] text-slate-500">${esc(ent.zonas)}</p>` : ''}
      ${checkout.ship === 'delivery' && ent.costo && ent.gratisDesde && sub < ent.gratisDesde ? `<p class="mt-1 text-[11px] font-medium text-emerald-700">Delivery gratis desde ${formatPEN(ent.gratisDesde)} (te faltan ${formatPEN(ent.gratisDesde - sub)}).</p>` : ''}`;
  } else {
    checkout.ship = '';
    $('cartShipBox').innerHTML = '';
  }
  show('buyerAddressInput', checkout.ship === 'delivery');
  $('buyerNoteInput').placeholder = ent ? 'Nota para la tienda (opcional)' : 'Dirección, distrito o nota (opcional)';

  // Pago
  if (pays.length) {
    if (!pays.includes(checkout.pay)) checkout.pay = pays[0];
    let detail = '';
    if (checkout.pay === 'yape' || checkout.pay === 'plin') {
      const num = pago[checkout.pay];
      detail = `
        <div class="mt-2 flex gap-3 rounded-xl border border-slate-200 bg-white p-3">
          ${pago.qr ? `<img src="${esc(imgUrl(pago.qr, 400))}" alt="Código QR para pagar" class="h-24 w-24 shrink-0 rounded-lg border border-slate-100 object-contain" onerror="this.remove()">` : ''}
          <div class="min-w-0 text-sm">
            <p class="text-xs text-slate-500">${PAGO_LABEL[checkout.pay]} al número</p>
            <p class="font-mono text-base font-bold text-slate-900">${fmtPhone(num)}</p>
            ${pago.titular ? `<p class="text-xs text-slate-600">A nombre de <b>${esc(pago.titular)}</b></p>` : ''}
            <button type="button" onclick="copyText('${num}', 'Número')" class="mt-1.5 text-xs font-semibold text-primary underline-offset-2 hover:underline">Copiar número</button>
          </div>
        </div>
        <p class="mt-1.5 text-[11px] text-slate-500">Paga al confirmar tu pedido y envía la captura por WhatsApp.</p>`;
    } else if (checkout.pay === 'transferencia') {
      detail = `
        <div class="mt-2 rounded-xl border border-slate-200 bg-white p-3 text-sm">
          <p class="text-xs text-slate-500">Transferencia</p>
          <p class="font-semibold text-slate-900">${esc(pago.banco)}</p>
          ${pago.titular ? `<p class="text-xs text-slate-600">A nombre de <b>${esc(pago.titular)}</b></p>` : ''}
          <button type="button" onclick="copyText(${jsArg(pago.banco)}, 'Cuenta')" class="mt-1.5 text-xs font-semibold text-primary underline-offset-2 hover:underline">Copiar cuenta</button>
        </div>`;
    } else if (checkout.pay === 'efectivo') {
      detail = `<p class="mt-1.5 text-[11px] text-slate-500">Pagas en efectivo ${checkout.ship === 'delivery' ? 'al recibir tu pedido' : checkout.ship === 'recojo' ? 'al recoger tu pedido' : 'al recibir o recoger tu pedido'}.</p>`;
    }
    $('cartPayBox').innerHTML = `
      <p class="mb-1.5 text-xs font-semibold text-slate-700">¿Cómo pagarás?</p>
      <div class="grid grid-cols-2 gap-2 ${pays.length > 2 ? 'sm:grid-cols-4' : ''}">${pays.map((m) => opt('pay', m, PAGO_LABEL[m])).join('')}</div>
      ${detail}`;
  } else {
    checkout.pay = '';
    $('cartPayBox').innerHTML = '';
  }

  // Totales
  const t = checkoutTotals();
  const row = (label, value, strong = false) => `<div class="flex items-center justify-between ${strong ? 'pt-1' : ''}"><span class="text-sm ${strong ? 'font-semibold text-slate-700' : 'text-slate-500'}">${label}</span><span class="${strong ? 'font-display text-xl font-extrabold text-slate-900' : 'text-sm font-semibold text-slate-700'}">${value}</span></div>`;
  $('cartTotalsBox').innerHTML = (checkout.ship === 'delivery'
    ? row('Productos', formatPEN(t.subtotal)) + row('Delivery', t.ship ? formatPEN(t.ship) : 'Gratis') : '')
    + row(checkout.ship === 'delivery' ? 'Total' : 'Total estimado', formatPEN(t.total), true);
}

function changeCartItemQty(prodId, delta) {
  const item = cartItems.find((i) => i.prodId === prodId);
  if (!item) return;
  item.qty += delta;
  if (item.qty <= 0) cartItems = cartItems.filter((i) => i.prodId !== prodId);
  saveCart();
  updateCartBadge();
  renderCartDrawer();
  renderStoreProducts();
}

function removeCartItem(prodId) {
  cartItems = cartItems.filter((i) => i.prodId !== prodId);
  saveCart();
  updateCartBadge();
  renderCartDrawer();
  renderStoreProducts();
}

function sendOrderToWhatsapp() {
  if (!storeData || !storeData.config) return;
  const lines = cartLines();
  if (!lines.length) return;
  const phone = normalizeWhatsapp(storeData.config.whatsapp);
  if (!phone) {
    showToast('Esta tienda aún no tiene WhatsApp configurado.', 'error');
    return;
  }

  const buyerName = $('buyerNameInput').value.trim();
  const buyerAddress = $('buyerAddressInput').value.trim();
  const buyerNote = $('buyerNoteInput').value.trim();
  const t = checkoutTotals();
  if (checkout.ship === 'delivery' && !buyerAddress) {
    showToast('Escribe la dirección de entrega.', 'error');
    $('buyerAddressInput').focus();
    return;
  }
  saveBuyer();
  const msg = [`Hola *${storeData.config.nombre}*, quiero hacer este pedido: 👋`, ''];
  lines.forEach(({ item, p }) => msg.push(`• *${item.qty}x* ${p.nombre} — ${formatPEN(Number(p.precio) * item.qty)}`));
  msg.push('');
  if (checkout.ship === 'delivery') {
    msg.push(`Productos: ${formatPEN(t.subtotal)}`, `Delivery: ${t.ship ? formatPEN(t.ship) : 'Gratis'}`, `💰 *Total:* ${formatPEN(t.total)}`);
  } else {
    msg.push(`💰 *Total estimado:* ${formatPEN(t.total)}`);
  }
  if (checkout.ship === 'delivery') msg.push(`🛵 *Entrega:* Delivery a ${buyerAddress}`);
  if (checkout.ship === 'recojo') msg.push('🏪 *Entrega:* Recojo en tienda');
  if (checkout.pay) msg.push(`💳 *Pago:* ${PAGO_LABEL[checkout.pay]}${checkout.pay === 'yape' || checkout.pay === 'plin' || checkout.pay === 'transferencia' ? ' (envío la captura)' : ''}`);
  if (buyerName) msg.push(`👤 *Nombre:* ${buyerName}`);
  if (buyerNote) msg.push(`📝 *${t.ent ? 'Nota' : 'Entrega / Nota'}:* ${buyerNote}`);
  msg.push('', `🛍️ ${storeUrl(currentSlug)}`);

  window.open(`https://wa.me/${phone}?text=${encodeURIComponent(msg.join('\n'))}`, '_blank', 'noopener,noreferrer');
}

/* ==================== LOGIN ==================== */
function openLoginModal() {
  $('loginUsername').value = '';
  $('loginPassword').value = '';
  show('loginModal', true);
  refreshIcons();
  setTimeout(() => $('loginUsername').focus(), 50);
}

function closeLoginModal() {
  show('loginModal', false);
}

async function handleLoginSubmit(e) {
  e.preventDefault();
  const usuario = $('loginUsername').value.trim();
  const password = $('loginPassword').value;

  setLoading(true, 'Verificando...');
  try {
    const res = await apiPost({ action: 'login', usuario, password });
    if (!res.ok) {
      showToast(res.error || 'Usuario o contraseña incorrectos.', 'error');
      return;
    }
    saveSession({ token: res.token, user: res.user });
    closeLoginModal();
    showToast('¡Bienvenida/o!', 'success');
    routeAuthenticatedUser();
  } catch (err) {
    showToast('Error de conexión al iniciar sesión.', 'error');
  } finally {
    setLoading(false);
  }
}

async function logoutSession() {
  try {
    if (session && session.token) await apiPost({ action: 'logout', token: session.token });
  } catch (e) {}
  clearSavedSession();
  adminStoreData = null;
  activeAdminSlug = '';
  openHome();
  showToast('Sesión cerrada.');
}

/* ==================== INTRANET DE TIENDA ==================== */
/* ==================== VISTA EN VIVO DEL PANEL ====================
   A la derecha del panel va la tienda dentro de un marco (iframe con ?vista=panel).
   Cada cambio del formulario se le manda como "borrador": se ve al instante y
   no se guarda nada hasta pulsar "Guardar cambios". */
const PANEL_PREVIEW = (() => {
  try { return window.parent !== window && new URLSearchParams(location.search).get('vista') === 'panel'; } catch (e) { return false; }
})();
let panelDraft = null; // (dentro del marco) configuración sin guardar que manda el panel

function withPanelDraft() {
  if (PANEL_PREVIEW && panelDraft && storeData && storeData.config) storeData = { ...storeData, config: { ...storeData.config, ...panelDraft } };
}

function avisarPanelListo() {
  if (PANEL_PREVIEW) try { window.parent.postMessage({ type: 'cataloko:lista' }, location.origin); } catch (e) {}
}

if (PANEL_PREVIEW) {
  document.documentElement.classList.add('is-panel-preview');
  window.addEventListener('message', (e) => {
    if (e.origin !== location.origin || !e.data || e.data.type !== 'cataloko:borrador') return;
    panelDraft = e.data.config && typeof e.data.config === 'object' ? e.data.config : null;
    if (!storeData || !storeData.config) return;
    const saved = getCachedStore(currentSlug);
    if (saved && saved.ok) storeData = { ...storeData, config: saved.config };
    const y = window.scrollY;
    withPanelDraft();
    renderActiveStore();
    window.scrollTo(0, y);
  });
}

let previewTimer = 0;
let previewMode = 'cel';
let previewFit = null;
const PREVIEW_XL = window.matchMedia('(min-width: 1280px)');

/** Configuración que se ve en la vista en vivo: lo que hay en el formulario, aunque no esté guardado. */
function panelDraftConfig() {
  if (!adminStoreData || !adminStoreData.config || cfgFormSlug !== activeAdminSlug) return null;
  try {
    const p = buildConfigPayload();
    return {
      nombre: p.nombre || adminStoreData.config.nombre, slogan: p.slogan, whatsapp: p.whatsapp,
      colorPrimario: p.colorPrimario, colorAcento: p.colorAcento, colorFondo: p.colorFondo,
      logoUrl: p.logoUrl, bannerUrl: p.bannerUrl, redes: p.redes
    };
  } catch (e) { return null; }
}

function schedulePreview() {
  if (!activeAdminSlug) return;
  clearTimeout(previewTimer);
  previewTimer = setTimeout(sendPreview, 300);
}

function sendPreview() {
  const f = $('panelPreviewFrame');
  if (!f || !f.dataset.slug || !f.contentWindow) return;
  try { f.contentWindow.postMessage({ type: 'cataloko:borrador', config: panelDraftConfig() }, location.origin); } catch (e) {}
}

window.addEventListener('message', (e) => {
  if (e.origin === location.origin && e.data && e.data.type === 'cataloko:lista') sendPreview();
});

/** Carga la tienda en el marco (o la recarga, p. ej. después de guardar un producto). */
function loadPanelPreview(force = false) {
  const f = $('panelPreviewFrame');
  if (!f || !activeAdminSlug || PANEL_PREVIEW) return;
  const visible = PREVIEW_XL.matches || $('panelPreview').classList.contains('is-open');
  if (!visible) { if (force) f.dataset.slug = ''; return; }
  if (!force && f.dataset.slug === activeAdminSlug) return;
  f.dataset.slug = activeAdminSlug;
  f.src = `/${encodeURIComponent(activeAdminSlug)}?vista=panel&v=${Date.now()}`;
  fitPreview();
}

/** Encaja la tienda en el espacio: tamaño celular (390 px) o computadora (1280 px), a escala. */
function fitPreview() {
  const stage = $('panelPreviewStage');
  const f = $('panelPreviewFrame');
  if (!stage || !f) return;
  const W = stage.clientWidth;
  const H = stage.clientHeight;
  if (W < 50 || H < 50) return;
  const base = previewMode === 'pc' ? 1280 : 390;
  const pad = previewMode === 'pc' ? 0 : 16;
  const scale = Math.min(1, (W - pad * 2) / base);
  f.style.width = `${base}px`;
  f.style.height = `${Math.round((H - pad * 2) / scale)}px`;
  f.style.transform = `scale(${scale})`;
  f.style.left = `${Math.round((W - base * scale) / 2)}px`;
  f.style.top = `${pad}px`;
  f.classList.toggle('is-phone', previewMode !== 'pc');
}

function setPreviewMode(mode) {
  previewMode = mode === 'pc' ? 'pc' : 'cel';
  document.querySelectorAll('[data-pv]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.pv === previewMode)));
  fitPreview();
}

function togglePreview(open) {
  $('panelPreview').classList.toggle('is-open', open);
  show('panelPreviewOpen', !open);
  lockScroll(open);
  if (open) { loadPanelPreview(); requestAnimationFrame(fitPreview); }
}

function initPanelPreview() {
  if (PANEL_PREVIEW || !$('panelPreviewStage')) return;
  if ('ResizeObserver' in window) { previewFit = new ResizeObserver(fitPreview); previewFit.observe($('panelPreviewStage')); }
  PREVIEW_XL.addEventListener('change', () => { if (PREVIEW_XL.matches && $('panelPreview').classList.contains('is-open')) togglePreview(false); loadPanelPreview(); fitPreview(); });
  // Cualquier cambio en el formulario de Diseño o Datos se ve al momento
  $('cfgForm').addEventListener('input', schedulePreview);
  $('cfgForm').addEventListener('change', schedulePreview);
  // Botones que cambian el diseño sin escribir (plantilla, fotos, fondo, colores...)
  ['renderTplOptions', 'renderFigura', 'renderCovers', 'renderBackdropOptions', 'renderConfigAssetPreviews', 'previewConfigColors'].forEach((name) => {
    const fn = window[name];
    if (typeof fn !== 'function') return;
    window[name] = function (...args) { const r = fn.apply(this, args); schedulePreview(); return r; };
  });
}

async function openStoreAdminIntranet(slug, fromSuperAdmin = false) {
  const cleanSlug = normalizeSlug(slug);
  if (!cleanSlug) {
    showToast('Tienda no válida.', 'error');
    return;
  }
  activeAdminSlug = cleanSlug;
  cfgFormSlug = '';
  showStoreAdminMode();
  $('adminStoreLink').textContent = storeUrl(cleanSlug).replace(/^https?:\/\//, '');
  show('btnBackToSuperAdmin', fromSuperAdmin);
  show('adminShareCard', !fromSuperAdmin);

  setLoading(true, 'Cargando tu tienda...');
  try {
    const res = await apiPost({ action: 'admin_get_data', slug: cleanSlug });
    if (!res.ok) {
      showToast(res.error || 'No se pudieron cargar los datos.', 'error');
      return;
    }
    adminStoreData = res;
    applyStoreTheme(res.config);
    $('adminStoreHeading').textContent = res.config.nombre || 'Mi tienda';
    switchStoreAdminTab(currentStoreAdminTab);
    loadPanelPreview(true);
  } catch (err) {
    showToast('Error al cargar la intranet.', 'error');
  } finally {
    setLoading(false);
  }
}

function returnToSuperAdmin() {
  adminStoreData = null;
  activeAdminSlug = '';
  applyStoreTheme(DEFAULT_THEME);
  showSuperAdminMode();
  loadSuperAdminStores();
}

async function copyStoreLink(slug) {
  const url = storeUrl(slug);
  try {
    await navigator.clipboard.writeText(url);
    showToast('Enlace copiado', 'success');
  } catch (e) {
    window.prompt('Copia tu enlace:', url);
  }
}

function shareStoreLink(slug) {
  const url = storeUrl(slug);
  const name = (adminStoreData && adminStoreData.config && adminStoreData.config.nombre) || 'mi tienda';
  const text = `Mira el catálogo de ${name} y haz tu pedido aquí: ${url}`;
  if (navigator.share) {
    navigator.share({ title: name, text, url }).catch(() => {});
  } else {
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
  }
}

let cfgFormSlug = ''; // el formulario de Diseño/Datos se llena una sola vez por tienda (no se pierden cambios al cambiar de pestaña)

function switchStoreAdminTab(tab) {
  if (tab === 'config') tab = 'design';
  currentStoreAdminTab = tab;
  const map = {
    home: ['saTabHome', 'panelStoreHome'],
    products: ['saTabProducts', 'panelStoreProducts'],
    categories: ['saTabCategories', 'panelStoreCategories'],
    design: ['saTabDesign', 'panelStoreDesign'],
    data: ['saTabData', 'panelStoreData'],
    banners: ['saTabBanners', 'panelStoreBanners']
  };
  Object.entries(map).forEach(([key, [btnId, panelId]]) => {
    const active = key === tab;
    show(panelId, active);
    $(btnId).className = active ? 'tab-on' : 'tab';
    $(btnId).setAttribute('aria-current', active ? 'page' : 'false');
  });
  const isCfg = tab === 'design' || tab === 'data';
  show('cfgSaveBar', isCfg);
  if (isCfg) switchPanelSub(tab, panelSub[tab]);
  if (tab === 'products') renderAdminProductsTable();
  if (tab === 'categories') renderAdminCategoriesGrid();
  if (tab === 'banners' && typeof renderBannersPanel === 'function') renderBannersPanel();
  if (isCfg && cfgFormSlug !== activeAdminSlug) {
    cfgFormSlug = activeAdminSlug;
    populateStoreConfigForm();
  }
  renderAdminStats();
  if (tab === 'home') renderAdminChecklist();
  refreshIcons();
}

/** Dentro de Diseño y Datos: muestra solo una parte a la vez (Plantilla, Colores, Logo…). */
function switchPanelSub(tab, key) {
  const parts = document.querySelectorAll(`[data-sub^="${tab}:"]`);
  if (!parts.length) return;
  if (![...parts].some((el) => el.dataset.sub === `${tab}:${key}`)) key = parts[0].dataset.sub.split(':')[1];
  panelSub[tab] = key;
  parts.forEach((el) => el.classList.toggle('is-hidden', el.dataset.sub !== `${tab}:${key}`));
  document.querySelectorAll(`[data-subbtn^="${tab}:"]`).forEach((b) => {
    const on = b.dataset.subbtn === `${tab}:${key}`;
    b.className = on ? 'subtab subtab-on' : 'subtab';
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
  });
}

// Si al guardar falta un dato obligatorio en una parte escondida, abre esa parte para que se vea.
document.addEventListener('invalid', (e) => {
  const el = e.target;
  if (!el || !el.closest || !el.closest('#cfgForm')) return;
  const part = el.closest('[data-sub]');
  const panel = el.closest('#panelStoreDesign, #panelStoreData');
  if (!panel) return;
  const tab = panel.id === 'panelStoreDesign' ? 'design' : 'data';
  if (part) panelSub[tab] = part.dataset.sub.split(':')[1];
  if (currentStoreAdminTab !== tab || (part && part.classList.contains('is-hidden'))) switchStoreAdminTab(tab);
}, true);

/** Lleva a una parte del panel (pestaña + sub-parte), por ejemplo desde la lista "Tu tienda lista". */
function goPanelPart(tab, key) {
  if (key) panelSub[tab] = key;
  switchStoreAdminTab(tab);
  const nav = $('storeAdminNav');
  window.scrollTo({ top: nav ? Math.max(0, nav.getBoundingClientRect().top + window.scrollY - 8) : 0, behavior: 'smooth' });
}

/** Lista "Tu tienda lista": lo que falta para que la tienda se vea completa. */
function renderAdminChecklist() {
  const list = $('adminChecklist');
  if (!list || !adminStoreData) return;
  const cfg = adminStoreData.config || {};
  const redes = cfg.redes || {};
  const prods = adminStoreData.productos || [];
  const conFoto = prods.filter((p) => Array.isArray(p.imagenes) && p.imagenes.length).length;
  const loc = typeof storeLocation === 'function' ? storeLocation(cfg) : {};
  const portada = redes.portada || {};
  const tieneRedes = ['ig', 'fb', 'tt'].some((k) => redes[k]);
  const items = [
    { ok: !!cfg.logoUrl, t: 'Sube tu logo', d: 'Se ve arriba en tu tienda.', go: ['design', 'logo'] },
    { ok: !!cfg.whatsapp, t: 'Tu WhatsApp', d: 'Ahí te llegan los pedidos.', go: ['data', 'tienda'] },
    { ok: conFoto >= 3, t: 'Al menos 3 productos con foto', d: `Tienes ${conFoto}.`, go: ['products'] },
    { ok: !!(cfg.bannerUrl || (Array.isArray(portada.fotos) && portada.fotos.length) || (redes.figuras && Object.keys(redes.figuras).length)), t: 'Portada de tu tienda', d: 'La primera imagen que ven tus clientes.', go: ['design', 'portada'] },
    { ok: !!(loc && (loc.distrito || loc.direccion)), t: 'Ubicación del negocio', d: 'Para que te encuentren y aparezcas en Google.', go: ['data', 'tienda'] },
    { ok: tieneRedes, t: 'Tus redes sociales', d: 'Opcional: Instagram, Facebook o TikTok.', go: ['data', 'redes'] }
  ];
  const done = items.filter((i) => i.ok).length;
  $('adminChecklistCount').textContent = `${done} de ${items.length}`;
  list.innerHTML = items.map((i) => `
    <li class="flex items-center gap-3 py-2.5">
      <span class="grid h-7 w-7 shrink-0 place-items-center rounded-full ${i.ok ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-400'}"><i data-lucide="${i.ok ? 'check' : 'circle'}" class="h-4 w-4"></i></span>
      <div class="min-w-0 flex-1">
        <p class="text-sm font-semibold ${i.ok ? 'text-slate-500 line-through decoration-slate-300' : 'text-slate-900'}">${esc(i.t)}</p>
        <p class="text-xs text-slate-500">${esc(i.d)}</p>
      </div>
      ${i.ok ? '' : `<button type="button" onclick="goPanelPart(${i.go.map(jsArg).join(', ')})" class="btn-soft h-8 shrink-0 px-3 text-xs">Completar</button>`}
    </li>`).join('');
  refreshIcons();
}

/** Cifras del panel y foto de la tienda. */
function renderAdminStats() {
  const box = $('adminStats');
  if (!box || !adminStoreData) return;
  const prods = adminStoreData.productos || [];
  const active = prods.filter((p) => p.estado !== 'AGOTADO').length;
  const cats = (adminStoreData.categorias || []).length;
  const stat = (label, value, tone = 'text-slate-900') => `
    <div class="card px-3 py-3 text-center sm:px-4">
      <dt class="text-[11px] font-semibold text-slate-500">${label}</dt>
      <dd class="mt-0.5 font-display text-xl font-extrabold ${tone}">${value}</dd>
    </div>`;
  box.innerHTML = stat('Visibles', active) + stat('Agotados', prods.length - active, prods.length - active ? 'text-amber-600' : 'text-slate-900') + stat('Categorías', cats);
  renderAdminUsage();
  const cfg = adminStoreData.config || {};
  $('adminStoreAvatar').innerHTML = cfg.logoUrl
    ? `<img src="${esc(imgUrl(cfg.logoUrl, 120))}" alt="" class="h-full w-full object-cover" onerror="fallbackImg(this)">`
    : esc(initials(cfg.nombre || 'T'));
}

// --- Productos ---
function renderAdminProductsTable() {
  const tbody = $('storeAdminProductRows');
  const all = (adminStoreData && adminStoreData.productos) || [];
  const q = (($('adminProductSearch') || {}).value || '').trim().toLowerCase();
  const products = q ? all.filter((p) => `${p.nombre || ''} ${p.descripcion || ''}`.toLowerCase().includes(q)) : all;
  $('adminProductCount').textContent = all.length ? `· ${all.length}` : '';
  renderAdminStats();
  if (q && !products.length) {
    tbody.innerHTML = `<tr><td colspan="5" class="px-4 py-12 text-center text-sm text-slate-400">Ningún producto coincide con “${esc(q)}”.</td></tr>`;
    return;
  }

  if (products.length === 0) {
    tbody.innerHTML = `<tr><td colspan="5" class="px-4 py-12 text-center text-sm text-slate-400">Aún no tienes productos. Crea el primero con “Nuevo producto”.</td></tr>`;
    return;
  }

  tbody.innerHTML = products.map((p) => {
    const imgs = Array.isArray(p.imagenes) ? p.imagenes : [];
    const catName = ((adminStoreData.categorias || []).find((c) => c.id === p.idCat) || {}).nombre || 'Sin categoría';
    const isActive = p.estado === 'ACTIVO';
    const statusBtn = `
      <button onclick="handleToggleProductStatus(${jsArg(p.id)}, '${isActive ? 'AGOTADO' : 'ACTIVO'}')"
        class="rounded-full px-2.5 py-1 text-xs font-semibold transition ${isActive ? 'bg-emerald-100 text-emerald-700 hover:bg-emerald-200' : 'bg-slate-200 text-slate-600 hover:bg-slate-300'}"
        title="Cambiar a ${isActive ? 'agotado' : 'activo'}">${isActive ? 'Activo' : 'Agotado'}</button>`;

    return `
      <tr class="transition hover:bg-slate-50/80">
        <td class="py-3 pl-3 pr-1 sm:px-4">
          <div class="flex items-center gap-3">
            <div class="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-slate-100">
              ${imgs[0] ? `<img src="${esc(imgUrl(imgs[0], 160))}" alt="" loading="lazy" class="h-full w-full object-cover" onerror="fallbackImg(this)">` : ''}
              ${imgs.length > 1 ? `<span class="absolute bottom-0.5 right-0.5 rounded bg-slate-900/70 px-1 text-[9px] font-bold text-white">${imgs.length}</span>` : ''}
            </div>
            <div class="min-w-0">
              <p class="max-w-[11rem] truncate font-semibold text-slate-900 sm:max-w-[220px]">${esc(p.nombre)}</p>
              ${p.destacado ? '<span class="mt-0.5 inline-block rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">Destacado</span>' : ''}
              <p class="hidden max-w-[220px] truncate text-xs text-slate-400 sm:block">${esc(p.descripcion || '')}</p>
              <div class="mt-1 flex items-center gap-2 sm:hidden"><span class="text-sm font-semibold text-slate-900">${formatPEN(p.precio)}</span>${statusBtn}</div>
            </div>
          </div>
        </td>
        <td class="hidden px-4 py-3 md:table-cell"><span class="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">${esc(catName)}</span></td>
        <td class="hidden whitespace-nowrap px-4 py-3 font-semibold text-slate-900 sm:table-cell">${formatPEN(p.precio)}</td>
        <td class="hidden px-4 py-3 text-center sm:table-cell">${statusBtn}</td>
        <td class="whitespace-nowrap py-3 pl-1 pr-3 text-right sm:px-4">
          <button onclick="openProductEditor(${jsArg(p.id)})" class="rounded-lg p-2 text-slate-600 transition hover:bg-slate-200/70" title="Editar" aria-label="Editar"><i data-lucide="pencil" class="h-4 w-4"></i></button>
          <button onclick="askDeleteProduct(${jsArg(p.id)})" class="rounded-lg p-2 text-rose-600 transition hover:bg-rose-50" title="Eliminar" aria-label="Eliminar"><i data-lucide="trash-2" class="h-4 w-4"></i></button>
        </td>
      </tr>`;
  }).join('');
  refreshIcons();
}

function openProductEditor(prodId = null) {
  const cats = (adminStoreData && adminStoreData.categorias) || [];
  if (!cats.length) {
    showToast('Primero crea una categoría.', 'error');
    switchStoreAdminTab('categories');
    return;
  }
  $('prodEditorCategory').innerHTML = cats.map((c) => `<option value="${esc(c.id)}">${esc(c.nombre)}</option>`).join('');

  const p = prodId ? (adminStoreData.productos || []).find((x) => x.id === prodId) : null;
  if (prodId && !p) return;
  $('prodEditorTitle').textContent = p ? 'Editar producto' : 'Nuevo producto';
  $('prodEditorId').value = p ? p.id : '';
  $('prodEditorName').value = p ? p.nombre : '';
  if (p) $('prodEditorCategory').value = p.idCat;
  $('prodEditorPrice').value = p ? p.precio : '';
  $('prodEditorOldPrice').value = p && p.precioAnterior ? p.precioAnterior : '';
  $('prodEditorDesc').value = p ? p.descripcion || '' : '';
  $('prodEditorFeatured').checked = !!(p && p.destacado);
  editorPhotos = p && Array.isArray(p.imagenes) ? [...p.imagenes] : [];

  renderEditorPhotosGrid();
  show('productEditorModal', true);
  lockScroll(true);
  refreshIcons();
}

function closeProductEditor() {
  show('productEditorModal', false);
  lockScroll(false);
}

async function handleUploadProductPhotos(e) {
  const files = Array.from(e.target.files || []);
  e.target.value = '';
  if (!files.length) return;

  // Se suben hasta 3 fotos a la vez y se conserva el orden elegido
  const results = new Array(files.length);
  let done = 0;
  let next = 0;
  const label = () => (files.length === 1 ? 'Subiendo foto...' : `Subiendo ${Math.min(done + 1, files.length)} de ${files.length} fotos...`);
  setLoading(true, label());
  const worker = async () => {
    while (next < files.length) {
      const i = next++;
      try {
        // PNG o WebP: se guarda la transparencia (fotos de producto sin fondo)
        const alpha = /image\/(png|webp)/.test(files[i].type || '');
        const base64 = await compressImageToBase64(files[i], 900, 0.78, { alpha });
        const up = await apiPost({ action: 'admin_upload_image', slug: activeAdminSlug, base64, prefix: 'prod' });
        results[i] = up.ok && up.url ? up.url : null;
        if (!results[i]) showToast(up.error || 'No se pudo subir una foto.', 'error');
      } catch (err) {
        results[i] = null;
        showToast('No se pudo subir una foto. Revisa tu conexión.', 'error');
      }
      done++;
      setLoading(true, label());
    }
  };
  try {
    await Promise.all(Array.from({ length: Math.min(3, files.length) }, worker));
    results.filter(Boolean).forEach((url) => editorPhotos.push(url));
    renderEditorPhotosGrid();
  } finally {
    setLoading(false);
  }
}

/** Qué va en cada foto cuando la tienda usa Desfile (1 producto, 2 detrás, 3 detrás del nombre, 4 abajo). */
const DS_FOTO = ['Producto completo', 'Detrás del producto', 'Detrás del nombre', 'Abajo, tras la tienda'];
function editorUsaDesfile() {
  const cfg = adminStoreData && adminStoreData.config;
  return !!(cfg && cfg.premium && savedPlantilla(cfg).id === 'desfile');
}

function renderEditorPhotosGrid() {
  const grid = $('prodEditorPhotosGrid');
  const ds = editorUsaDesfile();
  let hint = $('prodEditorDsHint');
  if (!hint) { hint = document.createElement('p'); hint.id = 'prodEditorDsHint'; hint.className = 'col-span-full mb-2 rounded-lg bg-slate-50 px-3 py-2 text-xs leading-relaxed text-slate-600'; grid.before(hint); }
  hint.hidden = !ds;
  hint.innerHTML = ds ? '<b class="text-slate-800">Plantilla Desfile:</b> 1) el producto completo (mejor sin fondo), 2) la que va detrás del producto, 3) la que va detrás del nombre y 4) la que va abajo, detrás del nombre de tu tienda. Para que salgan cantidades (100 ml, 200 ml), crea un producto por cantidad con el mismo nombre y la cantidad al final.' : '';
  if (editorPhotos.length === 0) {
    grid.innerHTML = `<p class="col-span-full py-4 text-center text-xs text-slate-400">Agrega al menos 1 foto.</p>`;
    return;
  }
  grid.innerHTML = editorPhotos.map((url, idx) => `
    <div class="relative aspect-square overflow-hidden rounded-xl border-2 ${idx === 0 ? 'border-primary' : 'border-slate-200'} bg-white">
      <img src="${esc(imgUrl(url, 300))}" alt="" class="h-full w-full object-cover" onerror="fallbackImg(this)">
      ${ds && DS_FOTO[idx] ? `<span class="absolute inset-x-1 bottom-1 rounded bg-slate-900/80 px-1 py-0.5 text-center text-[10px] font-semibold leading-tight text-white">${idx + 1}. ${DS_FOTO[idx]}</span>` : ''}
      ${idx === 0
        ? `<span class="absolute left-1.5 top-1.5 rounded bg-primary px-1.5 py-0.5 text-[10px] font-bold text-on-primary">Portada</span>`
        : `<button type="button" onclick="promoteEditorPhoto(${idx})" title="Usar como portada" class="absolute left-1.5 top-1.5 flex h-7 w-7 items-center justify-center rounded-full bg-white/90 text-slate-700 shadow hover:bg-amber-400 hover:text-white"><i data-lucide="star" class="h-3.5 w-3.5"></i></button>`}
      <button type="button" onclick="removeEditorPhoto(${idx})" title="Quitar foto" class="absolute right-1.5 top-1.5 flex h-7 w-7 items-center justify-center rounded-full bg-rose-600 text-white shadow"><i data-lucide="x" class="h-3.5 w-3.5"></i></button>
    </div>`).join('');
  refreshIcons();
}

function promoteEditorPhoto(idx) {
  const [picked] = editorPhotos.splice(idx, 1);
  editorPhotos.unshift(picked);
  renderEditorPhotosGrid();
}

function removeEditorPhoto(idx) {
  editorPhotos.splice(idx, 1);
  renderEditorPhotosGrid();
}

async function handleSaveProduct(e) {
  e.preventDefault();
  if (editorPhotos.length === 0) {
    showToast('Sube al menos 1 foto del producto.', 'error');
    return;
  }
  const idProd = $('prodEditorId').value || undefined;
  const existing = idProd ? (adminStoreData.productos || []).find((x) => x.id === idProd) : null;
  const payload = {
    action: 'admin_save_product',
    slug: activeAdminSlug,
    idProd,
    nombre: $('prodEditorName').value.trim(),
    idCat: $('prodEditorCategory').value,
    precio: parseFloat($('prodEditorPrice').value),
    precioAnterior: parseFloat($('prodEditorOldPrice').value) || 0,
    descripcion: $('prodEditorDesc').value.trim(),
    imagenes: editorPhotos.slice(),
    destacado: $('prodEditorFeatured').checked,
    estado: existing ? existing.estado : 'ACTIVO' // conserva "Agotado" al editar
  };

  setLoading(true, 'Guardando producto...');
  try {
    const res = await apiPost(payload);
    if (!res.ok) {
      showToast(res.error || 'No se pudo guardar el producto.', 'error');
      return;
    }
    // Se actualiza la lista localmente: no hace falta volver a descargar la tienda
    const saved = {
      id: res.id || idProd,
      fecha: existing ? existing.fecha : new Date().toISOString(),
      nombre: payload.nombre,
      idCat: payload.idCat,
      precio: payload.precio,
      precioAnterior: payload.precioAnterior,
      descripcion: payload.descripcion,
      imagenes: payload.imagenes,
      destacado: payload.destacado,
      estado: payload.estado
    };
    const list = adminStoreData.productos || (adminStoreData.productos = []);
    const idx = list.findIndex((x) => x.id === saved.id);
    if (idx >= 0) list[idx] = saved;
    else list.push(saved);
    closeProductEditor();
    invalidateStore(activeAdminSlug);
    renderAdminProductsTable();
    showToast('Producto guardado.', 'success');
  } catch (err) {
    showToast('Error al guardar el producto. Revisa tu conexión.', 'error');
  } finally {
    setLoading(false);
  }
}

async function handleToggleProductStatus(idProd, nextEstado) {
  const p = ((adminStoreData && adminStoreData.productos) || []).find((x) => x.id === idProd);
  if (!p) return;
  // Cambio inmediato en pantalla; si el servidor falla, se deshace
  const prev = p.estado;
  p.estado = nextEstado;
  renderAdminProductsTable();
  try {
    const res = await apiPost({ action: 'admin_toggle_product', slug: activeAdminSlug, idProd, estado: nextEstado });
    if (!res.ok) throw new Error(res.error || 'No se pudo cambiar el estado.');
    invalidateStore(activeAdminSlug);
    showToast(nextEstado === 'AGOTADO' ? 'Marcado como agotado (no se muestra en la tienda).' : 'Producto visible en la tienda.', 'success');
  } catch (err) {
    p.estado = prev;
    renderAdminProductsTable();
    showToast(err.message || 'No se pudo cambiar el estado. Inténtalo de nuevo.', 'error');
  }
}

function askDeleteProduct(idProd) {
  const list = (adminStoreData && adminStoreData.productos) || [];
  const p = list.find((x) => x.id === idProd);
  openConfirmDialog('Eliminar producto', `¿Eliminar "${p ? p.nombre : 'este producto'}" de forma permanente?`, async () => {
    const idx = list.indexOf(p);
    if (idx >= 0) list.splice(idx, 1);
    renderAdminProductsTable();
    try {
      const res = await apiPost({ action: 'admin_delete_product', slug: activeAdminSlug, idProd });
      if (!res.ok) throw new Error(res.error || 'No se pudo eliminar.');
      invalidateStore(activeAdminSlug);
      showToast('Producto eliminado.', 'success');
    } catch (err) {
      if (p && idx >= 0) list.splice(idx, 0, p);
      renderAdminProductsTable();
      showToast(err.message || 'No se pudo eliminar. Inténtalo de nuevo.', 'error');
    }
  });
}

// --- Categorías ---
function renderAdminCategoriesGrid() {
  const box = $('storeAdminCategoryList');
  const cats = (adminStoreData && adminStoreData.categorias) || [];
  const products = (adminStoreData && adminStoreData.productos) || [];
  if (cats.length === 0) {
    box.innerHTML = `<p class="text-sm text-slate-400">Aún no hay categorías.</p>`;
    return;
  }
  box.innerHTML = cats.map((c) => {
    const n = products.filter((p) => p.idCat === c.id).length;
    return `
      <div class="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
        <div>
          <p class="text-sm font-bold text-slate-900">${esc(c.nombre)}</p>
          <p class="text-[11px] text-slate-500">${n} producto${n === 1 ? '' : 's'} · Orden ${esc(c.orden || 1)}</p>
        </div>
        <button onclick="askDeleteCategory(${jsArg(c.id)})" class="rounded-lg p-2 text-rose-600 transition hover:bg-rose-50" aria-label="Eliminar categoría"><i data-lucide="trash-2" class="h-4 w-4"></i></button>
      </div>`;
  }).join('');
  refreshIcons();
}

async function handleSaveCategory(e) {
  e.preventDefault();
  const nombre = $('catNameInput').value.trim();
  const orden = parseInt($('catOrderInput').value, 10) || 1;
  if (!nombre) return;

  setLoading(true, 'Guardando categoría...');
  try {
    const res = await apiPost({ action: 'admin_save_category', slug: activeAdminSlug, nombre, orden });
    if (res.ok) {
      $('catNameInput').value = '';
      const cats = adminStoreData.categorias || (adminStoreData.categorias = []);
      cats.push({ id: res.id, nombre, imagen: '', orden });
      cats.sort((a, b) => Number(a.orden || 0) - Number(b.orden || 0));
      invalidateStore(activeAdminSlug);
      renderAdminCategoriesGrid();
      showToast('Categoría creada.', 'success');
    } else {
      showToast(res.error || 'No se pudo guardar.', 'error');
    }
  } catch (err) {
    showToast('Error de conexión.', 'error');
  } finally {
    setLoading(false);
  }
}

function askDeleteCategory(idCat) {
  const cats = (adminStoreData && adminStoreData.categorias) || [];
  const c = cats.find((x) => x.id === idCat);
  const n = ((adminStoreData && adminStoreData.productos) || []).filter((p) => p.idCat === idCat).length;
  const extra = n ? ` Tiene ${n} producto(s); quedarán sin categoría.` : '';
  openConfirmDialog('Eliminar categoría', `¿Eliminar la categoría "${c ? c.nombre : ''}"?${extra}`, async () => {
    const idx = cats.indexOf(c);
    if (idx >= 0) cats.splice(idx, 1);
    renderAdminCategoriesGrid();
    try {
      const res = await apiPost({ action: 'admin_delete_category', slug: activeAdminSlug, idCat });
      if (!res.ok) throw new Error(res.error || 'No se pudo eliminar.');
      invalidateStore(activeAdminSlug);
      showToast('Categoría eliminada.', 'success');
    } catch (err) {
      if (c && idx >= 0) cats.splice(idx, 0, c);
      renderAdminCategoriesGrid();
      showToast(err.message || 'No se pudo eliminar. Inténtalo de nuevo.', 'error');
    }
  });
}

// --- Apariencia y datos ---
function renderPalettePresets() {
  $('palettePresets').innerHTML = PALETTES.map((pal) => `
    <button type="button" onclick="setConfigColorInputs('${pal.p}','${pal.a}','${pal.b}'); previewConfigColors()" class="flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-medium hover:bg-slate-50">
      <span class="h-3.5 w-3.5 rounded-full" style="background:${pal.p}"></span>
      <span class="-ml-2.5 h-3.5 w-3.5 rounded-full ring-2 ring-white" style="background:${pal.a}"></span>
      ${pal.name}
    </button>`).join('');
}

function populateStoreConfigForm() {
  if (!adminStoreData || !adminStoreData.config) return;
  const cfg = adminStoreData.config;
  setConfigColorInputs(cfg.colorPrimario, cfg.colorAcento, cfg.colorFondo);
  $('cfgNameInput').value = cfg.nombre || '';
  $('cfgSloganInput').value = cfg.slogan || '';
  $('cfgWhatsappInput').value = cfg.whatsapp || '';
  const redes = cfg.redes || {};
  let fb = redes.fb || '';
  let tt = redes.tt || '';
  // Antes había un solo campo "Facebook / TikTok": si ahí hay un TikTok, se pasa a su campo
  if (!tt && /tiktok\./i.test(fb)) { tt = fb; fb = ''; }
  // Pagos, entrega y horario
  const pago = redes.pago || {};
  $('cfgPayOn').checked = !!pago.activo;
  $('cfgPayYape').value = pago.yape || '';
  $('cfgPayPlin').value = pago.plin || '';
  $('cfgPayHolder').value = pago.titular || '';
  $('cfgPayCash').checked = !!pago.efectivo;
  $('cfgPayBank').value = pago.banco || '';
  configPayQr = pago.qr || '';
  renderPayQr();
  const ent = redes.entrega || {};
  $('cfgShipOn').checked = !!ent.activo;
  $('cfgShipPickup').checked = !!ent.recojo;
  $('cfgShipDelivery').checked = !!ent.delivery;
  $('cfgShipCost').value = ent.costo || '';
  $('cfgShipFree').value = ent.gratisDesde || '';
  $('cfgShipZones').value = ent.zonas || '';
  syncShipFields();
  syncPayShipFields();
  const hor = storeHorario(cfg);
  $('cfgHoursOn').checked = hor.activo;
  renderHoursRows(hor.dias);
  syncHoursFields();
  $('cfgSocialIg').value = redes.ig || '';
  $('cfgSocialFb').value = fb;
  $('cfgSocialTt').value = tt;
  $('cfgCredits').value = redes.creditos || '';
  configBackdrop = normalizeBackdrop(cfg.redes && cfg.redes.fondo);
  configPortadas = storePortadas(cfg);
  configTplColores = {};
  Object.keys(TPL_COLORES).forEach((id) => { const c = tplColoresGuardados(cfg, id); if (Object.keys(c).length) configTplColores[id] = c; });
  configFiguras = {};
  TPL_CON_FIGURA.forEach((id) => { const u = tplFigura(cfg, id); if (u) configFiguras[id] = u; });
  $('cfgFigBeans').checked = redes.granosFigura === true;
  const portada = redes.portada || {};
  $('cfgCoverTitle').value = portada.titulo || '';
  $('cfgCoverText').value = portada.texto || '';
  $('cfgCoverBtn').value = portada.boton || '';
  $('cfgDsCover').value = ['video', 'figura', 'foto', 'producto'].includes(portada.desfile) ? portada.desfile : 'video';
  configDsVideo = portada.video || '';
  configDsPos = typeof dsVideoPos === 'function' ? dsVideoPos(portada) : { ...DS_POS_DEF };
  renderDsVideo();
  const saved = storePlantilla(cfg, { preview: false });
  configTpl = { id: saved.id, variante: saved.variante };
  renderFigura();
  configLogo = storeLogo(cfg);
  renderTplOptions();
  loadTplUsage();
  const u = storeLocation(cfg);
  $('cfgDireccion').value = u.direccion;
  fillLocationSelects(u);
  renderConfigAssetPreviews();
  previewConfigColors();
}

function setConfigColorInputs(primary, accent, bg) {
  $('cfgColorPrimary').value = hexToRgb(primary) ? primary : DEFAULT_THEME.colorPrimario;
  $('cfgColorAccent').value = hexToRgb(accent) ? accent : DEFAULT_THEME.colorAcento;
  $('cfgColorBg').value = hexToRgb(bg) ? bg : DEFAULT_THEME.colorFondo;
}

/** Vista previa en vivo de los colores elegidos (sin guardar). */
function previewConfigColors() {
  const p = $('cfgColorPrimary').value;
  const a = $('cfgColorAccent').value;
  const b = $('cfgColorBg').value;
  const on = (hex) => `rgb(${readableOn(hexToRgb(hex)).replace(/ /g, ',')})`;
  $('cfgColorPreview').style.background = b;
  $('cfgColorPreview').innerHTML = `
    <p class="mb-2 text-[11px] font-semibold uppercase tracking-wide text-slate-500">Vista previa</p>
    <div class="flex flex-wrap items-center gap-2">
      <span class="rounded-xl px-4 py-2 text-sm font-semibold" style="background:${p};color:${on(p)}">Agregar al pedido</span>
      <span class="rounded-lg px-2 py-0.5 text-xs font-bold" style="background:${a};color:${on(a)}">-20%</span>
      <span class="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-600">Categoría</span>
    </div>`;
  renderBackdropOptions();
  renderTplOptions();
}

function configColors() {
  return { colorPrimario: $('cfgColorPrimary').value, colorAcento: $('cfgColorAccent').value, colorFondo: $('cfgColorBg').value };
}

function renderBackdropOptions() {
  const box = $('cfgBackdropOptions');
  if (!box) return;
  const colors = configColors();
  box.innerHTML = BACKDROPS.map((b) => {
    const selected = configBackdrop.tipo === b.id;
    const noImage = b.id === 'imagen' && !configBackdrop.url;
    return `
      <button type="button" data-backdrop="${b.id}" onclick="selectBackdrop('${b.id}')" class="relative flex h-16 items-end overflow-hidden rounded-xl border-2 p-1.5 text-left transition ${selected ? 'border-slate-900' : 'border-slate-200 hover:border-slate-300'}">
        ${noImage ? '<span class="absolute inset-0 flex items-center justify-center text-slate-400"><i data-lucide="image-plus" class="h-5 w-5"></i></span>' : ''}
        <span class="relative rounded-md bg-white/90 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700">${b.name}</span>
        ${selected ? '<span class="absolute right-1 top-1 flex h-4 w-4 items-center justify-center rounded-full bg-slate-900 text-white"><i data-lucide="check" class="h-3 w-3"></i></span>' : ''}
      </button>`;
  }).join('');
  // Cada muestra se pinta con los colores elegidos
  const vars = themeStyle(colors);
  box.querySelectorAll('[data-backdrop]').forEach((el) => {
    const css = backdropCss({ tipo: el.dataset.backdrop, url: configBackdrop.url }, colors);
    el.style.cssText = `${vars};background-color:${colors.colorFondo};${css}`;
  });
  refreshIcons();
}

/* ---- Plantillas: selector ordenado por uso ---- */
/** Cuántas tiendas usan cada plantilla (de la vitrina pública, que ya está en caché). */
async function loadTplUsage() {
  if (tplUsage) return;
  try {
    const stores = await fetchShowcaseStores();
    const counts = {};
    stores.forEach((st) => {
      const id = savedPlantilla(st.config).id;
      counts[id] = (counts[id] || 0) + 1;
    });
    tplUsage = counts;
    renderTplOptions();
  } catch (e) {}
}

/** Plantillas nuevas: siempre a la vista, en este orden. */
const TPL_NUEVAS = ['principal', 'atelier', 'arco', 'orbita', 'grano', 'foco'];
let tplOtrasAbiertas = false;
let tplOtrasManual = false;
function toggleTplOtras() { tplOtrasAbiertas = !tplOtrasAbiertas; tplOtrasManual = true; renderTplOptions(); }

/** Miniatura dibujada con CSS (sin imágenes) para cada plantilla. */
function tplThumb(t, variante, colors) {
  const P = colors.colorPrimario;
  const A = colors.colorAcento;
  const vt = t.variantes ? (t.variantes.find((v) => v.id === variante) || t.variantes[0]).theme : '';
  const sq = (cls, style = '') => `<span class="absolute ${cls}" style="${style}"></span>`;
  switch (t.id) {
    case 'arco':
      return `<span class="absolute inset-0" style="background:linear-gradient(120deg,#fdf1e8,#f6dccb)"></span>
        ${sq('right-[8%] top-[18%] h-[82%] w-[34%] rounded-t-full', 'background:radial-gradient(circle at 50% 30%,#f6decd,#e6bd9f)')}
        <img src="/assets/img/arco-figura.webp" alt="" class="absolute bottom-0 right-[6%] h-[86%] w-auto" loading="lazy">
        <span class="absolute left-2.5 top-[38%] text-[22px] font-semibold leading-none text-[#7a3a17]" style="font-family:'Cormorant',Georgia,serif">Marca</span>`;
    case 'desfile':
      return `<span class="absolute inset-0 bg-white"></span>${sq('inset-y-0 right-0 w-1/2 bg-[#1D4FD8]')}${sq('left-0 top-0 h-[38%] w-1/2 bg-[#F5F5F7]')}
        <span class="absolute left-2.5 top-[18%] text-[13px] leading-[1.05] text-[#181a21]" style="font-family:'Montserrat',sans-serif"><b class="block font-extrabold text-[#1D4FD8]">Mi</b>Producto</span>
        ${sq('left-2.5 top-[58%] h-1.5 w-12 rounded bg-slate-200')}${sq('left-2.5 top-[66%] h-1.5 w-9 rounded bg-slate-200')}
        ${sq('left-1/2 top-[46%] h-7 w-7 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#1D4FD8] ring-4 ring-white')}
        ${sq('right-[22%] top-[16%] h-[70%] w-6 rounded-t-lg rounded-b-md bg-white/90 shadow-lg')}${sq('right-[25.5%] top-[8%] h-3 w-2.5 rounded-sm bg-white/90')}
        ${[0, 1, 2, 3].map((k) => sq('right-1.5 h-2.5 w-2.5 rounded-full border border-white/70', `top:${30 + k * 16}px`)).join('')}
        <span class="absolute left-1.5 bottom-1.5 rounded-md bg-[#181a21] px-1.5 py-0.5 text-[9px] font-semibold text-[#E9D6B8]">✦ Premium</span>`;
    case 'relato':
      return `<span class="absolute inset-0 bg-[#F4ECE0]"></span>${sq('inset-x-0 top-0 h-[56%] bg-gradient-to-b from-[#3a2a22] to-[#1d130e]')}
        <span class="absolute left-2.5 top-[16%] text-[8px] uppercase tracking-[.2em] text-[#e9d6b8]/80" style="font-family:'Jost',sans-serif">Rioja</span>
        <span class="absolute left-2.5 top-[26%] text-[17px] leading-none text-[#F4ECE0]" style="font-family:'Cormorant',Georgia,serif">Mi <i class="text-[#d8b27e]">tienda</i></span>
        ${sq('left-2.5 top-[45%] h-1 w-10 rounded bg-[#F4ECE0]/40')}
        ${sq('left-2.5 bottom-2 h-[34%] w-[28%] rounded-md bg-[#c9a27a]')}${sq('left-[36%] bottom-4 h-[34%] w-[28%] rounded-md bg-[#7a2030]')}${sq('left-[69%] bottom-2 h-[34%] w-[24%] rounded-md bg-[#b8884b]')}
        <span class="absolute right-1.5 top-1.5 rounded-md bg-[#F4ECE0] px-1.5 py-0.5 text-[9px] font-semibold text-[#2b1b14]">✦ Premium</span>`;
    case 'giro':
      return `<span class="absolute inset-0 bg-[#F6F1E9]"></span>${sq('inset-y-0 left-0 w-1/2 bg-[#E9DCCB]')}
        ${sq('left-[25%] top-1/2 h-16 w-16 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/40')}
        ${sq('left-[25%] top-1/2 h-[4.2rem] w-[3.3rem] -translate-x-1/2 -translate-y-1/2 -rotate-6 rounded-md bg-[#b98d62] shadow-lg ring-2 ring-white/70')}
        ${[0, 1, 2].map((k) => sq('left-1/2 h-3.5 w-3.5 -translate-x-1/2 rounded-full border-2 border-[#F6F1E9] bg-[#cfb79c]', `top:${30 + k * 20}px`)).join('')}
        <span class="absolute left-[58%] top-[30%] text-[9px] text-[#2A211D]" style="font-family:'Playfair Display',Georgia,serif">01 / 03</span>
        <span class="absolute left-[58%] top-[44%] text-[17px] font-semibold leading-none text-[#2A211D]" style="font-family:'Playfair Display',Georgia,serif">Café</span>
        ${sq('left-[58%] bottom-4 h-3 w-12 rounded-sm bg-[#A47B4F]')}
        <span class="absolute right-1.5 top-1.5 rounded-md bg-[#2A211D] px-1.5 py-0.5 text-[9px] font-semibold text-[#E9D6B8]">✦ Premium</span>`;
    case 'foco':
      return `<span class="absolute inset-0 bg-[#D5EAE1]"></span>${sq('inset-x-2 top-2 bottom-0 rounded-t-xl bg-white')}
        ${sq('left-1/2 -top-8 h-20 w-20 rounded-full bg-[#DEF0E9]')}
        <span class="absolute right-3.5 top-4 text-[15px] font-extrabold leading-none tracking-tight text-[#0F7A55]" style="font-family:'Plus Jakarta Sans',sans-serif">Marca</span>
        ${sq('bottom-2 left-3.5 h-9 w-[22%] rounded-lg bg-[#EFEDE9]')}${sq('bottom-2 right-3.5 h-9 w-[22%] rounded-lg bg-[#EFEDE9]')}
        ${sq('bottom-1 left-1/2 h-[3.4rem] w-[32%] -translate-x-1/2 rounded-lg bg-[#0F7A55] shadow-md')}
        ${sq('bottom-[2.1rem] left-1/2 h-6 w-[22%] -translate-x-1/2 rounded-md bg-[#f3e6d4] shadow')}${sq('bottom-2.5 left-1/2 h-2 w-[20%] -translate-x-1/2 rounded-full bg-white')}`;
    case 'grano':
      return `<span class="absolute inset-0 bg-[#EFEDE8]"></span>
        ${sq('left-2 right-2 top-1.5 h-2.5 rounded-full bg-[#1F4D3F]')}
        <span class="absolute inset-x-0 top-[22%] text-center text-[13px] font-bold leading-none text-[#8B5A2B]" style="font-family:'Roboto Slab',Georgia,serif">Café</span>
        ${sq('bottom-0 left-1/2 h-[2.4rem] w-[4.8rem] -translate-x-1/2 rounded-t-full border-[3px] border-b-0 border-[#B8894B] bg-[#1F4D3F]')}
        <img src="/assets/img/grano-empaque.webp?v=2" alt="" class="absolute bottom-1 left-1/2 h-[3.4rem] w-auto -translate-x-1/2" loading="lazy">`;
    case 'orbita':
      return `<span class="absolute inset-0 bg-[#F7F3EB]"></span>
        <span class="absolute left-2.5 top-[30%] text-[21px] font-bold leading-none tracking-tight" style="font-family:'Fraunces',Georgia,serif;color:#9A7A3F">Marca</span>
        <img src="/assets/img/orbita-figura.webp" alt="" class="absolute bottom-0 right-[4%] h-[88%] w-auto" loading="lazy">
        ${sq('bottom-2 left-2.5 h-3 w-3 rounded-full bg-white/80 ring-1 ring-black/10')}${sq('bottom-2 left-7 h-5 w-3 rounded-full bg-white ring-1 ring-black/10')}${sq('bottom-2 left-[2.75rem] h-3 w-3 rounded-full bg-white/80 ring-1 ring-black/10')}`;
    case 'atelier':
      return `<span class="absolute inset-0 bg-[#e5e1d8]"></span>${sq('inset-x-0 top-0 h-3 bg-[#2a1d17]')}
        ${sq('inset-x-0 top-3 h-[3.6rem]', 'background:linear-gradient(180deg,#6d5847,#2a1d17)')}
        <span class="absolute inset-x-0 top-[1.55rem] text-center text-[19px] leading-none tracking-tight text-[#e5e1d8]" style="font-family:'EB Garamond',Georgia,serif">Textil</span>
        ${sq('bottom-2 left-2.5 h-[2.9rem] w-[27%] bg-[#cfc7b9]')}${sq('bottom-2 left-1/2 h-[2.9rem] w-[27%] -translate-x-1/2 bg-[#cfc7b9]')}${sq('bottom-2 right-2.5 h-[2.9rem] w-[27%] bg-[#cfc7b9]')}`;
    case 'boutique':
      return `<span class="absolute inset-0 bg-[#fbf9f6]"></span>${sq('inset-x-0 top-0 h-2 bg-[#1d1a16]')}
        ${sq('inset-x-0 top-2 h-14', 'background:linear-gradient(180deg,#8a7563,#2a241d)')}
        ${sq('left-1/2 top-4 h-5 w-5 -translate-x-1/2 rounded-full border border-white/70 bg-white/90')}
        <span class="absolute left-1/2 top-10 -translate-x-1/2 font-serif text-[11px] text-white">Aa</span>
        ${sq('bottom-2 left-3 h-[2.6rem] w-[27%] bg-[#e6ddd0]')}${sq('bottom-2 left-1/2 h-[2.6rem] w-[27%] -translate-x-1/2 bg-[#e6ddd0]')}${sq('bottom-2 right-3 h-[2.6rem] w-[27%] bg-[#e6ddd0]')}`;
    case 'editorial':
      return `<span class="absolute inset-0 bg-white"></span><span class="absolute left-2 top-1 font-sans text-[26px] font-black uppercase leading-none tracking-tighter text-slate-900">AB</span>
        ${sq('inset-x-2 top-9 h-0.5 bg-slate-900')}${sq('bottom-2 left-2 h-11 w-[44%] border-2 border-slate-900')}${sq('bottom-2 right-2 h-11 w-[44%] border-2 border-slate-900')}
        ${sq('bottom-2 left-2 h-2.5 w-[44%] bg-slate-900')}${sq('bottom-2 right-2 h-2.5 w-[44%] bg-slate-900')}`;
    case 'mercado':
      return `<span class="absolute inset-0 bg-slate-50"></span>${sq('inset-x-0 top-0 h-6', `background:linear-gradient(120deg,${P},${A})`)}
        ${sq('left-2 top-3 h-7 w-7 rounded-lg border-2 border-white bg-white shadow')}
        ${[0, 1, 2].map((k) => `${sq(`inset-x-2 h-5 rounded-lg bg-white shadow-sm`, `top:${44 + k * 24}px`)}${sq('h-3 w-3 rounded bg-slate-200', `top:${48 + k * 24}px;left:12px`)}${sq('h-3 w-6 rounded-full', `top:${48 + k * 24}px;right:12px;background:${P}`)}`).join('')}`;
    case 'vitrina': {
      const dark = vt === 'dark';
      return `<span class="absolute inset-0" style="${vitrinaBackdropCss(vt)}"></span>
        ${sq(`inset-x-3 bottom-3 top-5 rounded-xl border ${dark ? 'border-white/15 bg-white/10' : 'border-white/80 bg-white/55'} shadow-sm backdrop-blur`)}
        ${sq(`left-5 top-7 h-9 w-[calc(100%-2.5rem)] rounded-lg ${dark ? 'bg-white/15' : 'bg-white/70'}`)}
        ${sq(`bottom-5 left-5 h-2 w-10 rounded ${dark ? 'bg-white/70' : 'bg-slate-900/70'}`)}
        ${sq(`bottom-5 right-5 h-4 w-8 rounded-md ${dark ? 'bg-white' : vt === 'warm' ? 'bg-[#6b3f28]' : 'bg-slate-900'}`)}`;
    }
    case 'neon': {
      const N = { naranja: '#ff6a00', verde: '#10e58b', rojo: '#ff3b30', cian: '#22d3ee' }[variante] || (variante === 'tienda' ? P : '#ff6a00');
      return `<span class="absolute inset-0" style="background:radial-gradient(circle at 80% 0%, ${N}44, transparent 55%), #0d0d11"></span>
        ${sq('left-3 right-3 top-3 h-6 rounded-full border border-white/10', 'background:linear-gradient(180deg,#0b0b0e,#141419);box-shadow:inset 0 3px 6px #000')}
        ${sq('left-4 top-[15px] h-4 w-12 rounded-full', `background:${N}aa;box-shadow:0 0 12px ${N}`)}
        ${sq('bottom-3 left-3 h-[3.6rem] w-[42%] rounded-xl border border-white/10', 'background:linear-gradient(180deg,#17171c,#0f0f13)')}${sq('bottom-3 right-3 h-[3.6rem] w-[42%] rounded-xl border border-white/10', 'background:linear-gradient(180deg,#17171c,#0f0f13)')}
        ${sq('bottom-5 left-5 h-2 w-8 rounded', `background:${N};box-shadow:0 0 8px ${N}`)}
        ${sq('bottom-[1.1rem] right-5 h-5 w-5 rounded-full', `background:repeating-linear-gradient(135deg,#0008 0 2px,transparent 2px 4px),${N};box-shadow:0 0 10px ${N}`)}`;
    }
    case 'artesanal':
      return `<span class="absolute inset-0 bg-[#faf8f5]"></span>${sq('inset-x-2 top-2 h-11 rounded-t-xl', 'background:linear-gradient(160deg,#6b4423,#3a2414);border-radius:10px 10px 50% 50% / 10px 10px 30% 30%')}
        ${sq('left-1/2 top-9 h-6 w-6 -translate-x-1/2 rounded-full border-2 border-[#faf8f5] bg-[#efe4d6]')}
        ${sq('bottom-2 left-3 h-9 w-[42%] rounded-xl', 'background:linear-gradient(180deg,#5a3a22,#2a1a0e)')}${sq('bottom-2 right-3 h-9 w-[42%] rounded-xl', 'background:linear-gradient(180deg,#5a3a22,#2a1a0e)')}
        ${sq('bottom-7 left-[25%] h-7 w-7 -translate-x-1/2 rounded-full border-2 border-white bg-[#d9c4a8] shadow')}${sq('bottom-7 right-[25%] h-7 w-7 translate-x-1/2 rounded-full border-2 border-white bg-[#d9c4a8] shadow')}
        ${sq('bottom-3 right-5 h-3 w-3 rounded-full bg-white')}${sq('bottom-3 left-[3.4rem] h-3 w-3 rounded-full bg-white')}`;
    default:
      return `<span class="absolute inset-0" style="background:${colors.colorFondo}"></span>
        ${sq('inset-x-3 top-3 h-8 rounded-lg', `background:${P}`)}
        <span class="absolute inset-x-3 top-[3.1rem] grid grid-cols-3 gap-1.5"><span class="aspect-square rounded bg-white shadow-sm"></span><span class="aspect-square rounded bg-white shadow-sm"></span><span class="aspect-square rounded bg-white shadow-sm"></span></span>`;
  }
}

/** Colores propios de la plantilla elegida: primero "Originales", luego cada color para cambiarlo. */
function renderTplColors() {
  const box = $('cfgTplColors');
  if (!box) return;
  const id = configTpl.id;
  const defs = TPL_COLORES[id];
  show(box, !!defs);
  show('cfgColorsGeneral', !!defs);
  if (!defs) { box.innerHTML = ''; return; }
  const mine = configTplColores[id] || {};
  const original = !Object.keys(mine).length;
  const def = PLANTILLAS.find((t) => t.id === id);
  box.innerHTML = `
    <div class="space-y-3 rounded-xl border border-slate-200 p-4">
      <div>
        <p class="text-sm font-semibold text-slate-900">Colores de la plantilla ${esc(def ? def.name : id)}</p>
        <p class="text-xs text-slate-500">Cambia el color que quieras. Cada plantilla guarda los suyos.</p>
      </div>
      <button type="button" onclick="resetTplColors()" aria-pressed="${original}" class="flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-semibold ${original ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-200 text-slate-700 hover:bg-slate-50'}">
        <span class="flex">${defs.map((d, i) => `<span class="h-3.5 w-3.5 rounded-full ring-2 ${original ? 'ring-slate-900' : 'ring-white'} ${i ? '-ml-1.5' : ''}" style="background:${d.def}"></span>`).join('')}</span>
        Originales de la plantilla
      </button>
      <div class="grid grid-cols-2 gap-2 sm:grid-cols-4">
        ${defs.map((d) => `
          <label class="rounded-xl border ${mine[d.k] ? 'border-slate-400' : 'border-slate-200'} bg-slate-50 p-2.5">
            <span class="mb-1 block text-[11px] font-semibold text-slate-600">${esc(d.label)}</span>
            <input type="color" value="${esc(mine[d.k] || d.def)}" oninput="setTplColor('${d.k}', this.value)" class="h-9 w-full cursor-pointer rounded border-0 bg-transparent">
          </label>`).join('')}
      </div>
    </div>`;
}

function setTplColor(k, hex) {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) return;
  const id = configTpl.id;
  configTplColores[id] = { ...(configTplColores[id] || {}), [k]: hex.toLowerCase() };
  // Deja de estar marcado "Originales" (sin volver a dibujar: el selector de color sigue abierto)
  const btn = $('cfgTplColors').querySelector('button[aria-pressed="true"]');
  if (btn) {
    btn.setAttribute('aria-pressed', 'false');
    btn.className = btn.className.replace('border-slate-900 bg-slate-900 text-white', 'border-slate-200 text-slate-700 hover:bg-slate-50');
    btn.querySelectorAll('.ring-slate-900').forEach((el) => el.classList.replace('ring-slate-900', 'ring-white'));
  }
  schedulePreview();
}

function resetTplColors() {
  delete configTplColores[configTpl.id];
  renderTplColors();
  schedulePreview();
}

function renderTplOptions() {
  renderTplColors();
  const box = $('cfgTplOptions');
  if (!box) return;
  const colors = configColors();
  const vars = themeStyle(colors);
  const saved = adminStoreData ? savedPlantilla(adminStoreData.config).id : 'clasico';
  const uses = (t) => (tplUsage && tplUsage[t.id]) || 0;
  // Las 6 nuevas siempre a la vista y en este orden; las antiguas, detrás de un botón
  const nuevas = TPL_NUEVAS.map((id) => PLANTILLAS.find((t) => t.id === id)).filter(Boolean);
  const antiguas = PLANTILLAS.filter((t) => !TPL_NUEVAS.includes(t.id) && !t.premium)
    .map((t, i) => ({ t, i })).sort((a, b) => uses(b.t) - uses(a.t) || a.i - b.i).map((x) => x.t);
  if (!tplOtrasManual && antiguas.some((t) => t.id === configTpl.id)) tplOtrasAbiertas = true;
  const card = (t) => {
    const sel = configTpl.id === t.id;
    const tag = t.id === saved ? 'Tu plantilla' : '';
    return `
      <button type="button" onclick="selectTpl('${t.id}')" aria-pressed="${sel}" class="group self-start text-left">
        <span class="relative block h-28 overflow-hidden rounded-2xl border-2 transition ${sel ? 'border-slate-900 ring-2 ring-slate-900/10' : 'border-slate-200 group-hover:border-slate-300'}" style="${vars}">
          ${tplThumb(t, sel ? configTpl.variante : '', colors)}
          ${tag ? `<span class="absolute left-1.5 top-1.5 rounded-md bg-slate-900/85 px-1.5 py-0.5 text-[10px] font-semibold text-white">${tag}</span>` : ''}
        </span>
        <span class="mt-2 block text-sm font-semibold text-slate-900">${t.name}</span>
        <span class="block text-xs leading-snug text-slate-500">${t.desc}</span>
      </button>`;
  };
  // Premium: solo aparece si el administrador de Cataloko la habilitó para esta tienda
  const esPremium = !!(adminStoreData && adminStoreData.config && adminStoreData.config.premium);
  const premium = esPremium ? PLANTILLAS.filter((t) => t.premium) : [];
  box.innerHTML = nuevas.map(card).join('') + (premium.length ? `
    <div class="col-span-full mt-1 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#8a6a45]"><span>✦ Premium</span><span class="h-px flex-1 bg-[#e7dccd]"></span></div>
    ${premium.map(card).join('')}` : '');
  $('cfgTplMore').innerHTML = antiguas.length ? `
    <button type="button" onclick="toggleTplOtras()" aria-expanded="${tplOtrasAbiertas}" class="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">
      ${tplOtrasAbiertas ? 'Ocultar otras plantillas' : `Ver otras plantillas (${antiguas.length})`}
      <svg viewBox="0 0 20 20" fill="currentColor" class="h-4 w-4 transition ${tplOtrasAbiertas ? 'rotate-180' : ''}" aria-hidden="true"><path fill-rule="evenodd" d="M5.23 7.21a.75.75 0 0 1 1.06.02L10 11.17l3.71-3.94a.75.75 0 1 1 1.08 1.04l-4.25 4.5a.75.75 0 0 1-1.08 0l-4.25-4.5a.75.75 0 0 1 .02-1.06Z" clip-rule="evenodd"/></svg>
    </button>
    ${tplOtrasAbiertas ? `<div class="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">${antiguas.map(card).join('')}</div>` : ''}` : '';

  const def = PLANTILLAS.find((t) => t.id === configTpl.id) || PLANTILLAS[0];
  $('cfgTplVariants').innerHTML = def.variantes ? `
    <div>
      <span class="label">Versión de ${def.name}</span>
      <div class="flex flex-wrap gap-2">
        ${def.variantes.map((v) => `<button type="button" onclick="selectTplVariant('${v.id}')" aria-pressed="${configTpl.variante === v.id}" class="${configTpl.variante === v.id ? 'chip-on' : 'chip-off'} py-1.5 text-xs">${v.name}</button>`).join('')}
      </div>
    </div>` : '';

  const opt = (group, items, current, fn) => items.map((x) => `<button type="button" onclick="${fn}('${x.id}')" aria-pressed="${current === x.id}" class="${current === x.id ? 'chip-on' : 'chip-off'} py-1.5 text-xs">${x.name}</button>`).join('');
  $('cfgLogoSize').innerHTML = opt('t', LOGO_TAMANOS, configLogo.tamano, 'selectLogoSize');
  $('cfgLogoShape').innerHTML = opt('f', [{ id: '', name: 'Según plantilla' }, ...LOGO_FORMAS], configLogo.forma, 'selectLogoShape');
}

function selectTpl(id) {
  const def = PLANTILLAS.find((t) => t.id === id) || PLANTILLAS[0];
  const keep = def.variantes && def.variantes.some((v) => v.id === configTpl.variante);
  configTpl = { id: def.id, variante: def.variantes ? (keep ? configTpl.variante : def.variantes[0].id) : '' };
  renderTplOptions();
  renderFigura();
}

function selectTplVariant(id) {
  configTpl.variante = id;
  renderTplOptions();
}

function selectLogoSize(id) {
  configLogo.tamano = id;
  renderTplOptions();
}

function selectLogoShape(id) {
  configLogo.forma = id;
  renderTplOptions();
}

/** Abre la tienda en otra pestaña con la plantilla elegida, sin guardar nada. */
function previewTpl() {
  const url = new URL(storeUrl(activeAdminSlug));
  url.searchParams.set('plantilla', configTpl.id);
  if (configTpl.variante) url.searchParams.set('variante', configTpl.variante);
  url.searchParams.set('logo', configLogo.tamano);
  if (configLogo.forma) url.searchParams.set('forma', configLogo.forma);
  window.open(url.toString(), '_blank', 'noopener');
}

function selectBackdrop(tipo) {
  if (tipo === 'imagen' && !configBackdrop.url) {
    $('cfgBackdropUpload').querySelector('input').click();
    return;
  }
  configBackdrop = { ...configBackdrop, tipo };
  renderBackdropOptions();
}

function renderConfigAssetPreviews() {
  const cfg = (adminStoreData && adminStoreData.config) || {};
  $('cfgLogoPreviewBox').innerHTML = cfg.logoUrl
    ? `<img src="${esc(cfg.logoUrl)}" alt="" class="h-full w-full object-contain" onerror="fallbackImg(this)">`
    : `<span class="text-[10px] text-slate-400">Sin logo</span>`;
  renderCovers();
}

const MAX_PORTADAS = 6;

function renderCovers() {
  const box = $('cfgCoversBox');
  if (!box) return;
  box.innerHTML = configPortadas.map((u, i) => `
    <div class="relative aspect-[16/9] overflow-hidden rounded-xl border ${i ? 'border-slate-200' : 'border-slate-900 ring-2 ring-slate-900/10'} bg-slate-50">
      <img src="${esc(imgUrl(u, 400))}" alt="Portada ${i + 1}" class="h-full w-full object-cover" onerror="fallbackImg(this)">
      ${i ? '' : '<span class="absolute left-1.5 top-1.5 rounded-md bg-slate-900/85 px-1.5 py-0.5 text-[10px] font-semibold text-white">Principal</span>'}
      <div class="absolute inset-x-1.5 bottom-1.5 flex justify-end gap-1">
        ${i ? `<button type="button" onclick="moveCover(${i})" class="rounded-lg bg-white/95 px-2 py-1 text-[11px] font-semibold text-slate-800 shadow hover:bg-white" title="Usar como principal">Principal</button>` : ''}
        <button type="button" onclick="removeCover(${i})" class="rounded-lg bg-white/95 px-2 py-1 text-[11px] font-semibold text-rose-600 shadow hover:bg-white" aria-label="Quitar portada ${i + 1}">Quitar</button>
      </div>
    </div>`).join('') + (configPortadas.length < MAX_PORTADAS ? `
    <label class="flex aspect-[16/9] cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-slate-300 text-xs font-semibold text-slate-600 hover:border-slate-400 hover:bg-slate-50">
      <i data-lucide="image-plus" class="h-5 w-5"></i>${configPortadas.length ? 'Agregar foto' : 'Subir portada'}
      <input type="file" accept="image/*" multiple onchange="uploadCovers(event)" class="hidden">
    </label>` : '');
  refreshIcons();
}

function removeCover(i) {
  configPortadas.splice(i, 1);
  renderCovers();
  showToast('Foto quitada. Pulsa “Guardar cambios” para confirmar.');
}

function moveCover(i) {
  const [u] = configPortadas.splice(i, 1);
  configPortadas.unshift(u);
  renderCovers();
}

function renderFigura() {
  const box = $('cfgFigPreview');
  if (!box) return;
  const id = configTpl.id;
  const usa = TPL_CON_FIGURA.includes(id);
  const propia = usa ? configFiguras[id] || '' : '';
  const ejemplo = { grano: '/assets/img/grano-empaque.webp?v=2', orbita: '/assets/img/orbita-figura.webp', desfile: '' }[id] ?? '/assets/img/arco-figura.webp';
  box.innerHTML = propia || ejemplo
    ? `<img src="${esc(propia || ejemplo)}" alt="" class="h-full w-full object-contain ${propia ? '' : 'opacity-60'}">`
    : '<span class="px-1 text-center text-[10px] text-slate-400">Sin imagen</span>';
  renderDsVideo();
  const def = PLANTILLAS.find((t) => t.id === id);
  $('cfgFigFor').textContent = usa
    ? `Para la plantilla ${def ? def.name : id}. ${propia ? 'Esta es la tuya.' : id === 'desfile' ? 'Aún no subes una.' : 'Ahora va la de ejemplo.'} Cada plantilla guarda la suya.`
    : 'Esta plantilla no usa imagen sin fondo. Elige Arco, Órbita, Grano o Desfile para subirla.';
  $('cfgFigBtnLabel').textContent = propia ? 'Cambiar imagen' : 'Subir imagen';
  show('cfgFigActions', usa);
  show('cfgFigBeansRow', id === 'grano' && !!propia);
  show('cfgFigRemove', !!propia);
  renderPortadaPanel();
}

/** Diseño → Portada: muestra solo lo que usa la plantilla elegida y dice dónde se ve cada cosa. */
function renderPortadaPanel() {
  if (!$('cfgCoverTextsBox')) return;
  const id = configTpl.id;
  const p = tplPortada(id);
  const def = PLANTILLAS.find((t) => t.id === id);
  const nombre = def ? def.name : 'tu plantilla';
  const campos = [['Title', p.titulo], ['Btn', p.boton], ['Text', p.texto]];
  campos.forEach(([k, v]) => {
    show(`cfgCover${k}Row`, !!v);
    if (v) $(`cfgCover${k}Hint`).textContent = k === 'Btn' ? `Se ve en el botón principal. Si lo dejas vacío dice “${v}”.` : `Se ve en: ${v}.`;
  });
  if (p.boton) $('cfgCoverBtn').placeholder = p.boton;
  show('cfgCoverTextsBox', campos.some(([, v]) => v));
  // Las fotos: cuántas usa y dónde salen
  const fotos = {
    varias: ['Fotos de portada', '(hasta 6)', 'Se muestran una tras otra. La primera también sale al compartir tu tienda.'],
    una: ['Foto de portada', '', `${nombre} usa solo la primera foto. También sale al compartir tu tienda.`],
    marca: ['Foto de “La marca”', '', `En ${nombre} la primera foto sale en la sección “La marca”. También sale al compartir tu tienda.`],
    desfile: ['Foto de la primera pantalla', '', 'Va la primera foto. También sale al compartir tu tienda.'],
    relato: ['Fotos de portada', '(hasta 6)', 'La primera va detrás del nombre (o mientras carga tu video). La segunda sale en la franja “Desde …” más abajo. La primera también sale al compartir tu tienda.'],
    0: ['Foto para compartir tu tienda', '', `${nombre} no muestra fotos en la portada. La primera foto se usa solo cuando compartes tu enlace (WhatsApp, Facebook).`],
  }[p.fotos] || ['Fotos de portada', '(hasta 6)', ''];
  $('cfgCoversTitle').textContent = fotos[0];
  $('cfgCoversMax').textContent = fotos[1];
  $('cfgCoversHint').textContent = fotos[2];
  // Imagen sin fondo: solo en las plantillas que la usan, y arriba de todo porque es lo principal
  const fig = TPL_CON_FIGURA.includes(id);
  show('cfgFigBox', fig);
  $('cfgFigBox').style.order = fig ? '1' : '4';
  $('cfgCoversWrap').style.order = p.fotos === 0 ? '5' : '3';
  $('cfgPortadaIntro').textContent = `Así se arma la portada de ${nombre}. Aquí solo ves lo que esta plantilla usa.`;
  show('cfgCoversWrap', true);
  dsPanelMode();
}

/* Video propio de la primera pantalla (Desfile) */
let configDsVideo = '';
const DS_POS_DEF = { x: 80, y: 38, z: 100 };
let configDsPos = { ...DS_POS_DEF };

/** Aplica el encuadre al celular de muestra y a las barras. */
function paintDsPos() {
  const v = $('cfgDsPhoneVideo');
  if (!v) return;
  const { x, y, z } = configDsPos;
  // Igual que en la tienda: más de 100 acerca; menos de 100 lo hace más bajo (se ve más ancho) y se funde
  const h = Math.min(100, z);
  const fade = h < 100 ? 'linear-gradient(180deg, transparent 0, #000 14%, #000 86%, transparent 100%)' : 'none';
  Object.assign(v.style, {
    position: 'absolute', left: '0', width: '100%', height: `${h}%`, top: `${(100 - h) * y / 100}%`,
    objectPosition: `${x}% ${y}%`, transformOrigin: `${x}% ${y}%`, transform: `scale(${Math.max(100, z) / 100})`,
    maskImage: fade, webkitMaskImage: fade,
  });
  $('cfgDsPosX').value = x;
  $('cfgDsPosY').value = y;
  $('cfgDsPosZ').value = z;
}

function setDsPos() {
  configDsPos = { x: +$('cfgDsPosX').value, y: +$('cfgDsPosY').value, z: +$('cfgDsPosZ').value };
  paintDsPos();
  schedulePreview();
}

function resetDsPos() {
  configDsPos = { ...DS_POS_DEF };
  paintDsPos();
  schedulePreview();
}

/** Arrastrar el video dentro del celular de muestra (mouse o dedo). */
(function initDsPhoneDrag() {
  let start = null;
  document.addEventListener('pointerdown', (e) => {
    const box = e.target.closest && e.target.closest('#cfgDsPhone');
    if (!box) return;
    start = { px: e.clientX, py: e.clientY, x: configDsPos.x, y: configDsPos.y, w: box.clientWidth, h: box.clientHeight };
    box.setPointerCapture && box.setPointerCapture(e.pointerId);
    box.classList.add('cursor-grabbing');
  });
  document.addEventListener('pointermove', (e) => {
    if (!start) return;
    // Mover el dedo a la derecha muestra lo que está a la izquierda (como arrastrar una foto)
    const k = 100 / Math.max(40, Math.min(start.w, start.h) * 0.8);
    configDsPos.x = Math.round(Math.min(100, Math.max(0, start.x - (e.clientX - start.px) * k)));
    configDsPos.y = Math.round(Math.min(100, Math.max(0, start.y - (e.clientY - start.py) * k)));
    paintDsPos();
  });
  const end = () => {
    if (!start) return;
    start = null;
    const box = $('cfgDsPhone');
    if (box) box.classList.remove('cursor-grabbing');
    schedulePreview();
  };
  document.addEventListener('pointerup', end);
  document.addEventListener('pointercancel', end);
})();
function renderDsVideo() {
  if (!$('cfgDsVideoRow')) return;
  const rl = typeof configTpl !== 'undefined' && configTpl && configTpl.id === 'relato';
  show('cfgDsVideoRow', typeof configTpl !== 'undefined' && configTpl && ((configTpl.id === 'desfile' && $('cfgDsCover').value === 'video') || rl));
  dsPanelMode();
  $('cfgDsVideoInfo').textContent = configDsVideo ? 'Va tu video. Pulsa “Guardar cambios” si lo acabas de subir.'
    : rl ? 'Sin video: detrás del nombre va tu primera foto de portada.' : 'Va el video de la plantilla (tela con luz).';
  $('cfgDsVideoLabel').textContent = configDsVideo ? 'Cambiar video' : 'Subir tu video';
  show('cfgDsVideoRemove', !!configDsVideo);
  // Celular de muestra con el video que va (el propio o el de la plantilla); Relato no lo usa
  if (rl) return;
  const v = $('cfgDsPhoneVideo');
  const src = configDsVideo || '/assets/video/desfile-tela.mp4?v=2';
  if (v && v.getAttribute('src') !== src) {
    v.setAttribute('src', src);
    if (!configDsVideo) v.setAttribute('poster', '/assets/video/desfile-tela.webp?v=2'); else v.removeAttribute('poster');
    const p = v.play && v.play();
    if (p && p.catch) p.catch(() => {});
  }
  paintDsPos();
}

/** Desfile: la primera pantalla es UNA sola cosa (video, imagen sin fondo, foto o producto).
    Se muestra solo lo que corresponde a lo elegido. */
function dsPanelMode() {
  if (!$('cfgDsBox') || typeof configTpl === 'undefined' || !configTpl) return;
  const ds = configTpl.id === 'desfile';
  const rl = configTpl.id === 'relato'; // Relato: solo el video de portada (va detrás del nombre)
  show('cfgDsBox', ds || rl);
  show('cfgDsCoverRow', ds);
  show('cfgDsPosBox', ds);
  if (rl) { show('cfgFigBox', false); show('cfgCoversWrap', true); show('cfgDsModeHint', false); return; }
  if (!ds) return;
  const mode = $('cfgDsCover').value;
  show('cfgFigBox', mode === 'figura');
  show('cfgCoversWrap', mode === 'foto');
  $('cfgFigBox').style.order = '1';
  $('cfgCoversWrap').style.order = '1';
  $('cfgDsModeHint').textContent = {
    video: '',
    figura: 'Sube abajo tu imagen sin fondo.',
    foto: 'Sube abajo tu foto (horizontal se ve mejor).',
    producto: 'Va la foto de tu producto destacado (o el primero), sin fondo. No necesitas subir nada.',
  }[mode] || '';
  show('cfgDsModeHint', !!$('cfgDsModeHint').textContent);
}

function removeDsVideo() {
  configDsVideo = '';
  renderDsVideo();
  schedulePreview();
  showToast('Video quitado. Pulsa “Guardar cambios” para confirmar.');
}

async function uploadDsVideo(e) {
  const file = e.target.files && e.target.files[0];
  e.target.value = '';
  if (!file) return;
  if (!/^video\/(mp4|webm)$/.test(file.type) && !/\.(mp4|webm)$/i.test(file.name)) { showToast('Usa un video MP4 o WebM.', 'error'); return; }
  if (file.size > 50 * 1024 * 1024) { showToast('El video pesa más de 50 MB. Usa uno más corto o más liviano.', 'error'); return; }
  setLoading(true, 'Subiendo video...');
  try {
    // Se sube por partes de 6 MB (el servidor no acepta envíos muy grandes de una vez)
    const PARTE = 6 * 1024 * 1024;
    const leer = (blob) => new Promise((resolve, reject) => {
      const fr = new FileReader();
      fr.onload = () => resolve(fr.result);
      fr.onerror = reject;
      fr.readAsDataURL(blob);
    });
    let id = '', up = { ok: true };
    for (let offset = 0; offset < file.size && up.ok; offset += PARTE) {
      if (file.size > PARTE) setLoading(true, `Subiendo video... ${Math.round((offset / file.size) * 100)}%`);
      const base64 = await leer(file.slice(offset, offset + PARTE));
      up = await apiPost({ action: 'admin_upload_video_part', slug: activeAdminSlug, id, offset, total: file.size, base64 });
      if (up.ok) id = up.id;
    }
    if (up.ok) up = await apiPost({ action: 'admin_upload_video_part', slug: activeAdminSlug, id, fin: true });
    if (up.ok && up.url) {
      configDsVideo = up.url;
      $('cfgDsCover').value = 'video';
      renderDsVideo();
      schedulePreview();
      showToast('Video subido. Pulsa “Guardar cambios”.', 'success');
    } else showToast(up.error || 'Error al subir el video.', 'error');
  } catch (err) {
    showToast('Error al subir el video.', 'error');
  }
  setLoading(false);
}

function removeFigura() {
  delete configFiguras[configTpl.id];
  renderFigura();
  showToast('Figura quitada. Pulsa “Guardar cambios” para confirmar.');
}

async function uploadFigura(e) {
  const file = e.target.files && e.target.files[0];
  e.target.value = '';
  if (!file) return;
  setLoading(true, 'Subiendo figura...');
  try {
    const base64 = await compressImageToBase64(file, 1100, 0.9, { alpha: true });
    const up = await apiPost({ action: 'admin_upload_image', slug: activeAdminSlug, base64, prefix: 'figura' });
    if (up.ok && up.url) {
      if (TPL_CON_FIGURA.includes(configTpl.id)) configFiguras[configTpl.id] = up.url;
      renderFigura();
      showToast('Figura subida. Pulsa “Guardar cambios”.', 'success');
    } else showToast(up.error || 'Error al subir la imagen.', 'error');
  } catch (err) {
    showToast('Error al procesar la imagen.', 'error');
  }
  setLoading(false);
}

async function uploadCovers(e) {
  const files = [...(e.target.files || [])].slice(0, MAX_PORTADAS - configPortadas.length);
  e.target.value = '';
  if (!files.length) return;
  let okCount = 0;
  for (let k = 0; k < files.length; k++) {
    setLoading(true, files.length > 1 ? `Subiendo portada ${k + 1} de ${files.length}...` : 'Subiendo portada...');
    try {
      const base64 = await compressImageToBase64(files[k], 1600, 0.82);
      const up = await apiPost({ action: 'admin_upload_image', slug: activeAdminSlug, base64, prefix: 'banner' });
      if (up.ok && up.url) { configPortadas.push(up.url); okCount++; }
      else showToast(up.error || 'Error al subir la imagen.', 'error');
    } catch (err) {
      showToast('Error al procesar la imagen.', 'error');
    }
  }
  setLoading(false);
  renderCovers();
  if (okCount) showToast(`${okCount === 1 ? 'Portada subida' : `${okCount} portadas subidas`}. Pulsa “Guardar cambios”.`, 'success');
}

async function uploadBrandAsset(e, kind) {
  const file = e.target.files && e.target.files[0];
  e.target.value = '';
  if (!file) return;
  const label = { logo: 'logo', banner: 'portada', fondo: 'fondo de pantalla', qr: 'código QR' }[kind] || 'imagen';

  setLoading(true, `Subiendo ${label}...`);
  try {
    const base64 = await compressImageToBase64(file, kind === 'logo' ? 450 : kind === 'qr' ? 700 : 1600, kind === 'fondo' ? 0.78 : kind === 'qr' ? 0.92 : 0.82);
    const up = await apiPost({ action: 'admin_upload_image', slug: activeAdminSlug, base64, prefix: kind });
    if (up.ok && up.url) {
      // Las portadas se piden más grandes que la miniatura por defecto (=w900)
      const url = kind === 'logo' || kind === 'qr' ? up.url : up.url.replace(/=w\d+$/, '=w1600');
      if (kind === 'logo') adminStoreData.config.logoUrl = url;
      else if (kind === 'banner') adminStoreData.config.bannerUrl = url;
      else if (kind === 'qr') { configPayQr = url; renderPayQr(); }
      else {
        configBackdrop = { tipo: 'imagen', url };
        renderBackdropOptions();
      }
      renderConfigAssetPreviews();
      showToast(`${label.charAt(0).toUpperCase() + label.slice(1)} subido. Pulsa “Guardar cambios”.`, 'success');
    } else {
      showToast(up.error || 'Error al subir la imagen.', 'error');
    }
  } catch (err) {
    showToast('Error al procesar la imagen.', 'error');
  } finally {
    setLoading(false);
  }
}

let configPayQr = '';

function renderPayQr() {
  $('cfgPayQrBox').innerHTML = configPayQr
    ? `<img src="${esc(imgUrl(configPayQr, 200))}" alt="QR de pago" class="h-full w-full object-contain p-1" onerror="fallbackImg(this)">`
    : '<span class="text-[10px] text-slate-400">Sin QR</span>';
}

function clearPayQr() {
  configPayQr = '';
  renderPayQr();
  showToast('QR quitado. Pulsa “Guardar cambios” para confirmar.');
}

function syncPayShipFields() {
  show('cfgPayFields', $('cfgPayOn').checked);
  show('cfgShipBlock', $('cfgShipOn').checked);
}

function syncShipFields() {
  show('cfgShipFields', $('cfgShipDelivery').checked);
}

function renderHoursRows(dias) {
  $('cfgHoursRows').innerHTML = dias.map((d, i) => `
    <div class="grid grid-cols-[6.5rem_1fr] items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 sm:grid-cols-[8rem_auto_1fr]" data-day="${i}">
      <span class="text-sm font-semibold text-slate-800">${DIAS[i]}</span>
      <label class="flex items-center gap-2 text-xs font-medium text-slate-600"><input type="checkbox" data-k="abierto" ${d.cerrado ? '' : 'checked'} onchange="syncHoursFields()" class="h-4 w-4 rounded border-slate-300 accent-[rgb(var(--primary))]"> Abierto</label>
      <div class="col-span-2 flex items-center gap-2 sm:col-span-1" data-times>
        <input type="time" data-k="abre" value="${d.abre}" class="input h-10 py-1" aria-label="${DIAS[i]}: abre">
        <span class="text-xs text-slate-400">a</span>
        <input type="time" data-k="cierra" value="${d.cierra}" class="input h-10 py-1" aria-label="${DIAS[i]}: cierra">
      </div>
    </div>`).join('');
}

function readHoursRows() {
  return [...$('cfgHoursRows').querySelectorAll('[data-day]')].map((row) => ({
    cerrado: !row.querySelector('[data-k="abierto"]').checked,
    abre: row.querySelector('[data-k="abre"]').value || '09:00',
    cierra: row.querySelector('[data-k="cierra"]').value || '18:00'
  }));
}

function syncHoursFields() {
  const on = $('cfgHoursOn').checked;
  show('cfgHoursRows', on);
  show('cfgHoursCopy', on);
  $('cfgHoursRows').querySelectorAll('[data-day]').forEach((row) => {
    const open = row.querySelector('[data-k="abierto"]').checked;
    row.querySelector('[data-times]').classList.toggle('opacity-40', !open);
    row.querySelectorAll('input[type="time"]').forEach((t) => { t.disabled = !open; });
  });
}

function copyMondayHours() {
  const dias = readHoursRows();
  renderHoursRows(dias.map(() => ({ ...dias[0] })));
  syncHoursFields();
  showToast('Horario del lunes copiado a todos los días.');
}

function clearBrandAsset(kind) {
  if (!adminStoreData || !adminStoreData.config) return;
  if (kind === 'logo') adminStoreData.config.logoUrl = '';
  else adminStoreData.config.bannerUrl = '';
  renderConfigAssetPreviews();
  showToast('Imagen quitada. Pulsa “Guardar cambios” para confirmar.');
}

async function handleSaveStoreConfig(e) {
  e.preventDefault();
  if ($('cfgPayOn').checked && !phone9($('cfgPayYape').value) && !phone9($('cfgPayPlin').value) && !$('cfgPayCash').checked && !$('cfgPayBank').value.trim()) {
    goPanelPart('data', 'pagos');
    showToast('Activaste las formas de pago: escribe tu Yape o Plin, o marca efectivo.', 'error');
    $('cfgPayYape').focus();
    return;
  }
  if ($('cfgShipOn').checked && !$('cfgShipPickup').checked && !$('cfgShipDelivery').checked) {
    goPanelPart('data', 'pagos');
    showToast('Activaste la entrega: marca recojo en tienda, delivery o ambos.', 'error');
    return;
  }
  const payload = buildConfigPayload();
  $('cfgWhatsappInput').value = payload.whatsapp;
  await saveConfigPayload(payload);
}

/** Lee el formulario de Diseño y Datos tal como está (sin guardar). */
function buildConfigPayload() {
  const cfg = adminStoreData.config;
  const whatsapp = normalizeWhatsapp($('cfgWhatsappInput').value);
  return {
    action: 'admin_save_config',
    slug: activeAdminSlug,
    nombre: $('cfgNameInput').value.trim(),
    slogan: $('cfgSloganInput').value.trim(),
    whatsapp,
    colorPrimario: $('cfgColorPrimary').value,
    colorAcento: $('cfgColorAccent').value,
    colorFondo: $('cfgColorBg').value,
    logoUrl: cfg.logoUrl || '',
    bannerUrl: configPortadas[0] || '',
    // El fondo se guarda junto a las redes (columna Redes_JSON) para no cambiar la hoja
    redes: {
      ig: socialUrl($('cfgSocialIg').value, 'ig'),
      fb: socialUrl($('cfgSocialFb').value, 'fb'),
      tt: socialUrl($('cfgSocialTt').value, 'tt'),
      pago: {
        activo: $('cfgPayOn').checked,
        yape: phone9($('cfgPayYape').value),
        plin: phone9($('cfgPayPlin').value),
        titular: $('cfgPayHolder').value.trim().slice(0, 60),
        qr: configPayQr,
        efectivo: $('cfgPayCash').checked,
        banco: $('cfgPayBank').value.trim().slice(0, 120)
      },
      entrega: {
        activo: $('cfgShipOn').checked,
        recojo: $('cfgShipPickup').checked,
        delivery: $('cfgShipDelivery').checked,
        costo: toNum($('cfgShipCost').value),
        gratisDesde: toNum($('cfgShipFree').value),
        zonas: $('cfgShipZones').value.trim().slice(0, 140)
      },
      horario: { activo: $('cfgHoursOn').checked, dias: readHoursRows() },
      fondo: configBackdrop,
      creditos: $('cfgCredits').value.trim().slice(0, 600),
      portadas: configPortadas.slice(1, MAX_PORTADAS),
      figuras: { ...configFiguras },
      tplColores: JSON.parse(JSON.stringify(configTplColores)),
      figura: configFiguras[configTpl.id] || '',
      granosFigura: $('cfgFigBeans').checked,
      portada: {
        titulo: $('cfgCoverTitle').value.trim().slice(0, 60),
        texto: $('cfgCoverText').value.trim().slice(0, 140),
        boton: $('cfgCoverBtn').value.trim().slice(0, 24),
        desfile: $('cfgDsCover').value,
        video: configDsVideo,
        videoPos: { ...configDsPos }
      },
      plantilla: configTpl.id,
      variante: configTpl.variante,
      logo: { tamano: configLogo.tamano, forma: configLogo.forma },
      ubicacion: {
        region: $('cfgRegion').value,
        provincia: $('cfgProvincia').value,
        distrito: $('cfgDistrito').value,
        direccion: $('cfgDireccion').value.trim().slice(0, 140)
      }
    }
  };
}

async function saveConfigPayload(payload) {
  setLoading(true, 'Guardando...');
  try {
    const res = await apiPost(payload);
    if (res.ok) {
      invalidateStore(activeAdminSlug);
      // Se actualiza la configuración localmente (sin volver a descargar la tienda)
      Object.assign(adminStoreData.config, {
        nombre: payload.nombre || adminStoreData.config.nombre,
        slogan: payload.slogan,
        whatsapp: payload.whatsapp,
        colorPrimario: payload.colorPrimario,
        colorAcento: payload.colorAcento,
        colorFondo: payload.colorFondo,
        logoUrl: payload.logoUrl,
        bannerUrl: payload.bannerUrl,
        redes: payload.redes
      });
      applyStoreTheme(adminStoreData.config);
      $('adminStoreHeading').textContent = adminStoreData.config.nombre;
      $('cfgSocialIg').value = payload.redes.ig;
      $('cfgSocialFb').value = payload.redes.fb;
      $('cfgSocialTt').value = payload.redes.tt;
      renderAdminStats();
      renderTplOptions();
      showToast('Cambios guardados.', 'success');
    } else {
      showToast(res.error || 'No se pudo guardar.', 'error');
    }
  } catch (err) {
    showToast('Error de conexión.', 'error');
  } finally {
    setLoading(false);
  }
}

let ubigeoData = null;
async function loadUbigeo() {
  if (ubigeoData) return ubigeoData;
  const res = await fetch('/assets/data/ubigeo-peru.json');
  ubigeoData = await res.json();
  return ubigeoData;
}

const byName = (a, b) => a.localeCompare(b, 'es', { sensitivity: 'base' });

function setOptions(select, values, placeholder, selected) {
  select.innerHTML = `<option value="">${placeholder}</option>` +
    values.slice().sort(byName).map((v) => `<option value="${esc(v)}" ${v === selected ? 'selected' : ''}>${esc(v)}</option>`).join('');
  select.disabled = !values.length;
}

async function fillLocationSelects(u = {}) {
  const region = $('cfgRegion');
  try {
    const data = await loadUbigeo();
    setOptions(region, Object.keys(data), 'Elige región', u.region);
    const provs = u.region && data[u.region] ? Object.keys(data[u.region]) : [];
    setOptions($('cfgProvincia'), provs, provs.length ? 'Elige provincia' : 'Elige región', u.provincia);
    const dists = u.region && u.provincia && data[u.region] && data[u.region][u.provincia] ? data[u.region][u.provincia] : [];
    setOptions($('cfgDistrito'), dists, dists.length ? 'Elige distrito' : 'Elige provincia', u.distrito);
  } catch (e) {
    region.innerHTML = '<option value="">No se pudo cargar la lista</option>';
  }
}

function onLocationChange(level) {
  if (!ubigeoData) return;
  const region = $('cfgRegion').value;
  if (level === 'region') {
    const provs = region ? Object.keys(ubigeoData[region] || {}) : [];
    setOptions($('cfgProvincia'), provs, provs.length ? 'Elige provincia' : 'Elige región', '');
    setOptions($('cfgDistrito'), [], 'Elige provincia', '');
    // Provincias con un solo nombre (p. ej. Callao) se eligen solas
    if (provs.length === 1) { $('cfgProvincia').value = provs[0]; onLocationChange('provincia'); }
  } else {
    const prov = $('cfgProvincia').value;
    const dists = region && prov ? (ubigeoData[region] || {})[prov] || [] : [];
    setOptions($('cfgDistrito'), dists, dists.length ? 'Elige distrito' : 'Elige provincia', '');
  }
}

async function refreshAdminStoreData() {
  const res = await apiPost({ action: 'admin_get_data', slug: activeAdminSlug });
  if (res.ok) {
    adminStoreData = res;
    switchStoreAdminTab(currentStoreAdminTab);
  }
}

/* ==================== SUPER ADMINISTRADOR ==================== */
/* ---------- Pestañas del super administrador: Tablero | Tiendas y usuarios ---------- */
let saTab = (() => { try { return localStorage.getItem('plat_sa_tab') || 'dash'; } catch (e) { return 'dash'; } })();
let saOnlineTimer = null;

function switchSaTab(tab) {
  saTab = tab === 'users' ? 'users' : 'dash';
  try { localStorage.setItem('plat_sa_tab', saTab); } catch (e) {}
  [['dash', 'saTabBtnDash', 'saPaneDash'], ['users', 'saTabBtnUsers', 'saPaneUsers']].forEach(([key, btn, pane]) => {
    const on = key === saTab;
    $(btn).className = `${on ? 'tab-on' : 'tab'} flex-1 justify-center sm:flex-none`;
    $(btn).setAttribute('aria-selected', String(on));
    show(pane, on);
  });
  if (saTab === 'dash') { loadSaOnline(); startSaOnline(); }
  refreshIcons();
}

/** Mientras el Tablero está a la vista, "Conectados ahora" se actualiza cada 20 segundos. */
function startSaOnline() {
  if (saOnlineTimer) return;
  saOnlineTimer = setInterval(() => {
    if ($('superAdminMode').classList.contains('is-hidden')) { clearInterval(saOnlineTimer); saOnlineTimer = null; return; }
    if (saTab === 'dash' && document.visibilityState === 'visible') loadSaOnline();
  }, 20000);
}

async function loadSaOnline() {
  try {
    const res = await apiPost({ action: 'sa_online' });
    if (res.ok) renderSaOnline(res.enLinea);
  } catch (e) {}
}

function renderSaOnline(o) {
  const box = $('saOnline');
  if (!box || !o) return;
  const plural = (n, a, b) => `${nf(n)} ${n === 1 ? a : b}`;
  const chip = (txt, sub) => `<li class="flex items-center justify-between gap-3 rounded-xl bg-slate-50 px-3 py-2 text-sm"><span class="min-w-0 truncate font-semibold text-slate-800">${txt}</span><span class="shrink-0 text-xs text-slate-500">${sub}</span></li>`;
  const tiendas = (o.porTienda || []).map((t) => chip(`<a href="/${esc(t.slug)}" target="_blank" rel="noopener" class="hover:underline">${esc(t.nombre)}</a>`, plural(t.n, 'persona', 'personas'))).join('');
  const paneles = (o.enPanel || []).map((u) => chip(esc(u.usuario), u.rol === 'SUPER_ADMIN' ? 'Super admin' : `Panel de /${esc(u.slug)}`)).join('');
  box.innerHTML = `
    <div class="card p-4 sm:p-5">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div class="flex items-center gap-3">
          <span class="relative flex h-3 w-3" aria-hidden="true"><span class="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60"></span><span class="relative inline-flex h-3 w-3 rounded-full bg-emerald-500"></span></span>
          <div>
            <h3 class="font-bold text-slate-900">Conectados ahora</h3>
            <p class="text-xs text-slate-500">Personas con una página abierta en los últimos 2 minutos. Se actualiza solo.</p>
          </div>
        </div>
        <p class="font-display text-4xl font-extrabold text-slate-900">${nf(o.total)}</p>
      </div>
      <dl class="mt-4 grid grid-cols-3 gap-2 text-center">
        <div class="rounded-xl border border-slate-200 px-2 py-2"><dt class="text-[11px] font-semibold text-slate-500">Viendo catálogos</dt><dd class="font-display text-xl font-extrabold text-slate-900">${nf(o.visitantes - o.portada)}</dd></div>
        <div class="rounded-xl border border-slate-200 px-2 py-2"><dt class="text-[11px] font-semibold text-slate-500">Página principal</dt><dd class="font-display text-xl font-extrabold text-slate-900">${nf(o.portada)}</dd></div>
        <div class="rounded-xl border border-slate-200 px-2 py-2"><dt class="text-[11px] font-semibold text-slate-500">En su panel</dt><dd class="font-display text-xl font-extrabold text-slate-900">${nf((o.enPanel || []).length)}</dd></div>
      </dl>
      ${tiendas || paneles ? `<div class="mt-4 grid gap-4 sm:grid-cols-2">
        <div><p class="mb-1.5 text-xs font-semibold text-slate-500">Catálogos con gente ahora</p>${tiendas ? `<ul class="space-y-1.5">${tiendas}</ul>` : '<p class="text-sm text-slate-400">Nadie en este momento.</p>'}</div>
        <div><p class="mb-1.5 text-xs font-semibold text-slate-500">Usuarios con el panel abierto</p>${paneles ? `<ul class="space-y-1.5">${paneles}</ul>` : '<p class="text-sm text-slate-400">Nadie en este momento.</p>'}</div>
      </div>` : ''}
      <p class="mt-3 text-[11px] text-slate-400">Actualizado ${new Date().toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</p>
    </div>`;
}

async function loadSuperAdminStores() {
  $('saSlugExample').textContent = storeUrl('nombre').replace(/^https?:\/\//, '');
  switchSaTab(saTab);
  loadSuperAdminDash();
  setLoading(true, 'Cargando tiendas...');
  try {
    const res = await apiPost({ action: 'sa_list_stores' });
    if (!res.ok) {
      showToast(res.error || 'No se pudo cargar la lista.', 'error');
      return;
    }
    renderSuperAdminTable(res.cuentas || []);
    renderSuperAdminDash();
    loadSaUsage();
  } catch (err) {
    showToast('Error de conexión.', 'error');
  } finally {
    setLoading(false);
  }
}

let saAccounts = [];
let saUso = {};

async function loadSaUsage() {
  try {
    const res = await apiPost({ action: 'sa_usage' });
    if (res.ok) { saUso = res.uso || {}; renderSuperAdminTable(); }
  } catch (e) {}
}

/** Línea de espacio y productos de una tienda, con su barra. */
function saUsageLine(slug) {
  const u = saUso[slug];
  if (!u) return '';
  const MB = 1024 * 1024;
  const pctE = Math.min(100, Math.round((u.bytes / (u.limiteMb * MB)) * 100));
  const pctP = Math.min(100, Math.round((u.productos / u.limiteProductos) * 100));
  const tone = (p) => (p >= 100 ? 'bg-rose-500' : p >= 85 ? 'bg-amber-500' : 'bg-[#3B5BDB]');
  const mini = (p) => `<span class="inline-block h-1.5 w-12 overflow-hidden rounded-full bg-slate-200 align-middle"><span class="block h-full rounded-full ${tone(p)}" style="width:${p}%"></span></span>`;
  return `<p class="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500">
    <span>${mini(pctE)} Fotos <b class="text-slate-700">${fmtBytes(u.bytes)}</b> de ${nf(u.limiteMb)} MB</span>
    <span>${mini(pctP)} Productos <b class="text-slate-700">${nf(u.productos)}</b> de ${nf(u.limiteProductos)}</span>
  </p>`;
}

async function togglePremium(slug, premium) {
  setLoading(true, 'Guardando...');
  try {
    const res = await apiPost({ action: 'sa_set_premium', slug, premium });
    if (!res.ok) { showToast(res.error || 'No se pudo guardar.', 'error'); return; }
    const acc = saAccounts.find((a) => a.slug === slug);
    if (acc) acc.premium = premium;
    renderSuperAdminTable();
    showToast(res.message, 'success');
  } catch (e) {
    showToast('Error de conexión.', 'error');
  } finally {
    setLoading(false);
  }
}

async function toggleVitrina(slug, visible) {
  setLoading(true, 'Guardando...');
  try {
    const res = await apiPost({ action: 'sa_set_vitrina', slug, visible });
    if (!res.ok) { showToast(res.error || 'No se pudo guardar.', 'error'); return; }
    const acc = saAccounts.find((a) => a.slug === slug);
    if (acc) acc.enVitrina = visible;
    renderSuperAdminTable();
    showToast(res.message, 'success');
  } catch (e) {
    showToast('Error de conexión.', 'error');
  } finally {
    setLoading(false);
  }
}

function openLimitsModal(slug, nombre) {
  const u = saUso[slug] || { limiteMb: 100, limiteProductos: 100 };
  let m = $('limitsEditModal');
  if (!m) {
    m = document.createElement('div');
    m.id = 'limitsEditModal';
    m.className = 'modal-backdrop items-center justify-center p-4';
    m.onclick = (e) => { if (e.target === m) closeLimitsModal(); };
    document.body.appendChild(m);
  }
  m.innerHTML = `
    <form onsubmit="saveLimits(event, ${jsArg(slug)})" class="relative w-full max-w-sm animate-fade rounded-3xl bg-white p-6 shadow-lift" role="dialog" aria-modal="true" aria-labelledby="limitsTitle">
      <h2 id="limitsTitle" class="text-lg font-bold text-slate-900">Límites de ${esc(nombre)}</h2>
      <p class="mt-1 text-xs text-slate-500">Usa hoy ${fmtBytes(u.bytes || 0)} en fotos y ${nf(u.productos || 0)} productos. Al llegar al límite no podrá subir más y verá un botón para escribirte por WhatsApp.</p>
      <div class="mt-4 grid grid-cols-2 gap-3">
        <label class="block"><span class="label">Espacio (MB)</span><input id="limMb" type="number" min="1" max="100000" step="1" required value="${u.limiteMb}" class="input"></label>
        <label class="block"><span class="label">Productos</span><input id="limProd" type="number" min="1" max="100000" step="1" required value="${u.limiteProductos}" class="input"></label>
      </div>
      <div class="mt-3 flex flex-wrap gap-1.5 text-xs">
        ${[[50, 50], [100, 100], [250, 200], [500, 500]].map(([mb, p]) => `<button type="button" onclick="$('limMb').value=${mb};$('limProd').value=${p}" class="chip-off py-1 text-xs">${mb} MB · ${p}</button>`).join('')}
      </div>
      <div class="mt-5 flex gap-2">
        <button type="button" onclick="closeLimitsModal()" class="btn-soft flex-1 py-2.5 text-sm">Cancelar</button>
        <button type="submit" class="btn-dark flex-1 py-2.5 text-sm">Guardar</button>
      </div>
    </form>`;
  show(m, true);
  lockScroll(true);
  setTimeout(() => $('limMb').focus(), 50);
}
function closeLimitsModal() { show('limitsEditModal', false); lockScroll(false); }

async function saveLimits(e, slug) {
  e.preventDefault();
  setLoading(true, 'Guardando límites...');
  try {
    const res = await apiPost({ action: 'sa_set_limits', slug, limiteMb: $('limMb').value, limiteProductos: $('limProd').value });
    if (!res.ok) { showToast(res.error || 'No se pudo guardar.', 'error'); return; }
    saUso[slug] = res.uso;
    closeLimitsModal();
    renderSuperAdminTable();
    showToast('Límites guardados.', 'success');
  } catch (err) {
    showToast('Error de conexión.', 'error');
  } finally {
    setLoading(false);
  }
}

/* ---------- Cambiar la URL (slug) de una tienda ---------- */
function slugify(s) {
  return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9-]/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
}

function openSlugModal(slug, nombre) {
  let m = $('slugEditModal');
  if (!m) {
    m = document.createElement('div');
    m.id = 'slugEditModal';
    m.className = 'modal-backdrop items-center justify-center p-4';
    m.onclick = (e) => { if (e.target === m) closeSlugModal(); };
    document.body.appendChild(m);
  }
  const base = storeUrl('').replace(/^https?:\/\//, '');
  m.innerHTML = `
    <form onsubmit="saveSlug(event, ${jsArg(slug)})" class="relative w-full max-w-sm animate-fade rounded-3xl bg-white p-6 shadow-lift" role="dialog" aria-modal="true" aria-labelledby="slugTitle">
      <h2 id="slugTitle" class="text-lg font-bold text-slate-900">Cambiar URL de ${esc(nombre)}</h2>
      <p class="mt-1 text-xs text-slate-500">Hoy: <span class="font-mono text-slate-700">${esc(base + slug)}</span></p>
      <label class="mt-4 block"><span class="label">Nueva URL</span>
        <div class="flex items-center rounded-xl border border-slate-200 bg-slate-50 pl-3 focus-within:border-slate-400">
          <span class="shrink-0 font-mono text-xs text-slate-500">${esc(base)}</span>
          <input id="slugNew" required minlength="3" maxlength="40" value="${esc(slug)}" autocomplete="off" spellcheck="false" class="min-w-0 flex-1 bg-transparent py-2.5 pr-3 font-mono text-sm text-slate-900 outline-none" oninput="$('slugPreview').textContent = slugify(this.value) || '…'">
        </div>
      </label>
      <p class="mt-2 text-xs text-slate-500">Quedará así: <span id="slugPreview" class="font-mono font-semibold text-slate-800">${esc(slug)}</span></p>
      <p class="mt-3 rounded-xl bg-amber-50 p-3 text-xs text-amber-900">El enlace anterior seguirá funcionando: lleva a la nueva dirección. Las fotos y productos se mantienen.</p>
      <div class="mt-5 flex gap-2">
        <button type="button" onclick="closeSlugModal()" class="btn-soft flex-1 py-2.5 text-sm">Cancelar</button>
        <button type="submit" class="btn-dark flex-1 py-2.5 text-sm">Cambiar</button>
      </div>
    </form>`;
  show(m, true);
  lockScroll(true);
  setTimeout(() => { const i = $('slugNew'); i.focus(); i.select(); }, 50);
}
function closeSlugModal() { show('slugEditModal', false); lockScroll(false); }

async function saveSlug(e, slug) {
  e.preventDefault();
  const nuevoSlug = slugify($('slugNew').value);
  if (nuevoSlug.length < 3) { showToast('La URL debe tener al menos 3 letras o números.', 'error'); return; }
  if (nuevoSlug === slug) { closeSlugModal(); return; }
  setLoading(true, 'Cambiando URL...');
  try {
    const res = await apiPost({ action: 'sa_change_slug', slug, nuevoSlug });
    if (!res.ok) { showToast(res.error || 'No se pudo cambiar.', 'error'); return; }
    clearCachedStore(slug);
    closeSlugModal();
    showToast(res.message, 'success');
    loadSuperAdminStores();
  } catch (err) {
    showToast('Error de conexión.', 'error');
  } finally {
    setLoading(false);
  }
}

/* ---------- Tablero del super administrador: visitas por catálogo y estado del servidor ---------- */
let saDashData = null;
const nf = (n) => Number(n || 0).toLocaleString('es-PE');
function fmtBytes(b) {
  const n = Number(b || 0);
  if (n >= 1e9) return `${(n / 1e9).toLocaleString('es-PE', { maximumFractionDigits: 1 })} GB`;
  if (n >= 1e6) return `${(n / 1e6).toLocaleString('es-PE', { maximumFractionDigits: 0 })} MB`;
  return `${Math.round(n / 1e3).toLocaleString('es-PE')} KB`;
}
const fmtDiaCorto = (iso) => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString('es-PE', { day: 'numeric', month: 'short' }); };

async function loadSuperAdminDash() {
  const box = $('saDash');
  if (!box) return;
  if (!saDashData) box.innerHTML = '<div class="card h-40 animate-pulse bg-slate-100"></div>';
  try {
    const res = await apiPost({ action: 'sa_stats' });
    if (!res.ok) { box.innerHTML = `<p class="text-sm text-rose-600">${esc(res.error || 'No se pudo cargar el tablero.')}</p>`; return; }
    saDashData = res;
    renderSuperAdminDash();
    if (res.enLinea) renderSaOnline(res.enLinea);
  } catch (e) {
    box.innerHTML = '<p class="text-sm text-rose-600">Error de conexión al cargar el tablero.</p>';
  }
}

/** Gráfico de barras: personas que visitaron los catálogos cada día (últimos 30 días). */
function visitasChart(dias) {
  const W = 720, H = 200, L = 34, B = 26, T = 10, R = 6;
  const max = Math.max(...dias.map((d) => d.visitantes), 0);
  const steps = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 5000, 10000];
  const step = steps.find((s) => s * 4 >= max) || Math.ceil(max / 4);
  const top = Math.max(step * 4, 4);
  const y = (v) => T + (H - T - B) * (1 - v / top);
  const band = (W - L - R) / dias.length;
  const bw = Math.min(24, band - 2);
  const grid = [0, 1, 2, 3, 4].map((k) => {
    const v = (top / 4) * k;
    return `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="#E5E7EB" stroke-width="1"/>
      <text x="${L - 6}" y="${y(v) + 4}" text-anchor="end" font-size="11" fill="#6B7280">${nf(v)}</text>`;
  }).join('');
  const bars = dias.map((d, i) => {
    const x = L + i * band + (band - bw) / 2;
    const h = (H - T - B) * (d.visitantes / top);
    const r = Math.min(4, h);
    const path = h > 0 ? `M${x},${y(0)} V${y(0) - h + r} Q${x},${y(0) - h} ${x + r},${y(0) - h} H${x + bw - r} Q${x + bw},${y(0) - h} ${x + bw},${y(0) - h + r} V${y(0)} Z` : '';
    const label = `${fmtDiaCorto(d.dia)}: ${nf(d.visitantes)} persona${d.visitantes === 1 ? '' : 's'} · ${nf(d.vistas)} vista${d.vistas === 1 ? '' : 's'}`;
    return `<g class="sa-bar" data-tip="${esc(label)}" tabindex="0" aria-label="${esc(label)}">
      <rect x="${L + i * band}" y="${T}" width="${band}" height="${H - T - B}" fill="transparent"/>
      ${path ? `<path d="${path}" fill="#3B5BDB"/>` : ''}
    </g>`;
  }).join('');
  const ticks = dias.map((d, i) => ((i % 7 === 0 && i < dias.length - 4) || i === dias.length - 1)
    ? `<text x="${L + i * band + band / 2}" y="${H - 6}" text-anchor="middle" font-size="11" fill="#6B7280">${i === dias.length - 1 ? 'Hoy' : esc(fmtDiaCorto(d.dia))}</text>` : '').join('');
  return `<div class="relative">
    <svg viewBox="0 0 ${W} ${H}" class="h-auto w-full" role="img" aria-label="Visitantes por día en los últimos 30 días">${grid}<line x1="${L}" x2="${W - R}" y1="${y(0)}" y2="${y(0)}" stroke="#D1D5DB"/>${bars}${ticks}</svg>
    <div id="saChartTip" class="pointer-events-none absolute z-10 hidden whitespace-nowrap rounded-lg bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-white shadow-lg"></div>
  </div>`;
}

function bindChartTips() {
  const tip = $('saChartTip');
  if (!tip) return;
  const wrap = tip.parentElement;
  const showTip = (g) => {
    tip.textContent = g.dataset.tip;
    tip.classList.remove('hidden');
    const r = g.getBoundingClientRect(), w = wrap.getBoundingClientRect();
    const x = Math.min(Math.max(r.left - w.left + r.width / 2 - tip.offsetWidth / 2, 0), w.width - tip.offsetWidth);
    tip.style.left = `${x}px`;
    tip.style.top = `${Math.max(r.top - w.top - tip.offsetHeight + 8, 0)}px`;
    wrap.querySelectorAll('.sa-bar path').forEach((p) => p.setAttribute('opacity', p.parentNode === g ? '1' : '.55'));
  };
  const hideTip = () => { tip.classList.add('hidden'); wrap.querySelectorAll('.sa-bar path').forEach((p) => p.setAttribute('opacity', '1')); };
  wrap.querySelectorAll('.sa-bar').forEach((g) => {
    g.addEventListener('mouseenter', () => showTip(g));
    g.addEventListener('focus', () => showTip(g));
    g.addEventListener('click', () => showTip(g));
  });
  wrap.addEventListener('mouseleave', hideTip);
  wrap.querySelectorAll('.sa-bar').forEach((g) => g.addEventListener('blur', hideTip));
}

/** Barra de uso. `mine` (opcional) es la parte que usa Cataloko: se pinta en verde; el resto en gris. */
function meter(label, used, total, detail, mine = null) {
  const pct = total ? Math.min(100, Math.round((used / total) * 100)) : 0;
  const warn = pct >= 85;
  const minePct = mine === null || !total ? 0 : Math.min(pct, Math.max(mine > 0 ? 0.6 : 0, (mine / total) * 100));
  return `<div>
    <div class="flex items-baseline justify-between gap-2 text-sm"><span class="font-semibold text-slate-900">${label}</span><span class="font-semibold ${warn ? 'text-amber-700' : 'text-slate-700'}">${warn ? '⚠ ' : ''}${pct}% usado</span></div>
    <div class="mt-1.5 flex h-2.5 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100" aria-label="${label}: ${pct}% usado">
      ${mine === null
        ? `<div class="h-full rounded-full ${warn ? 'bg-amber-500' : 'bg-[#3B5BDB]'}" style="width:${pct}%"></div>`
        : `<div class="h-full bg-emerald-600" style="width:${minePct}%"></div><div class="h-full ${warn ? 'bg-amber-400' : 'bg-slate-400'}" style="width:${Math.max(0, pct - minePct)}%"></div>`}
    </div>
    <p class="mt-1 text-xs text-slate-500">${detail}</p>
  </div>`;
}

function renderSuperAdminDash() {
  const box = $('saDash');
  if (!box || !saDashData) return;
  const { visitas: v, servidor: s } = saDashData;
  const d = v.dias;
  const sum = (arr, k) => arr.reduce((n, x) => n + (x[k] || 0), 0);
  const hoy = d[d.length - 1] || { visitantes: 0, vistas: 0 };
  const ayer = d[d.length - 2] || { visitantes: 0 };
  const k7 = sum(d.slice(-7), 'visitantes'), k30 = sum(d, 'visitantes');
  const tile = (label, value, sub) => `<div class="card px-4 py-3"><p class="text-[11px] font-semibold text-slate-500">${label}</p><p class="mt-0.5 font-display text-2xl font-extrabold text-slate-900">${value}</p>${sub ? `<p class="text-[11px] text-slate-500">${sub}</p>` : ''}</div>`;

  // Tabla: todos los catálogos (también los que aún no tienen visitas)
  const byslug = Object.fromEntries((v.porTienda || []).map((r) => [r.slug, r]));
  const stores = saAccounts.filter((a) => a.rol !== 'SUPER_ADMIN');
  const rows = stores.map((a) => ({ slug: a.slug, nombre: a.nombreTienda || a.slug, ...(byslug[a.slug] || { hoy: 0, ayer: 0, d7: 0, d30: 0, total: 0 }) }))
    .sort((a, b) => b.d30 - a.d30 || b.total - a.total || a.nombre.localeCompare(b.nombre, 'es'));
  const td = 'px-3 py-2 text-right tabular-nums';
  const table = `<div class="overflow-x-auto"><table class="w-full text-sm">
    <thead><tr class="border-b border-slate-200 text-xs text-slate-500"><th class="px-3 py-2 text-left font-semibold">Catálogo</th><th class="${td} font-semibold">Hoy</th><th class="${td} hidden font-semibold sm:table-cell">Ayer</th><th class="${td} font-semibold">7 días</th><th class="${td} font-semibold">30 días</th><th class="${td} hidden font-semibold sm:table-cell">Total</th></tr></thead>
    <tbody>${rows.map((r) => `<tr class="border-b border-slate-100 last:border-0">
      <td class="max-w-[9rem] truncate px-3 py-2 sm:max-w-[14rem]"><a href="/${esc(r.slug)}" target="_blank" rel="noopener" class="font-semibold text-slate-900 hover:underline">${esc(r.nombre)}</a></td>
      <td class="${td} font-semibold text-slate-900">${nf(r.hoy)}</td><td class="${td} hidden text-slate-600 sm:table-cell">${nf(r.ayer)}</td><td class="${td} text-slate-600">${nf(r.d7)}</td><td class="${td} text-slate-600">${nf(r.d30)}</td><td class="${td} hidden text-slate-600 sm:table-cell">${nf(r.total)}</td></tr>`).join('')}
      <tr class="bg-slate-50 text-slate-600"><td class="px-3 py-2 text-left">Página principal</td><td class="${td}">${nf(v.portada.hoy)}</td><td class="${td} hidden sm:table-cell">${nf(v.portada.ayer)}</td><td class="${td}">${nf(v.portada.d7)}</td><td class="${td}">${nf(v.portada.d30)}</td><td class="${td} hidden sm:table-cell">${nf(v.portada.total)}</td></tr>
    </tbody></table></div>`;

  const days = Math.floor(s.encendidoDesde / 86400), hrs = Math.floor((s.encendidoDesde % 86400) / 3600);
  const mem = s.memoria || { total: 0, disponible: 0 };
  const disk = s.disco;
  const f = s.fotos || {};
  const catDisco = (f.bytes || 0) + (s.baseDatos || 0) + (s.programa || 0);
  box.innerHTML = `
    <div class="grid grid-cols-2 gap-3 lg:grid-cols-4">
      ${tile('Visitantes hoy', nf(hoy.visitantes), `${nf(hoy.vistas)} vista${hoy.vistas === 1 ? '' : 's'} en total`)}
      ${tile('Ayer', nf(ayer.visitantes), '')}
      ${tile('Últimos 7 días', nf(k7), '')}
      ${tile('Últimos 30 días', nf(k30), '')}
    </div>
    <div class="grid gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
      <div class="card p-4 sm:p-5">
        <h3 class="font-bold text-slate-900">Visitantes por día</h3>
        <p class="text-xs text-slate-500">Personas que entraron a algún catálogo, últimos 30 días (hora de Perú). Pasa el mouse o toca una barra para ver el detalle.</p>
        <div class="mt-3">${visitasChart(d)}</div>
      </div>
      <div class="card space-y-4 p-4 sm:p-5">
        <div><h3 class="font-bold text-slate-900">Servidor Oracle</h3><p class="text-xs text-slate-500">Todo el servidor: incluye el sistema y las otras apps instaladas. <span class="inline-flex items-center gap-1"><span class="h-2 w-2 rounded-full bg-emerald-600"></span>Cataloko</span> · <span class="inline-flex items-center gap-1"><span class="h-2 w-2 rounded-full bg-slate-400"></span>sistema y otras apps</span></p></div>
        ${disk ? meter('Disco del servidor', disk.total - disk.libre, disk.total, `Quedan <b class="text-slate-800">${fmtBytes(disk.libre)}</b> libres de ${fmtBytes(disk.total)}. Cataloko ocupa <b class="text-slate-800">${fmtBytes(catDisco)}</b>; el resto (${fmtBytes(Math.max(0, disk.total - disk.libre - catDisco))}) es del sistema y las otras apps.`, catDisco) : ''}
        ${meter('Memoria RAM del servidor', mem.total - mem.disponible, mem.total, `Disponible: <b class="text-slate-800">${fmtBytes(mem.disponible)}</b> de ${fmtBytes(mem.total)}. El programa de Cataloko usa <b class="text-slate-800">${fmtBytes(s.appMemoria)}</b>; el resto es del sistema, la base de datos y las otras apps.`, s.appMemoria)}
        <div class="border-t border-slate-100 pt-3">
          <p class="text-xs font-semibold uppercase tracking-wide text-slate-500">Lo que ocupa Cataloko en disco</p>
          <dl class="mt-2 space-y-1.5 text-sm">
            <div class="flex justify-between gap-3"><dt class="min-w-0 text-slate-600">Fotos que usan las tiendas</dt><dd class="shrink-0 whitespace-nowrap font-semibold text-slate-900">${fmtBytes(f.enUso || 0)}</dd></div>
            ${f.sinUso ? `<div class="flex justify-between gap-3"><dt class="min-w-0 text-slate-600">Fotos subidas sin usar <span class="text-xs text-slate-400">(se mueven a la papelera en 1 día)</span></dt><dd class="shrink-0 whitespace-nowrap font-semibold text-slate-900">${fmtBytes(f.sinUso)}</dd></div>` : ''}
            ${f.eliminadas ? `<div class="flex justify-between gap-3"><dt class="min-w-0 text-slate-600">Papelera de fotos <span class="text-xs text-slate-400">(recuperables)</span></dt><dd class="shrink-0 whitespace-nowrap font-semibold text-slate-900">${fmtBytes(f.eliminadas)}</dd></div>` : ''}
            <div class="flex justify-between gap-3"><dt class="min-w-0 text-slate-600">Base de datos</dt><dd class="shrink-0 whitespace-nowrap font-semibold text-slate-900">${fmtBytes(s.baseDatos)}</dd></div>
            ${s.programa ? `<div class="flex justify-between gap-3"><dt class="min-w-0 text-slate-600">Programa instalado</dt><dd class="shrink-0 whitespace-nowrap font-semibold text-slate-900">${fmtBytes(s.programa)}</dd></div>` : ''}
            <div class="flex justify-between gap-3 border-t border-slate-100 pt-1.5"><dt class="font-semibold text-slate-900">Total Cataloko</dt><dd class="shrink-0 whitespace-nowrap font-bold text-emerald-700">${fmtBytes(catDisco)}</dd></div>
          </dl>
          <p class="mt-2 text-xs text-slate-500">"Fotos que usan las tiendas" es la suma del espacio que ve cada tienda en su panel.</p>
        </div>
        <dl class="grid grid-cols-2 gap-3 border-t border-slate-100 pt-3 text-sm">
          <div><dt class="text-xs text-slate-500">Encendido desde hace</dt><dd class="font-semibold text-slate-900">${days ? `${days} día${days === 1 ? '' : 's'} ` : ''}${hrs} h</dd></div>
          <div><dt class="text-xs text-slate-500">Carga del procesador</dt><dd class="font-semibold text-slate-900">${s.carga[0]} <span class="text-xs font-normal text-slate-500">(${s.nucleos} núcleos)</span></dd></div>
        </dl>
      </div>
    </div>
    <div class="card p-4 sm:p-5">
      <h3 class="font-bold text-slate-900">Visitas por catálogo</h3>
      <p class="mb-2 text-xs text-slate-500">Personas distintas por día. No se cuentan robots, las vistas previas de WhatsApp ni las visitas de la propia dueña desde su sesión.</p>
      ${table}
    </div>`;
  bindChartTips();
}

function toggleCreateStore(open) {
  const card = $('saCreateCard');
  const willOpen = typeof open === 'boolean' ? open : card.classList.contains('is-hidden');
  show(card, willOpen);
  $('saCreateToggle').setAttribute('aria-expanded', String(willOpen));
  if (willOpen) setTimeout(() => $('saSlugInput').focus(), 50);
}

function renderSuperAdminTable(accounts) {
  if (Array.isArray(accounts)) saAccounts = accounts;
  const stores = saAccounts.filter((a) => a.rol !== 'SUPER_ADMIN');
  const own = saAccounts.find((a) => a.rol === 'SUPER_ADMIN');
  const q = (($('saSearch') || {}).value || '').trim().toLowerCase();
  const list = q ? stores.filter((a) => `${a.nombreTienda || ''} ${a.slug} ${a.usuario}`.toLowerCase().includes(q)) : stores;
  const activeN = stores.filter((a) => a.estado === 'ACTIVO').length;
  const products = stores.reduce((n, a) => n + (Number(a.totalProductos) || 0), 0);
  const stat = (label, value, tone = 'text-slate-900') => `
    <div class="card px-3 py-3 text-center sm:px-5 sm:text-left">
      <dt class="text-[11px] font-semibold text-slate-500">${label}</dt>
      <dd class="mt-0.5 font-display text-2xl font-extrabold ${tone}">${value}</dd>
    </div>`;
  $('saStats').innerHTML = stat('Tiendas activas', activeN) + stat('Suspendidas', stores.length - activeN, stores.length - activeN ? 'text-rose-600' : 'text-slate-900') + stat('Productos', products);
  $('saAccountCounter').textContent = `· ${stores.length}`;

  const box = $('saAccountsList');
  if (!list.length) {
    box.innerHTML = `<div class="card px-4 py-12 text-center text-sm text-slate-400">${q ? `Ninguna tienda coincide con “${esc(q)}”.` : 'Aún no hay tiendas. Crea la primera con “Nueva tienda”.'}</div>`;
  } else {
    box.innerHTML = list.map((acc) => {
      const isActive = acc.estado === 'ACTIVO';
      const n = Number(acc.totalProductos) || 0;
      return `
      <article class="card p-4">
        <div class="flex items-start gap-3">
          <span class="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-slate-100 text-sm font-bold text-slate-600">${esc(initials(acc.nombreTienda || acc.slug))}</span>
          <div class="min-w-0 flex-1">
            <div class="flex flex-wrap items-center gap-x-2 gap-y-1">
              <h3 class="break-words font-bold leading-snug text-slate-900">${esc(acc.nombreTienda || acc.slug)}</h3>
              <span class="rounded-full px-2.5 py-0.5 text-xs font-semibold ${isActive ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}">${isActive ? 'Activa' : 'Suspendida'}</span>
              <span class="text-xs font-semibold text-slate-500">${n} producto${n === 1 ? '' : 's'}</span>
              ${acc.enVitrina === false ? '<span class="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-700">Oculta de la portada</span>' : ''}
              ${acc.premium ? '<span class="rounded-full bg-[#2A211D] px-2.5 py-0.5 text-xs font-semibold text-[#E9D6B8]">✦ Premium</span>' : ''}
            </div>
            <p class="mt-0.5 break-all text-xs text-slate-500"><span class="font-mono">/${esc(acc.slug)}</span> · usuario <span class="font-semibold text-slate-700">${esc(acc.usuario)}</span></p>
            ${saUsageLine(acc.slug)}
          </div>
        </div>
        <div class="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
          <button onclick="openStoreAdminIntranet(${jsArg(acc.slug)}, true)" class="btn-dark h-9 px-3 text-xs">Administrar</button>
          <button onclick="openPublicStoreSlug(${jsArg(acc.slug)})" class="btn-soft h-9 px-3 text-xs">Ver tienda</button>
          <button onclick="openPasswordModal(${jsArg(acc.idUsuario)}, ${jsArg(acc.usuario)})" class="btn h-9 bg-amber-50 px-3 text-xs text-amber-800 hover:bg-amber-100">Cambiar clave</button>
          <button onclick="openLimitsModal(${jsArg(acc.slug)}, ${jsArg(acc.nombreTienda || acc.slug)})" class="btn-soft h-9 px-3 text-xs">Límites</button>
          <button onclick="openSlugModal(${jsArg(acc.slug)}, ${jsArg(acc.nombreTienda || acc.slug)})" class="btn-soft h-9 px-3 text-xs">Cambiar URL</button>
          <button onclick="toggleVitrina(${jsArg(acc.slug)}, ${acc.enVitrina === false ? 'true' : 'false'})" class="btn-soft h-9 px-3 text-xs" title="${acc.enVitrina === false ? 'Hoy no sale en la portada de Cataloko' : 'Hoy sale en la portada de Cataloko'}">${acc.enVitrina === false ? 'Mostrar en portada' : 'Ocultar de portada'}</button>
          <button onclick="togglePremium(${jsArg(acc.slug)}, ${acc.premium ? 'false' : 'true'})" class="btn-soft h-9 px-3 text-xs" title="${acc.premium ? 'Hoy puede usar las plantillas premium (Giro y Desfile)' : 'Permite que esta tienda use las plantillas premium (Giro y Desfile)'}">${acc.premium ? 'Quitar premium' : 'Dar premium'}</button>
          <button onclick="handleToggleAccountStatus(${jsArg(acc.idUsuario)}, '${isActive ? 'SUSPENDIDO' : 'ACTIVO'}')" class="btn-soft h-9 px-3 text-xs">${isActive ? 'Suspender' : 'Activar'}</button>
          <button onclick="askDeleteStore(${jsArg(acc.slug)}, ${jsArg(acc.usuario)})" class="btn ml-auto h-9 w-9 shrink-0 p-0 text-rose-600 hover:bg-rose-50" title="Eliminar tienda" aria-label="Eliminar la tienda ${esc(acc.nombreTienda || acc.slug)}"><i data-lucide="trash-2" class="h-4 w-4"></i></button>
        </div>
      </article>`;
    }).join('');
  }
  $('saOwnAccount').innerHTML = own ? `
    <div class="flex items-center gap-3">
      <img src="${BRAND_LOGO}" alt="" class="h-10 w-10 rounded-full bg-white">
      <div>
        <p class="text-sm font-bold text-slate-900">Tu cuenta: ${esc(own.usuario)}</p>
        <p class="text-xs text-slate-500">Super administrador · acceso a todas las tiendas</p>
      </div>
    </div>
    <button onclick="openPasswordModal(${jsArg(own.idUsuario)}, ${jsArg(own.usuario)})" class="btn h-9 bg-amber-50 px-3 text-xs text-amber-800 hover:bg-amber-100">Cambiar mi clave</button>` : '';
  show('saOwnAccount', !!own);
  refreshIcons();
}

async function handleCreateStore(e) {
  e.preventDefault();
  const payload = {
    action: 'sa_create_store',
    slug: normalizeSlug($('saSlugInput').value),
    nombreTienda: $('saStoreNameInput').value.trim(),
    usuario: $('saUserInput').value.trim(),
    password: $('saPassInput').value,
    whatsapp: normalizeWhatsapp($('saWhatsappInput').value)
  };

  setLoading(true, 'Creando tienda y carpeta en Drive...');
  try {
    const res = await apiPost(payload);
    if (!res.ok) {
      showToast(res.error || 'No se pudo crear la tienda.', 'error');
      return;
    }
    ['saSlugInput', 'saStoreNameInput', 'saUserInput', 'saPassInput', 'saWhatsappInput'].forEach((id) => { $(id).value = ''; });
    toggleCreateStore(false);
    await loadSuperAdminStores();
    showToast(`Tienda /${res.slug} creada.`, 'success');
  } catch (err) {
    showToast('Error al crear la tienda.', 'error');
  } finally {
    setLoading(false);
  }
}

function openPasswordModal(userId, username) {
  $('passwordTargetUserId').value = userId;
  $('passwordModalUserLabel').textContent = `Usuario: ${username}`;
  $('newPasswordInput').value = '';
  show('passwordModal', true);
}

function closePasswordModal() {
  show('passwordModal', false);
}

async function handleUpdatePasswordSubmit(e) {
  e.preventDefault();
  setLoading(true, 'Actualizando contraseña...');
  try {
    const res = await apiPost({ action: 'sa_update_password', idUsuario: $('passwordTargetUserId').value, nuevaPassword: $('newPasswordInput').value });
    if (res.ok) {
      closePasswordModal();
      showToast('Contraseña actualizada.', 'success');
    } else {
      showToast(res.error || 'No se pudo actualizar.', 'error');
    }
  } catch (err) {
    showToast('Error de conexión.', 'error');
  } finally {
    setLoading(false);
  }
}

async function handleToggleAccountStatus(idUsuario, estado) {
  setLoading(true, 'Actualizando cuenta...');
  try {
    const res = await apiPost({ action: 'sa_toggle_status', idUsuario, estado });
    if (res.ok) {
      await loadSuperAdminStores();
      showToast(`Cuenta ${estado === 'ACTIVO' ? 'activada' : 'suspendida'}.`, 'success');
    } else {
      showToast(res.error || 'Error al actualizar.', 'error');
    }
  } catch (err) {
    showToast('Error de conexión.', 'error');
  } finally {
    setLoading(false);
  }
}

function askDeleteStore(slug, usuario) {
  openConfirmDialog(
    'Eliminar tienda y usuario',
    `Se eliminará la tienda "/${slug}", el usuario "${usuario}", sus productos y su carpeta en Google Drive. No se puede deshacer.`,
    async () => {
      setLoading(true, 'Eliminando tienda...');
      try {
        const res = await apiPost({ action: 'sa_delete_store', slug });
        if (res.ok) {
          invalidateStore(slug);
          await loadSuperAdminStores();
          showToast('Tienda eliminada.', 'success');
        } else {
          showToast(res.error || 'No se pudo eliminar.', 'error');
        }
      } catch (err) {
        showToast('Error de conexión.', 'error');
      } finally {
        setLoading(false);
      }
    }
  );
}

/* ==================== CONFIRMACIÓN ==================== */
let pendingConfirmAction = null;
function openConfirmDialog(title, msg, onConfirm) {
  $('confirmDialogTitle').textContent = title;
  $('confirmDialogMsg').textContent = msg;
  pendingConfirmAction = onConfirm;
  show('confirmDialog', true);
}

function closeConfirmDialog() {
  show('confirmDialog', false);
  pendingConfirmAction = null;
}

$('confirmDialogBtn').addEventListener('click', async () => {
  const fn = pendingConfirmAction;
  closeConfirmDialog();
  if (typeof fn === 'function') await fn();
});

// Cerrar ventanas con Escape
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  if (!$('confirmDialog').classList.contains('is-hidden')) closeConfirmDialog();
  else if (!$('productDetailModal').classList.contains('is-hidden')) closeProductDetailModal();
  else if (!$('glassDetailModal').classList.contains('is-hidden')) closeGlassDetail();
  else if (!$('cartDrawer').classList.contains('is-hidden')) closeCartDrawer();
  else if (!$('loginModal').classList.contains('is-hidden')) closeLoginModal();
  else if (!$('passwordModal').classList.contains('is-hidden')) closePasswordModal();
});

window.addEventListener('DOMContentLoaded', initApp);
