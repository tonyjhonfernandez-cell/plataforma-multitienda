import crypto from 'node:crypto';
import { CONFIG } from './config.js';

export function normalizarSlug(str) {
  return String(str || '')
    .toLowerCase()
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 80);
}

/** Deja solo dígitos y antepone el código de país a celulares peruanos de 9 dígitos. */
export function normalizarWhatsapp(valor) {
  const digits = String(valor || '').replace(/\D/g, '');
  if (digits.length === 9 && digits.charAt(0) === '9') return CONFIG.codigoPais + digits;
  return digits.slice(0, 15);
}

export const texto = (v, max = 2000) => String(v ?? '').slice(0, max);
export const numero = (v) => { const n = Number(String(v ?? '').replace(',', '.')); return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : 0; };
export const colorHex = (v, def) => (/^#[0-9a-fA-F]{6}$/.test(String(v || '')) ? String(v) : def);
export const nuevoId = (prefijo) => `${prefijo}-${Date.now()}${crypto.randomInt(100, 999)}`;

export const SLUGS_RESERVADOS = ['admin', 'superadmin', 'login', 'api', 'master', 'assets', 'uploads', 'docs', 'index.html', 'favicon.ico', 'robots.txt', 'health'];
