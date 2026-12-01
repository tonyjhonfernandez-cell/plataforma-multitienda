// GET /api/vitrina[?fresh=1] — tiendas activas para la portada, en caché de Cloudflare.
import { edgeCached } from '../../lib/edge-cache.js';

export async function onRequestGet({ request, waitUntil }) {
  return edgeCached({
    request,
    waitUntil,
    key: 'vitrina',
    query: 'action=listStores',
    freshSeconds: 120,
    isCacheable: (d) => d && d.ok && Array.isArray(d.tiendas)
  });
}
