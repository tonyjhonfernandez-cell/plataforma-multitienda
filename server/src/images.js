// Fotos en el disco del servidor (antes: Google Drive).
// Cada foto se guarda en WebP en varios anchos: nombre.webp (hasta 1600 px) y nombre-w160/500/900.webp
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import sharp from 'sharp';
import { CONFIG } from './config.js';

export const ANCHOS = [160, 500, 900];
const MAX = 1600;

/** Error que se puede mostrar tal cual a la tienda. */
export class ErrorPublico extends Error {}

sharp.cache(false);
sharp.concurrency(2);

/**
 * Guarda una imagen (Buffer) de la tienda y devuelve su ruta pública (/uploads/<tienda>/<archivo>.webp).
 * @param {string} slug
 * @param {Buffer} buf
 * @param {{ prefijo?: string, nombre?: string, nitida?: boolean }} opts nitida = sin pérdida (códigos QR)
 */
export async function guardarImagen(slug, buf, { prefijo = 'img', nombre, nitida = false } = {}) {
  const meta = await sharp(buf, { failOn: 'error' }).metadata().catch(() => null);
  if (!meta || !['jpeg', 'png', 'webp', 'gif', 'heif', 'avif', 'tiff'].includes(meta.format)) {
    throw new ErrorPublico('El archivo no es una imagen válida (usa JPG, PNG o WebP).');
  }
  const dir = path.join(CONFIG.uploadsDir, slug);
  await fs.mkdir(dir, { recursive: true });
  const base = nombre || `${String(prefijo).replace(/[^a-z0-9]/gi, '').slice(0, 12) || 'img'}_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
  const webp = nitida ? { lossless: true } : { quality: 82 };
  // Imagen sin fondo de la portada: se recorta el borde transparente para que se vea grande
  if (prefijo === 'figura' && meta.hasAlpha) {
    buf = await sharp(buf, { failOn: 'error' }).rotate().trim({ threshold: 8 }).png().toBuffer().catch(() => buf);
  }
  const src = sharp(buf, { failOn: 'error' }).rotate(); // respeta la orientación de las fotos del celular
  await src.clone().resize({ width: MAX, withoutEnlargement: true }).webp(webp).toFile(path.join(dir, `${base}.webp`));
  for (const w of ANCHOS) {
    await src.clone().resize({ width: w, withoutEnlargement: true }).webp(webp).toFile(path.join(dir, `${base}-w${w}.webp`));
  }
  return `/uploads/${slug}/${base}.webp`;
}

/** Imagen subida desde el panel como data:image/...;base64 */
export async function guardarBase64(slug, dataUrl, opts) {
  const s = String(dataUrl || '');
  const raw = s.includes(',') ? s.slice(s.indexOf(',') + 1) : s;
  const buf = Buffer.from(raw, 'base64');
  if (!buf.length) throw new ErrorPublico('Imagen vacía.');
  if (buf.length > CONFIG.maxUploadMb * 1024 * 1024) throw new ErrorPublico(`La imagen pesa más de ${CONFIG.maxUploadMb} MB.`);
  return guardarImagen(slug, buf, opts);
}

/** Video de portada subido desde el panel (data:video/...;base64). Solo MP4 o WebM, se guarda tal cual. */
export async function guardarVideo(slug, dataUrl) {
  const s = String(dataUrl || '');
  const raw = s.includes(',') ? s.slice(s.indexOf(',') + 1) : s;
  const buf = Buffer.from(raw, 'base64');
  if (!buf.length) throw new ErrorPublico('Video vacío.');
  if (buf.length > CONFIG.maxUploadMb * 1024 * 1024) throw new ErrorPublico(`El video pesa más de ${CONFIG.maxUploadMb} MB.`);
  // Se reconoce por sus primeros bytes, no por el nombre: MP4 lleva "ftyp" y WebM empieza con 1A 45 DF A3
  const ext = buf.length > 12 && buf.toString('latin1', 4, 8) === 'ftyp' ? 'mp4'
    : buf.length > 4 && buf.readUInt32BE(0) === 0x1a45dfa3 ? 'webm' : '';
  if (!ext) throw new ErrorPublico('El archivo no es un video válido (usa MP4 o WebM).');
  const dir = path.join(CONFIG.uploadsDir, slug);
  await fs.mkdir(dir, { recursive: true });
  const nombre = `video_${Date.now()}_${crypto.randomBytes(3).toString('hex')}.${ext}`;
  await fs.writeFile(path.join(dir, nombre), buf);
  return `/uploads/${slug}/${nombre}`;
}

/** Borra la carpeta de fotos de una tienda (al eliminar la tienda). */
export async function borrarCarpeta(slug) {
  if (!slug || slug.includes('..') || slug.includes('/')) return;
  await fs.rm(path.join(CONFIG.uploadsDir, slug), { recursive: true, force: true });
}
