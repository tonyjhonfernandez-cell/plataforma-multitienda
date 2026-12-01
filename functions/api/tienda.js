/**
 * GET /api/tienda?slug=<tienda>[&fresh=1]
 *
 * Caché en el borde de Cloudflare delante de Apps Script.
 * - Hasta FRESH_SECONDS se responde desde la caché sin consultar a Apps Script.
 * - Después se responde la copia guardada al instante y se actualiza en segundo plano.
 * - fresh=1 (lo usa la intranet al guardar) fuerza la actualización inmediata.
 * - Si Apps Script falla, se sirve la última copia buena en lugar de un error.
 * Resultado: con cientos de visitantes, Apps Script recibe ~1 consulta por minuto por tienda.
 */

// Debe coincidir con API_URL de assets/config.js
const APPS_SCRIPT_URL = 'https://script.google.com/macros/s/AKfycby5Vn06djaK1OnuJSK7YOD2wed-DbfgPLKGzgDk3JlnWAARdzjykADVuExbK205bwtm/exec';

const FRESH_SECONDS = 60;          // copia considerada "fresca"
const KEEP_SECONDS = 7 * 24 * 3600; // tiempo máximo que se guarda una copia de respaldo
const MIN_FORCED_REFRESH_SECONDS = 2;
const REFRESH_LOCK_SECONDS = 15;   // evita que muchas visitas actualicen a la vez

const JSON_HEADERS = { 'content-type': 'application/json; charset=utf-8' };

function reply(body, status, extra = {}) {
  return new Response(body, {
    status,
    headers: { ...JSON_HEADERS, 'cache-control': 'public, max-age=10', ...extra }
  });
}

async function fetchFromAppsScript(slug) {
  const res = await fetch(`${APPS_SCRIPT_URL}?action=getStore&slug=${encodeURIComponent(slug)}`, { redirect: 'follow' });
  if (!res.ok) throw new Error(`Apps Script respondió ${res.status}`);
  return res.json(); // falla si Apps Script devolvió una página de error HTML
}

export async function onRequestGet({ request, waitUntil }) {
  const url = new URL(request.url);
  const slug = (url.searchParams.get('slug') || '').trim().toLowerCase();
  if (!/^[a-z0-9-]{1,80}$/.test(slug)) {
    return reply(JSON.stringify({ ok: false, error: 'Tienda no especificada.' }), 400);
  }

  const cache = caches.default;
  const dataKey = new Request(`${url.origin}/__cache/tienda/${slug}`);
  const lockKey = new Request(`${url.origin}/__cache/tienda-lock/${slug}`);

  const cached = await cache.match(dataKey);
  const savedAt = cached ? Number(cached.headers.get('x-saved-at')) || 0 : 0;
  const age = (Date.now() - savedAt) / 1000;
  const forced = url.searchParams.get('fresh') === '1' && age > MIN_FORCED_REFRESH_SECONDS;

  const refresh = async () => {
    const data = await fetchFromAppsScript(slug);
    const body = JSON.stringify(data);
    const now = Date.now();
    // Se guardan respuestas válidas (incluye "no existe" / "suspendida"), nunca errores pasajeros
    if (data && (data.ok || data.notFound || data.suspended)) {
      await cache.put(dataKey, new Response(body, {
        headers: { ...JSON_HEADERS, 'cache-control': `public, max-age=${KEEP_SECONDS}`, 'x-saved-at': String(now) }
      }));
    }
    return body;
  };

  if (cached && !forced) {
    const body = await cached.text();
    if (age < FRESH_SECONDS) return reply(body, 200, { 'x-cache': 'HIT' });

    // Copia vieja: se entrega ya y se actualiza en segundo plano (una sola vez por ventana)
    if (!(await cache.match(lockKey))) {
      waitUntil((async () => {
        await cache.put(lockKey, new Response('1', { headers: { 'cache-control': `public, max-age=${REFRESH_LOCK_SECONDS}` } }));
        await refresh();
      })().catch(() => {}));
    }
    return reply(body, 200, { 'x-cache': 'STALE' });
  }

  try {
    return reply(await refresh(), 200, { 'x-cache': 'MISS' });
  } catch (err) {
    if (cached) return reply(await cached.text(), 200, { 'x-cache': 'STALE-ERROR' });
    return reply(JSON.stringify({ ok: false, error: 'No se pudo conectar con el servidor. Inténtalo en unos segundos.' }), 502, { 'cache-control': 'no-store' });
  }
}
