// Páginas de tienda (/<tienda> y /<tienda>?producto=<id>): pone la vista previa para WhatsApp y redes.
// Los datos salen de la misma caché que /api/tienda (no agrega consultas a Apps Script).
// Los archivos de /assets y /docs no pasan por aquí (ver _routes.json).
import { edgeCached } from '../lib/edge-cache.js';
import { buildMeta, injectMeta } from '../lib/share-meta.js';

const RESERVED = new Set(['admin', 'superadmin', 'index.html', 'assets', 'login', 'api', 'docs', 'favicon.ico', 'robots.txt']);

export async function onRequest({ request, next, waitUntil }) {
  if (request.method !== 'GET' && request.method !== 'HEAD') return next();
  const page = await next();
  if (!(page.headers.get('content-type') || '').includes('text/html')) return page;

  const url = new URL(request.url);
  const parts = url.pathname.split('/').filter(Boolean);
  const slug = (url.searchParams.get('tienda') || (parts.length === 1 ? parts[0] : '')).trim().toLowerCase();

  try {
    let data = null;
    if (slug && /^[a-z0-9-]{1,80}$/.test(slug) && !RESERVED.has(slug)) {
      const res = await edgeCached({
        request: new Request(`${url.origin}/api/tienda?slug=${slug}`),
        waitUntil,
        key: `tienda/${slug}`,
        query: `action=getStore&slug=${encodeURIComponent(slug)}`,
        freshSeconds: 60,
        isCacheable: (d) => d && (d.ok || d.notFound || d.suspended)
      });
      data = await res.json();
    } else if (parts.length) {
      return page; // /admin y otras rutas internas: sin cambios
    }
    const html = injectMeta(await page.text(), buildMeta(data, url.toString()));
    const headers = new Headers(page.headers);
    headers.delete('content-length');
    headers.set('cache-control', 'public, max-age=60');
    return new Response(html, { status: page.status, headers });
  } catch (e) {
    return page; // ante cualquier problema, la página normal
  }
}
