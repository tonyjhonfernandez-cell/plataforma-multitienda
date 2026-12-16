/**
 * Vista previa al compartir (WhatsApp, Facebook, etc.).
 * Arma las etiquetas og:* de cada tienda o producto y las pone en index.html.
 * Funciones puras (se prueban sin servidor).
 */

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clip = (s, n) => { const t = String(s || '').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1).trimEnd() + '…' : t; };
const pen = (v) => `S/ ${Number(v || 0).toFixed(2)}`;
const nice = (s) => { const t = String(s || '').trim(); return t.length > 3 && t === t.toUpperCase() && /[A-ZÁÉÍÓÚÑ]/.test(t) ? t.charAt(0) + t.slice(1).toLowerCase() : t; };
/**
 * Imagen para la vista previa. Las fotos del servidor (/uploads/...webp) se entregan en JPG
 * (/uploads/...-og.jpg, se genera la primera vez) porque WhatsApp y Facebook leen mejor JPG.
 */
let ORIGIN = '';
const sized = (url, w) => {
  const u = String(url || '');
  if (/^\/uploads\/.+\.webp$/.test(u)) return `${ORIGIN}${u.replace(/\.webp$/, '-og.jpg')}`;
  if (/^https:\/\/lh3\.googleusercontent\.com\//.test(u)) return u.replace(/=w\d+(-h\d+)?$/, '') + `=w${w}`;
  return u.startsWith('/') ? `${ORIGIN}${u}` : u;
};

export function buildMeta(data, pageUrl) {
  const url = new URL(pageUrl);
  const origin = url.origin;
  ORIGIN = origin;
  const fallbackImage = `${origin}/assets/brand/logo-512.png`;
  if (!data || !data.ok || !data.config) {
    return { title: 'Cataloko · Tu tienda online con pedidos por WhatsApp', description: 'Cataloko: crea gratis el catálogo online de tu negocio en Perú, con fotos, precios y pedidos directos por WhatsApp.', image: fallbackImage, url: `${origin}/` };
  }
  const cfg = data.config;
  const slug = cfg.slug;
  const loc = (cfg.redes && cfg.redes.ubicacion) || {};
  const place = [loc.distrito, loc.provincia].filter(Boolean).filter((v, i, a) => a.indexOf(v) === i).join(', ');
  const storeUrl = `${origin}/${slug}`;

  const prodId = url.searchParams.get('producto');
  const p = prodId && (data.productos || []).find((x) => x.id === prodId);
  if (p) {
    const old = Number(p.precioAnterior) > Number(p.precio) ? ` (antes ${pen(p.precioAnterior)})` : '';
    return {
      title: `${nice(p.nombre)} · ${pen(p.precio)}`,
      description: clip(`${p.descripcion ? p.descripcion + ' · ' : ''}${pen(p.precio)}${old} en ${cfg.nombre}. Pídelo por WhatsApp.`, 190),
      image: (p.imagenes && p.imagenes[0]) ? sized(p.imagenes[0], 800) : sized(cfg.logoUrl, 600) || fallbackImage,
      imageAlt: nice(p.nombre),
      url: `${storeUrl}?producto=${encodeURIComponent(p.id)}`,
      siteName: cfg.nombre,
      type: 'product'
    };
  }
  const first = (data.productos || []).find((x) => x.imagenes && x.imagenes[0]);
  return {
    title: `${cfg.nombre} · Catálogo online`,
    description: clip([String(cfg.slogan || '').replace(/[.\s]+$/, ''), place, 'Mira el catálogo y haz tu pedido por WhatsApp.'].filter(Boolean).join(' · '), 190),
    image: cfg.logoUrl ? sized(cfg.logoUrl, 600) : cfg.bannerUrl ? sized(cfg.bannerUrl, 1200) : first ? sized(first.imagenes[0], 800) : fallbackImage,
    imageAlt: cfg.nombre,
    url: storeUrl,
    siteName: cfg.nombre,
    type: 'website'
  };
}

/** Reemplaza título y etiquetas de index.html por las de la tienda/producto. */
export function injectMeta(html, m) {
  const set = (re, tag) => (re.test(html) ? (html = html.replace(re, tag)) : (html = html.replace('</head>', `  ${tag}\n</head>`)));
  set(/<title>[\s\S]*?<\/title>/, `<title>${esc(m.title)}</title>`);
  set(/<meta name="description"[^>]*>/, `<meta name="description" content="${esc(m.description)}">`);
  set(/<meta property="og:title"[^>]*>/, `<meta property="og:title" content="${esc(m.title)}">`);
  set(/<meta property="og:description"[^>]*>/, `<meta property="og:description" content="${esc(m.description)}">`);
  set(/<meta property="og:image"[^>]*>/, `<meta property="og:image" content="${esc(m.image)}">`);
  set(/<meta property="og:type"[^>]*>/, `<meta property="og:type" content="${esc(m.type || 'website')}">`);
  if (m.siteName) set(/<meta property="og:site_name"[^>]*>/, `<meta property="og:site_name" content="${esc(m.siteName)}">`);
  set(/<meta property="og:url"[^>]*>/, `<meta property="og:url" content="${esc(m.url)}">`);
  set(/<meta property="og:image:alt"[^>]*>/, `<meta property="og:image:alt" content="${esc(m.imageAlt || m.title)}">`);
  set(/<meta name="twitter:card"[^>]*>/, `<meta name="twitter:card" content="summary_large_image">`);
  set(/<link rel="canonical"[^>]*>/, `<link rel="canonical" href="${esc(m.url)}">`);
  return html;
}
