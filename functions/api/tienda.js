// GET /api/tienda?slug=<tienda>[&fresh=1] — catálogo de una tienda, en caché de Cloudflare.
import { edgeCached, jsonReply } from '../../lib/edge-cache.js';

export async function onRequestGet({ request, waitUntil }) {
  const slug = (new URL(request.url).searchParams.get('slug') || '').trim().toLowerCase();
  if (!/^[a-z0-9-]{1,80}$/.test(slug)) {
    return jsonReply(JSON.stringify({ ok: false, error: 'Tienda no especificada.' }), 400);
  }
  return edgeCached({
    request,
    waitUntil,
    key: `tienda/${slug}`,
    query: `action=getStore&slug=${encodeURIComponent(slug)}`,
    freshSeconds: 60,
    // Se guardan respuestas válidas (incluye "no existe" / "suspendida"), nunca errores pasajeros
    isCacheable: (d) => d && (d.ok || d.notFound || d.suspended)
  });
}
