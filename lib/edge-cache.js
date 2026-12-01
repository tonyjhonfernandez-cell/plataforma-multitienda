/**
 * Caché en el borde de Cloudflare delante de Apps Script (lo usan las Functions de /functions/api).
 * - Hasta freshSeconds responde desde la caché sin consultar a Apps Script.
 * - Después entrega la copia guardada al instante y la actualiza en segundo plano.
 * - fresh=1 (lo usa la intranet al guardar) fuerza la actualización inmediata.
 * - Si Apps Script falla, entrega la última copia buena.
 */

// Debe coincidir con API_URL de assets/config.js
export const APPS_SCRIPT_URL = 'https://script.google.com/macros/s/AKfycby5Vn06djaK1OnuJSK7YOD2wed-DbfgPLKGzgDk3JlnWAARdzjykADVuExbK205bwtm/exec';

const KEEP_SECONDS = 7 * 24 * 3600;
const MIN_FORCED_REFRESH_SECONDS = 2;
const REFRESH_LOCK_SECONDS = 15;
const JSON_HEADERS = { 'content-type': 'application/json; charset=utf-8' };

export function jsonReply(body, status = 200, extra = {}) {
  return new Response(body, { status, headers: { ...JSON_HEADERS, 'cache-control': 'public, max-age=10', ...extra } });
}

/**
 * @param {object} o
 * @param {Request} o.request
 * @param {(p: Promise<any>) => void} o.waitUntil
 * @param {string} o.key        identificador de la copia (p. ej. "tienda/guisela")
 * @param {string} o.query      parámetros para Apps Script (p. ej. "action=getStore&slug=guisela")
 * @param {number} o.freshSeconds
 * @param {(data: any) => boolean} o.isCacheable
 */
export async function edgeCached({ request, waitUntil, key, query, freshSeconds = 60, isCacheable = (d) => d && d.ok }) {
  const url = new URL(request.url);
  const cache = caches.default;
  const dataKey = new Request(`${url.origin}/__cache/${key}`);
  const lockKey = new Request(`${url.origin}/__cache-lock/${key}`);

  const cached = await cache.match(dataKey);
  const savedAt = cached ? Number(cached.headers.get('x-saved-at')) || 0 : 0;
  const age = (Date.now() - savedAt) / 1000;
  const forced = url.searchParams.get('fresh') === '1' && age > MIN_FORCED_REFRESH_SECONDS;

  const refresh = async () => {
    const res = await fetch(`${APPS_SCRIPT_URL}?${query}`, { redirect: 'follow' });
    if (!res.ok) throw new Error(`Apps Script respondió ${res.status}`);
    const data = await res.json(); // falla si Apps Script devolvió una página de error
    const body = JSON.stringify(data);
    if (isCacheable(data)) {
      await cache.put(dataKey, new Response(body, {
        headers: { ...JSON_HEADERS, 'cache-control': `public, max-age=${KEEP_SECONDS}`, 'x-saved-at': String(Date.now()) }
      }));
    }
    return body;
  };

  if (cached && !forced) {
    const body = await cached.text();
    if (age < freshSeconds) return jsonReply(body, 200, { 'x-cache': 'HIT' });
    if (!(await cache.match(lockKey))) {
      waitUntil((async () => {
        await cache.put(lockKey, new Response('1', { headers: { 'cache-control': `public, max-age=${REFRESH_LOCK_SECONDS}` } }));
        await refresh();
      })().catch(() => {}));
    }
    return jsonReply(body, 200, { 'x-cache': 'STALE' });
  }

  try {
    return jsonReply(await refresh(), 200, { 'x-cache': 'MISS' });
  } catch (err) {
    if (cached) return jsonReply(await cached.text(), 200, { 'x-cache': 'STALE-ERROR' });
    return jsonReply(JSON.stringify({ ok: false, error: 'No se pudo conectar con el servidor. Inténtalo en unos segundos.' }), 502, { 'cache-control': 'no-store' });
  }
}
