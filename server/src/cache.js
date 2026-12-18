// Copia en memoria de las respuestas públicas (reemplaza la caché de Cloudflare y de Apps Script).
// Se borra al guardar cualquier cambio de la tienda.
const store = new Map();
const TTL_MS = 10 * 60 * 1000;

export function cacheGet(key) {
  const hit = store.get(key);
  if (!hit) return null;
  if (Date.now() - hit.at > TTL_MS) { store.delete(key); return null; }
  return hit.value;
}
export const cacheSet = (key, value) => store.set(key, { value, at: Date.now() });
export function cacheClear(slug) {
  if (slug) store.delete(`tienda:${slug}`);
  store.delete('vitrina');
}
