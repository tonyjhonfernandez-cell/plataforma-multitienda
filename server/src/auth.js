// Contraseñas (argon2) y sesiones del panel.
import crypto from 'node:crypto';
import { hash as argonHash, verify as argonVerify } from '@node-rs/argon2';
import { q } from './db.js';
import { CONFIG } from './config.js';

const ARGON = { memoryCost: 19456, timeCost: 2, parallelism: 1 }; // recomendación OWASP

export const hashPassword = (plain) => argonHash(String(plain), ARGON);

/** Hash que usaba Apps Script: SHA-256 de "salt::clave" en hexadecimal. */
const legacyHash = (plain, salt) => crypto.createHash('sha256').update(`${salt}::${plain}`, 'utf8').digest('hex');

function igualSeguro(a, b) {
  const x = Buffer.from(String(a)); const y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

/** Verifica la clave; si el usuario venía de Google Sheets, guarda su clave ya en argon2. */
/** Usuario inexistente: se hace el mismo trabajo que con una clave real (evita adivinar usuarios por el tiempo). */
let hashFalso = null;
export async function verificarFalso(plain) {
  if (!hashFalso) hashFalso = await hashPassword(crypto.randomBytes(16).toString('hex'));
  await argonVerify(hashFalso, String(plain)).catch(() => false);
  return false;
}

export async function verificarPassword(user, plain) {
  if (user.password_algo === 'sha256-salt') {
    if (!igualSeguro(legacyHash(plain, user.legacy_salt || ''), user.password_hash)) return false;
    const nuevo = await hashPassword(plain);
    await q("UPDATE usuarios SET password_hash = $1, password_algo = 'argon2', legacy_salt = NULL WHERE id = $2", [nuevo, user.id]);
    return true;
  }
  try { return await argonVerify(user.password_hash, String(plain)); } catch (e) { return false; }
}

const tokenHash = (t) => crypto.createHash('sha256').update(String(t)).digest('hex');

export async function crearSesion(usuarioId) {
  const token = crypto.randomBytes(32).toString('hex');
  await q("INSERT INTO sesiones (token_hash, usuario_id, expira) VALUES ($1, $2, now() + make_interval(hours => $3))",
    [tokenHash(token), usuarioId, CONFIG.sessionHours]);
  // De paso se limpian sesiones vencidas
  q('DELETE FROM sesiones WHERE expira < now()').catch(() => {});
  return token;
}

/** Devuelve { id, usuario, rol, slug } si el token es válido y la cuenta sigue activa. */
export async function verificarSesion(token) {
  if (!token || typeof token !== 'string' || token.length > 200) return null;
  const { rows } = await q(`SELECT u.id, u.usuario, u.rol, u.slug, u.estado FROM sesiones s
    JOIN usuarios u ON u.id = s.usuario_id WHERE s.token_hash = $1 AND s.expira > now()`, [tokenHash(token)]);
  const u = rows[0];
  if (!u || u.estado !== 'ACTIVO') return null;
  return { id: u.id, usuario: u.usuario, rol: u.rol, slug: u.slug };
}

export const cerrarSesion = (token) => q('DELETE FROM sesiones WHERE token_hash = $1', [tokenHash(token)]);
export const cerrarSesionesDe = (usuarioId) => q('DELETE FROM sesiones WHERE usuario_id = $1', [usuarioId]);

/* Freno a quien intenta adivinar claves: 8 intentos fallidos en 15 minutos (por IP y por usuario). */
const fallos = new Map();
const VENTANA = 15 * 60 * 1000;
const LIMITE = 8;
function contar(key) {
  const now = Date.now();
  const list = (fallos.get(key) || []).filter((t) => now - t < VENTANA);
  fallos.set(key, list);
  return list;
}
export function bloqueado(ip, usuario) {
  return contar(`ip:${ip}`).length >= LIMITE * 3 || contar(`u:${usuario}`).length >= LIMITE;
}
export function registrarFallo(ip, usuario) {
  contar(`ip:${ip}`).push(Date.now());
  contar(`u:${usuario}`).push(Date.now());
}
export function limpiarFallos(usuario) { fallos.delete(`u:${usuario}`); }
setInterval(() => { for (const k of fallos.keys()) if (!contar(k).length) fallos.delete(k); }, VENTANA).unref();
