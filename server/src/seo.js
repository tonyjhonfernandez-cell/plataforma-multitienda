/**
 * Para buscadores (Google, Bing):
 * - robots.txt y sitemap.xml (lista de tiendas y productos con su fecha de cambio)
 * - datos estructurados (JSON-LD) de cada tienda y sus productos
 * - el catálogo ya escrito en el HTML, para que se lea aunque el buscador no ejecute JavaScript
 */
import { q } from './db.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const xml = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[c]));
const abs = (origin, u) => { const s = String(u || ''); return s.startsWith('/') ? origin + s : /^https:\/\//.test(s) ? s : ''; };
const dia = (d) => new Date(d).toISOString().slice(0, 10);
const precio = (v) => Number(v || 0).toFixed(2);

export function robotsTxt(origin) {
  return [
    'User-agent: *',
    'Allow: /',
    'Disallow: /api',
    'Disallow: /uploads/_eliminadas/',
    '',
    `Sitemap: ${origin}/sitemap.xml`,
    ''
  ].join('\n');
}

/**
 * Portada + cada tienda activa que sale en la portada y tiene productos, y sus productos.
 * (Las tiendas ocultas de la portada son de prueba o demostración: no se listan.)
 */
export async function sitemapXml(origin) {
  const tiendas = (await q(`SELECT t.slug, t.actualizado_en FROM tiendas t
      JOIN usuarios u ON u.slug = t.slug AND u.rol = 'TIENDA' AND u.estado = 'ACTIVO'
      WHERE t.en_vitrina ORDER BY t.slug`)).rows;
  const prods = (await q("SELECT id, slug, fecha FROM productos WHERE estado = 'ACTIVO' ORDER BY slug, posicion")).rows;
  const porTienda = new Map();
  for (const p of prods) { if (!porTienda.has(p.slug)) porTienda.set(p.slug, []); porTienda.get(p.slug).push(p); }
  const urls = [`  <url><loc>${xml(origin)}/</loc></url>`];
  for (const t of tiendas) {
    const ps = porTienda.get(t.slug) || [];
    if (!ps.length) continue;
    const ultimo = ps.reduce((m, p) => (p.fecha > m ? p.fecha : m), t.actualizado_en);
    urls.push(`  <url><loc>${xml(`${origin}/${t.slug}`)}</loc><lastmod>${dia(ultimo)}</lastmod></url>`);
    for (const p of ps) urls.push(`  <url><loc>${xml(`${origin}/${t.slug}?producto=${encodeURIComponent(p.id)}`)}</loc><lastmod>${dia(p.fecha)}</lastmod></url>`);
  }
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`;
}

/** Datos estructurados de la tienda (o del producto abierto) con los mismos datos que se ven. */
export function jsonLd(data, origin, prodId) {
  const cfg = data.config;
  const storeUrl = `${origin}/${cfg.slug}`;
  const loc = (cfg.redes && cfg.redes.ubicacion) || {};
  const producto = (p) => {
    const img = (p.imagenes || []).map((u) => abs(origin, u)).filter(Boolean);
    return {
      '@type': 'Product',
      name: p.nombre,
      ...(p.descripcion ? { description: String(p.descripcion).slice(0, 500) } : {}),
      ...(img.length ? { image: img } : {}),
      url: `${storeUrl}?producto=${encodeURIComponent(p.id)}`,
      offers: { '@type': 'Offer', price: precio(p.precio), priceCurrency: 'PEN', availability: 'https://schema.org/InStock', seller: { '@type': 'Organization', name: cfg.nombre } }
    };
  };
  const prods = data.productos || [];
  const uno = prodId && prods.find((p) => p.id === prodId);
  const tienda = {
    '@type': 'Store',
    name: cfg.nombre,
    url: storeUrl,
    ...(cfg.slogan ? { description: cfg.slogan } : {}),
    ...(abs(origin, cfg.logoUrl) ? { logo: abs(origin, cfg.logoUrl), image: abs(origin, cfg.logoUrl) } : {}),
    ...(cfg.whatsapp ? { telephone: `+${cfg.whatsapp}` } : {}),
    ...(loc.distrito || loc.region ? { address: { '@type': 'PostalAddress', addressLocality: loc.distrito || loc.provincia || '', addressRegion: loc.region || '', addressCountry: 'PE', ...(loc.direccion ? { streetAddress: loc.direccion } : {}) } } : {}),
    currenciesAccepted: 'PEN'
  };
  const graph = uno ? [{ '@context': 'https://schema.org', ...producto(uno) }]
    : [{ '@context': 'https://schema.org', ...tienda },
       ...(prods.length ? [{ '@context': 'https://schema.org', '@type': 'ItemList', name: `Catálogo de ${cfg.nombre}`, itemListElement: prods.slice(0, 100).map((p, i) => ({ '@type': 'ListItem', position: i + 1, item: producto(p) })) }] : [])];
  // "<" escapado: el texto de la tienda no puede cerrar la etiqueta <script>
  return graph.map((g) => `<script type="application/ld+json">${JSON.stringify(g).replace(/</g, '\\u003c')}</script>`).join('\n  ');
}

/** Datos de la marca Cataloko para la portada: así Google entiende que el sitio se llama "Cataloko". */
export function homeJsonLd(origin) {
  const graph = [
    { '@context': 'https://schema.org', '@type': 'WebSite', name: 'Cataloko', alternateName: ['Cataloko Perú', 'cataloko.net.pe'], url: `${origin}/`, inLanguage: 'es-PE' },
    { '@context': 'https://schema.org', '@type': 'Organization', name: 'Cataloko', url: `${origin}/`, logo: `${origin}/assets/brand/logo-512.png`, description: 'Plataforma gratuita de catálogos online con pedidos por WhatsApp para emprendedoras del Perú.', areaServed: 'PE' }
  ];
  return graph.map((g) => `<script type="application/ld+json">${JSON.stringify(g).replace(/</g, '\\u003c')}</script>`).join('\n  ');
}

/** El catálogo en HTML simple (la página lo reemplaza al cargar con el diseño de la tienda). */
export function catalogoHtml(data) {
  const cfg = data.config;
  const prods = data.productos || [];
  const hero = `<h1>${esc(cfg.nombre)}</h1>${cfg.slogan ? `<p>${esc(cfg.slogan)}</p>` : ''}`;
  const grid = prods.slice(0, 200).map((p) => `<article><a href="/${esc(cfg.slug)}?producto=${esc(encodeURIComponent(p.id))}"><h3>${esc(p.nombre)}</h3></a><p>S/ ${precio(p.precio)}</p>${p.descripcion ? `<p>${esc(String(p.descripcion).slice(0, 200))}</p>` : ''}</article>`).join('');
  return { hero, grid };
}
