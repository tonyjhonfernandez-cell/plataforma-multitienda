/* ==================== BANNERS (panel de la tienda) ====================
   La tienda elige sus productos y obtiene UNA imagen con todos (fotos, precios, WhatsApp, dirección y
   horario) para enviar a grupos, o una imagen por producto (1080 × 1350) para descargar o compartir. Todo se dibuja en el navegador con
   <canvas>: no se sube nada al servidor. Para agregar un diseño nuevo, se suma un objeto a BANNER_TPLS. */

const BN_W = 1080;
const BN_H = 1350;
const BN_MAX = 20;
let bnTpl = 'instagram';
let bnSel = {}; // slug -> [ids de productos]
let bnQuery = '';
let bnUrls = [];
let bnTimer = null;
let bnRun = 0;
let bnMode = 'uno'; // 'uno' = todos los productos en una sola imagen · 'cada' = una imagen por producto
let bnLook = 'color';
let bnTitle = '';
const BN_MAX_UNO = 12;

/* Íconos (trazos de Lucide, licencia ISC) para dibujar en el canvas */
const BN_ICON = {
  heart: 'M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z',
  chat: 'M7.9 20A9 9 0 1 0 4 16.1L2 22Z',
  send: 'M14.536 21.686a.5.5 0 0 0 .937-.024l6.5-19a.496.496 0 0 0-.635-.635l-19 6.5a.5.5 0 0 0-.024.937l7.93 3.18a2 2 0 0 1 1.112 1.11z M21.854 2.147l-10.94 10.939',
  bookmark: 'm19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z',
  phone: 'M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z',
  clock: 'M12 6v6l4 2 M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0',
  link: 'M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71 M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71',
  pin: 'M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0 M15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0'
};

function bnIcon(ctx, name, x, y, size, { stroke = '#1f2024', fill = null, width = 2 } = {}) {
  const p = new Path2D(BN_ICON[name]);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 24, size / 24);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (fill) { ctx.fillStyle = fill; ctx.fill(p); }
  if (stroke) { ctx.lineWidth = width; ctx.strokeStyle = stroke; ctx.stroke(p); }
  ctx.restore();
}

function bnRound(ctx, x, y, w, h, r, keep) {
  if (!keep) ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Texto en una línea: si no entra, se corta con "…". */
function bnFit(ctx, text, max) {
  let t = String(text || '');
  if (ctx.measureText(t).width <= max) return t;
  while (t && ctx.measureText(t + '…').width > max) t = t.slice(0, -1);
  return t.trimEnd() + '…';
}

/** Foto que llena un recuadro (como object-fit: cover). */
function bnCover(ctx, img, x, y, w, h) {
  const k = Math.max(w / img.naturalWidth, h / img.naturalHeight);
  const sw = w / k;
  const sh = h / k;
  ctx.drawImage(img, (img.naturalWidth - sw) / 2, (img.naturalHeight - sh) / 2, sw, sh, x, y, w, h);
}

/** Parte un texto en hasta `lines` renglones que entren en `max` px (el último con "…" si sobra). */
function bnWrap(ctx, text, max, lines) {
  // "250 g", "1 kg": el número y su unidad no se separan de renglón
  const words = String(text || '').replace(/(\d)\s+(g|gr|kg|ml|l|lt|cm|m|oz|und|un|uds)\b/gi, '$1\u00A0$2').split(/[ \t\n]+/).filter(Boolean);
  const out = [];
  let cur = '';
  words.forEach((w) => {
    const t = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(t).width <= max || !cur) cur = t;
    else { out.push(cur); cur = w; }
  });
  if (cur) out.push(cur);
  if (out.length > lines) {
    out.splice(lines - 1, out.length, out.slice(lines - 1).join(' '));
  }
  return out.map((l) => bnFit(ctx, l, max));
}

/** Colores de la tienda (con respaldo) y si el texto encima debe ir claro u oscuro. */
function bnColors(cfg) {
  const prim = hexToRgb(cfg.colorPrimario) ? cfg.colorPrimario : DEFAULT_THEME.colorPrimario;
  let acc = hexToRgb(cfg.colorAcento) ? cfg.colorAcento : DEFAULT_THEME.colorAcento;
  const pr = hexToRgb(prim);
  const ar = hexToRgb(acc);
  const lp = luminance(pr);
  // Si el acento casi no se distingue del fondo, la etiqueta del precio va en blanco
  if (Math.abs(lp - luminance(ar)) < 0.08 && Math.hypot(pr[0] - ar[0], pr[1] - ar[1], pr[2] - ar[2]) < 90) acc = '#FFFFFF';
  return {
    prim,
    acc,
    onPrim: lp > 0.55 ? '#16171a' : '#FFFFFF',
    onAcc: luminance(hexToRgb(acc)) > 0.55 ? '#16171a' : '#FFFFFF'
  };
}

function bnPhone(cfg) {
  const n = normalizeWhatsapp(cfg.whatsapp || '');
  return n ? n.replace(/^51(?=\d{9}$)/, '').replace(/^(\d{3})(\d{3})(\d{3})$/, '$1 $2 $3') : '';
}

/** Usuario de Instagram de la tienda (de su enlace o @usuario); si no tiene, el de su enlace en Cataloko. */
function bnIgUser(cfg) {
  const url = typeof socialUrl === 'function' ? socialUrl((cfg.redes || {}).ig, 'ig') : '';
  const m = url.match(/instagram\.com\/([A-Za-z0-9._]{1,40})/i);
  return (m ? m[1] : (cfg.slug || activeAdminSlug || 'mitienda')).toLowerCase();
}

/** Degradado de Instagram (amarillo → naranja → rosa → morado). */
function bnIgGrad(ctx, x0, y0, x1, y1) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  [['#FEDA75', 0], ['#FA7E1E', 0.28], ['#D62976', 0.55], ['#962FBF', 0.8], ['#4F5BD5', 1]].forEach(([c, k]) => g.addColorStop(k, c));
  return g;
}

/** Logo de Instagram (cámara redondeada) en (x, y) de tamaño s. */
function bnIgGlyph(ctx, x, y, s, color) {
  ctx.save();
  ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = s * 0.085;
  bnRound(ctx, x + s * 0.06, y + s * 0.06, s * 0.88, s * 0.88, s * 0.26); ctx.stroke();
  ctx.beginPath(); ctx.arc(x + s / 2, y + s / 2, s * 0.21, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(x + s * 0.735, y + s * 0.265, s * 0.055, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

/* -------- Diseños -------- */
const BANNER_TPLS = [
  {
    id: 'instagram',
    name: 'Post de Instagram',
    desc: 'Igual que una publicación de Instagram: tu usuario, la foto, los íconos, el precio y tu WhatsApp',
    thumb: `
      <span class="absolute inset-0" style="background:linear-gradient(135deg,#FEDA75,#FA7E1E 28%,#D62976 55%,#962FBF 80%,#4F5BD5)"></span>
      <span class="absolute left-[8%] top-[4%] h-[8%] w-[8%] rounded-[30%] border-2 border-white"></span>
      <span class="absolute left-[20%] top-[6%] h-[3%] w-[40%] rounded bg-white/90"></span>
      <span class="absolute inset-x-[6%] bottom-[4%] top-[15%] rounded-md bg-white">
        <span class="absolute left-[5%] top-[3%] h-[8%] w-[12%] rounded-full" style="background:linear-gradient(135deg,#FA7E1E,#D62976,#962FBF)"></span>
        <span class="absolute left-[21%] top-[5%] h-[4%] w-[35%] rounded bg-slate-800"></span>
        <span class="absolute inset-x-0 top-[14%] h-[52%] bg-slate-300"></span>
        <span class="absolute left-[5%] top-[70%] h-[5%] w-[7%] rounded-full bg-rose-500"></span>
        <span class="absolute left-[15%] top-[70%] h-[5%] w-[7%] rounded-full border border-slate-700"></span>
        <span class="absolute left-[5%] top-[80%] h-[6%] w-[35%] rounded bg-slate-800"></span>
        <span class="absolute left-[5%] top-[90%] h-[4%] w-[60%] rounded bg-slate-300"></span>
      </span>`,
    draw(ctx, { cfg, p, photo, logo }) {
      const user = bnIgUser(cfg);
      // Fondo con el degradado de Instagram
      ctx.fillStyle = bnIgGrad(ctx, 0, 0, BN_W, BN_H);
      ctx.fillRect(0, 0, BN_W, BN_H);
      ctx.fillStyle = 'rgba(255,255,255,.08)';
      ctx.beginPath(); ctx.arc(BN_W - 80, 90, 230, 0, Math.PI * 2); ctx.fill();

      // Arriba: logo de Instagram + "Síguenos en Instagram" + @usuario
      bnIgGlyph(ctx, 60, 50, 92, '#fff');
      ctx.fillStyle = '#fff'; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
      ctx.font = '600 30px Montserrat, Inter, sans-serif';
      ctx.fillText('Síguenos en Instagram', 180, 88);
      ctx.font = '800 44px Montserrat, Inter, sans-serif';
      ctx.fillText(bnFit(ctx, '@' + user, BN_W - 240), 180, 138);

      // Publicación (tarjeta blanca)
      const X = 50; const W = BN_W - 100; const Y = 186; const H = BN_H - Y - 46;
      ctx.save();
      ctx.shadowColor = 'rgba(40,0,60,.35)'; ctx.shadowBlur = 50; ctx.shadowOffsetY = 20;
      ctx.fillStyle = '#fff';
      bnRound(ctx, X, Y, W, H, 30); ctx.fill();
      ctx.restore();

      // Cabecera: foto de perfil con aro de colores, usuario, ubicación y "•••"
      const ay = Y + 62; const ax = X + 62;
      ctx.lineWidth = 6; ctx.strokeStyle = bnIgGrad(ctx, ax - 40, ay + 40, ax + 40, ay - 40);
      ctx.beginPath(); ctx.arc(ax, ay, 38, 0, Math.PI * 2); ctx.stroke();
      ctx.save();
      ctx.beginPath(); ctx.arc(ax, ay, 31, 0, Math.PI * 2); ctx.fillStyle = '#F1F2F4'; ctx.fill(); ctx.clip();
      if (logo) bnCover(ctx, logo, ax - 31, ay - 31, 62, 62);
      else {
        ctx.fillStyle = '#262626'; ctx.font = '800 30px Montserrat, Inter, sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(String(cfg.nombre || 'T').trim().charAt(0).toUpperCase(), ax, ay + 2);
      }
      ctx.restore();
      const place = locationLabel(cfg);
      ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = '#262626';
      ctx.font = '700 31px Montserrat, Inter, sans-serif';
      ctx.fillText(bnFit(ctx, user, W - 230), ax + 58, place ? ay - 4 : ay + 11);
      if (place) {
        ctx.font = '500 25px Montserrat, Inter, sans-serif'; ctx.fillStyle = '#5b5d64';
        ctx.fillText(bnFit(ctx, place, W - 230), ax + 58, ay + 30);
      }
      ctx.fillStyle = '#262626';
      [-14, 0, 14].forEach((d) => { ctx.beginPath(); ctx.arc(X + W - 52 + d, ay, 4.5, 0, Math.PI * 2); ctx.fill(); });

      // Foto
      const py = Y + 124; const ph = 700;
      ctx.save();
      ctx.beginPath(); ctx.rect(X, py, W, ph); ctx.clip();
      ctx.fillStyle = '#EFEFEF'; ctx.fillRect(X, py, W, ph);
      if (photo) bnCover(ctx, photo, X, py, W, ph);
      ctx.restore();
      const pct = discountPct(p);
      if (pct || p.estado === 'AGOTADO') {
        const tag = p.estado === 'AGOTADO' ? 'AGOTADO' : `-${pct}%`;
        ctx.font = '800 34px Montserrat, Inter, sans-serif';
        const tw = ctx.measureText(tag).width + 40;
        ctx.fillStyle = p.estado === 'AGOTADO' ? '#475569' : '#E11D48';
        bnRound(ctx, X + W - tw - 24, py + 24, tw, 58, 29); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(tag, X + W - 24 - tw / 2, py + 54);
        ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
      }

      // Íconos: me gusta (rojo), comentar, enviar y guardar
      const iy = py + ph + 26; const ix = X + 34;
      bnIcon(ctx, 'heart', ix, iy, 52, { stroke: '#ED4956', fill: '#ED4956', width: 1.4 });
      bnIcon(ctx, 'chat', ix + 82, iy + 1, 50, { stroke: '#262626', width: 1.8 });
      bnIcon(ctx, 'send', ix + 162, iy + 1, 50, { stroke: '#262626', width: 1.8 });
      bnIcon(ctx, 'bookmark', X + W - 84, iy + 1, 50, { stroke: '#262626', width: 1.8 });

      // Precio grande, texto de la publicación y contacto
      const tx = ix + 2; const tw = W - 72;
      ctx.fillStyle = '#262626';
      ctx.font = '800 60px Montserrat, Inter, sans-serif';
      const price = formatPEN(p.precio).replace(/\.00$/, '');
      ctx.fillText(price, tx, iy + 132);
      if (pct) {
        const w0 = ctx.measureText(price).width;
        ctx.font = '600 32px Montserrat, Inter, sans-serif'; ctx.fillStyle = '#8e8e8e';
        const old = formatPEN(p.precioAnterior).replace(/\.00$/, '');
        ctx.fillText(old, tx + w0 + 20, iy + 128);
        ctx.fillRect(tx + w0 + 20, iy + 116, ctx.measureText(old).width, 3);
      }
      ctx.font = '700 31px Montserrat, Inter, sans-serif'; ctx.fillStyle = '#262626';
      const uw = ctx.measureText(user).width;
      ctx.fillText(bnFit(ctx, user, tw * 0.45), tx, iy + 186);
      ctx.font = '500 31px Montserrat, Inter, sans-serif';
      ctx.fillText(bnFit(ctx, prodName(p), tw - Math.min(uw, tw * 0.45) - 14), tx + Math.min(uw, tw * 0.45) + 14, iy + 186);
      const phone = bnPhone(cfg);
      ctx.font = '600 29px Montserrat, Inter, sans-serif';
      if (phone) {
        bnIcon(ctx, 'phone', tx, iy + 212, 32, { stroke: '#16A34A', width: 2.2 });
        ctx.fillStyle = '#16A34A';
        ctx.fillText(`Pide por WhatsApp: ${phone}`, tx + 46, iy + 238);
      } else {
        ctx.fillStyle = '#00376B';
        ctx.fillText(bnFit(ctx, storeUrl(cfg.slug || activeAdminSlug).replace(/^https?:\/\//, ''), tw), tx, iy + 238);
      }
    }
  },
  {
    id: 'colgante',
    name: 'Marco colgante',
    desc: 'Como una publicación de redes colgada con ganchos, con tu logo y tu nombre arriba',
    thumb: `
      <span class="absolute inset-0 bg-gradient-to-b from-slate-100 to-slate-200"></span>
      <span class="absolute left-[30%] top-0 h-[14%] w-px bg-slate-700"></span><span class="absolute right-[30%] top-0 h-[14%] w-px bg-slate-700"></span>
      <span class="absolute inset-x-[16%] bottom-[8%] top-[15%] rounded-sm bg-white shadow-md">
        <span class="absolute inset-x-[10%] top-[6%] h-[6%] rounded bg-slate-200"></span>
        <span class="absolute inset-x-[10%] top-[17%] h-[52%] rounded-md bg-slate-300"></span>
        <span class="absolute left-[10%] top-[74%] h-[5%] w-[5%] rounded-full bg-rose-500"></span>
        <span class="absolute left-[10%] top-[84%] h-[5%] w-[40%] rounded bg-slate-800"></span>
      </span>`,
    draw(ctx, { cfg, p, photo, logo }) {
      // Fondo gris claro con una luz suave
      const bg = ctx.createLinearGradient(0, 0, 0, BN_H);
      bg.addColorStop(0, '#F1F2F4');
      bg.addColorStop(1, '#E1E3E7');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, BN_W, BN_H);
      const glow = ctx.createRadialGradient(BN_W * 0.3, BN_H * 0.25, 40, BN_W * 0.3, BN_H * 0.25, 700);
      glow.addColorStop(0, 'rgba(255,255,255,.75)');
      glow.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, BN_W, BN_H);

      const X = 150; const W = 780; const Y = 170; const H = 1140;
      // Hilos y ganchos
      [X + 105, X + W - 105].forEach((cx) => {
        ctx.strokeStyle = '#3a3b40';
        ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(cx, 0); ctx.lineTo(cx, Y - 58); ctx.stroke();
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(cx - 14, Y - 14); ctx.lineTo(cx - 6, Y - 58); ctx.lineTo(cx + 6, Y - 58); ctx.lineTo(cx + 14, Y - 14); ctx.stroke();
        ctx.beginPath(); ctx.arc(cx, Y - 62, 7, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = '#17181b';
        ctx.beginPath(); ctx.moveTo(cx - 34, Y + 26); ctx.lineTo(cx - 28, Y - 16); ctx.lineTo(cx + 28, Y - 16); ctx.lineTo(cx + 34, Y + 26); ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.18)';
        ctx.fillRect(cx - 26, Y - 12, 52, 5);
      });
      // Tarjeta blanca con sombra
      ctx.save();
      ctx.shadowColor = 'rgba(20,24,40,.22)';
      ctx.shadowBlur = 60;
      ctx.shadowOffsetY = 34;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(X, Y, W, H);
      ctx.restore();
      // Ganchos encima del borde del papel
      [X + 105, X + W - 105].forEach((cx) => {
        ctx.fillStyle = '#17181b';
        ctx.beginPath(); ctx.moveTo(cx - 34, Y + 26); ctx.lineTo(cx - 28, Y - 16); ctx.lineTo(cx + 28, Y - 16); ctx.lineTo(cx + 34, Y + 26); ctx.closePath(); ctx.fill();
      });

      // Cabecera: logo, nombre de la tienda y corazón
      const hy = Y + 78;
      const lx = X + 70;
      if (logo) {
        ctx.save();
        ctx.beginPath(); ctx.arc(lx + 30, hy, 32, 0, Math.PI * 2); ctx.clip();
        bnCover(ctx, logo, lx - 2, hy - 32, 64, 64);
        ctx.restore();
        ctx.strokeStyle = '#1f2024'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(lx + 30, hy, 33, 0, Math.PI * 2); ctx.stroke();
      } else {
        ctx.strokeStyle = '#1f2024'; ctx.lineWidth = 4;
        bnRound(ctx, lx, hy - 30, 60, 60, 16); ctx.stroke();
        ctx.fillStyle = '#1f2024';
        ctx.font = '800 32px Montserrat, Inter, sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(String(cfg.nombre || 'T').trim().charAt(0).toUpperCase(), lx + 30, hy + 2);
      }
      let fs = 64;
      ctx.font = `700 ${fs}px "Dancing Script", cursive`;
      while (fs > 34 && ctx.measureText(cfg.nombre || '').width > 470) { fs -= 2; ctx.font = `700 ${fs}px "Dancing Script", cursive`; }
      ctx.fillStyle = '#16171a';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(bnFit(ctx, cfg.nombre || '', 470), X + W / 2, hy + 2);
      bnIcon(ctx, 'heart', X + W - 118, hy - 24, 48, { width: 1.6 });
      ctx.fillStyle = '#ECEDF0';
      ctx.fillRect(X, Y + 152, W, 3);

      // Ventana de la foto (con sombra interior, como un recorte en el papel)
      const px = X + 70; const py = Y + 190; const pw = W - 140; const ph = 600; const pr = 34;
      ctx.save();
      bnRound(ctx, px, py, pw, ph, pr);
      ctx.clip();
      ctx.fillStyle = '#EDEEF1';
      ctx.fillRect(px, py, pw, ph);
      if (photo) bnCover(ctx, photo, px, py, pw, ph);
      else {
        ctx.fillStyle = '#9a9ca3';
        ctx.font = '600 30px Montserrat, sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('Sin foto', px + pw / 2, py + ph / 2);
      }
      ctx.shadowColor = 'rgba(0,0,0,.38)';
      ctx.shadowBlur = 34;
      ctx.shadowOffsetY = 12;
      ctx.beginPath();
      ctx.rect(px - 200, py - 200, pw + 400, ph + 400);
      bnRound(ctx, px, py, pw, ph, pr, true);
      ctx.fillStyle = '#fff';
      ctx.fill('evenodd');
      ctx.restore();
      ctx.fillStyle = '#ECEDF0';
      ctx.fillRect(X, py + ph + 36, W, 3);

      // Fila de íconos
      const iy = py + ph + 64;
      bnIcon(ctx, 'heart', px - 2, iy, 52, { stroke: '#E5333F', fill: '#E5333F', width: 1.4 });
      bnIcon(ctx, 'chat', px + 76, iy + 2, 48, { width: 1.7 });
      bnIcon(ctx, 'send', px + 150, iy + 2, 48, { width: 1.7 });
      ctx.fillStyle = '#9fa1a8';
      [-16, 0, 16].forEach((d) => { ctx.beginPath(); ctx.arc(X + W / 2 + d, iy + 26, 5, 0, Math.PI * 2); ctx.fill(); });
      bnIcon(ctx, 'heart', px + pw - 132, iy, 50, { width: 1.6 });
      bnIcon(ctx, 'bookmark', px + pw - 52, iy + 1, 50, { width: 1.7 });

      // Precio (donde van los "me gusta"), producto y datos de contacto
      ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = '#16171a';
      ctx.font = '800 54px Montserrat, Inter, sans-serif';
      const price = formatPEN(p.precio);
      ctx.fillText(price, px, iy + 128);
      if (Number(p.precioAnterior) > Number(p.precio)) {
        const pwid = ctx.measureText(price).width;
        ctx.font = '600 32px Montserrat, Inter, sans-serif';
        ctx.fillStyle = '#9a9ca3';
        const old = formatPEN(p.precioAnterior);
        const ox = px + pwid + 22;
        ctx.fillText(old, ox, iy + 126);
        ctx.fillRect(ox, iy + 114, ctx.measureText(old).width, 3);
      }
      ctx.fillStyle = '#2a2b30';
      ctx.font = '600 34px Montserrat, Inter, sans-serif';
      ctx.fillText(bnFit(ctx, prodName(p), pw), px, iy + 180);

      const phone = bnPhone(cfg);
      const place = locationLabel(cfg);
      let ix = px;
      const ly = iy + 232;
      ctx.font = '500 27px Montserrat, Inter, sans-serif';
      ctx.fillStyle = '#5b5d64';
      if (phone) {
        bnIcon(ctx, 'phone', ix, ly - 26, 30, { stroke: '#25A35A', width: 2 });
        ctx.fillText(phone, ix + 42, ly);
        ix += 42 + ctx.measureText(phone).width + 34;
      }
      if (place) {
        bnIcon(ctx, 'pin', ix, ly - 27, 30, { stroke: '#E5333F', width: 2 });
        ctx.fillText(bnFit(ctx, place, px + pw - ix - 42), ix + 42, ly);
      }
    }
  },
  {
    id: 'afiche',
    name: 'Afiche de color',
    desc: 'Fondo con el color de tu tienda, foto redonda grande, precio en una etiqueta y tus datos abajo',
    thumb: `
      <span class="absolute inset-0" style="background:var(--bn-p)"></span>
      <span class="absolute left-1/2 top-[7%] h-[8%] w-[8%] -translate-x-1/2 rounded-full bg-white/90"></span>
      <span class="absolute left-[30%] right-[30%] top-[18%] h-[3%] rounded bg-white/80"></span>
      <span class="absolute left-1/2 top-[26%] aspect-square w-[58%] -translate-x-1/2 rounded-full border-2 border-white bg-white/40"></span>
      <span class="absolute right-[14%] top-[58%] aspect-square w-[24%] rounded-full" style="background:var(--bn-a)"></span>
      <span class="absolute left-[20%] right-[20%] top-[79%] h-[4%] rounded bg-white/90"></span>
      <span class="absolute inset-x-[10%] bottom-[5%] h-[8%] rounded-full bg-white"></span>`,
    draw(ctx, { cfg, p, photo, logo }) {
      const C = bnColors(cfg);
      const cx = BN_W / 2;
      // Fondo del color de la tienda, con dos círculos suaves de decoración
      ctx.fillStyle = C.prim;
      ctx.fillRect(0, 0, BN_W, BN_H);
      const shade = ctx.createLinearGradient(0, 0, 0, BN_H);
      shade.addColorStop(0, 'rgba(255,255,255,.10)');
      shade.addColorStop(1, 'rgba(0,0,0,.18)');
      ctx.fillStyle = shade;
      ctx.fillRect(0, 0, BN_W, BN_H);
      ctx.fillStyle = C.onPrim === '#FFFFFF' ? 'rgba(255,255,255,.07)' : 'rgba(0,0,0,.05)';
      ctx.beginPath(); ctx.arc(-40, 260, 260, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(BN_W + 30, 1040, 300, 0, Math.PI * 2); ctx.fill();

      // Logo (o inicial) y nombre de la tienda
      const ly = 112;
      ctx.save();
      ctx.beginPath(); ctx.arc(cx, ly, 46, 0, Math.PI * 2);
      ctx.fillStyle = '#fff'; ctx.fill();
      if (logo) { ctx.clip(); bnCover(ctx, logo, cx - 46, ly - 46, 92, 92); }
      else {
        ctx.fillStyle = C.prim;
        ctx.font = '800 44px Montserrat, Inter, sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(String(cfg.nombre || 'T').trim().charAt(0).toUpperCase(), cx, ly + 3);
      }
      ctx.restore();
      ctx.fillStyle = C.onPrim;
      ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
      let fs = 42;
      const setName = () => { ctx.font = `800 ${fs}px Montserrat, Inter, sans-serif`; if ('letterSpacing' in ctx) ctx.letterSpacing = `${Math.round(fs * 0.14)}px`; };
      const name = String(cfg.nombre || '').toUpperCase();
      setName();
      while (fs > 26 && ctx.measureText(name).width > 900) { fs -= 2; setName(); }
      ctx.fillText(bnFit(ctx, name, 900), cx, 218);
      if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';

      // Foto redonda con aro blanco
      const py = 620; const r = 320;
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,.30)'; ctx.shadowBlur = 50; ctx.shadowOffsetY = 22;
      ctx.beginPath(); ctx.arc(cx, py, r + 14, 0, Math.PI * 2);
      ctx.fillStyle = '#fff'; ctx.fill();
      ctx.restore();
      ctx.save();
      ctx.beginPath(); ctx.arc(cx, py, r, 0, Math.PI * 2); ctx.clip();
      ctx.fillStyle = '#F1F2F4'; ctx.fillRect(cx - r, py - r, r * 2, r * 2);
      if (photo) bnCover(ctx, photo, cx - r, py - r, r * 2, r * 2);
      ctx.restore();

      // Etiqueta redonda del precio
      const bx = cx + 250; const by = py + 230; const br = 128;
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,.28)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 12;
      ctx.beginPath(); ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fillStyle = C.acc; ctx.fill();
      ctx.restore();
      ctx.strokeStyle = C.onAcc === '#FFFFFF' ? 'rgba(255,255,255,.55)' : 'rgba(0,0,0,.18)';
      ctx.lineWidth = 3; ctx.setLineDash([6, 8]);
      ctx.beginPath(); ctx.arc(bx, by, br - 14, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      const amount = formatPEN(p.precio).replace(/^S\/\s*/, '');
      const hasOld = Number(p.precioAnterior) > Number(p.precio);
      ctx.fillStyle = C.onAcc;
      ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
      ctx.font = '700 30px Montserrat, Inter, sans-serif';
      ctx.fillText('S/', bx, by - (hasOld ? 40 : 30));
      let ps = 72;
      ctx.font = `800 ${ps}px Montserrat, Inter, sans-serif`;
      while (ps > 36 && ctx.measureText(amount).width > 196) { ps -= 2; ctx.font = `800 ${ps}px Montserrat, Inter, sans-serif`; }
      ctx.fillText(amount, bx, by + (hasOld ? 26 : 34));
      if (hasOld) {
        ctx.font = '600 26px Montserrat, Inter, sans-serif';
        const old = formatPEN(p.precioAnterior);
        const ow = ctx.measureText(old).width;
        ctx.globalAlpha = 0.8;
        ctx.fillText(old, bx, by + 70);
        ctx.fillRect(bx - ow / 2, by + 60, ow, 3);
        ctx.globalAlpha = 1;
      }

      // Nombre del producto (hasta 2 renglones)
      ctx.fillStyle = C.onPrim;
      ctx.font = '800 58px Montserrat, Inter, sans-serif';
      const lines = bnWrap(ctx, prodName(p), 900, 2);
      const ny = lines.length > 1 ? 1050 : 1080;
      lines.forEach((l, i) => ctx.fillText(l, cx, ny + i * 66));

      // Franja blanca con WhatsApp y distrito
      const phone = bnPhone(cfg);
      const place = locationLabel(cfg);
      const fy = 1180; const fh = 104;
      ctx.fillStyle = '#fff';
      bnRound(ctx, 80, fy, BN_W - 160, fh, fh / 2); ctx.fill();
      ctx.font = '700 32px Montserrat, Inter, sans-serif';
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      const parts = [];
      if (phone) parts.push({ icon: 'phone', color: '#25A35A', text: phone });
      if (place) parts.push({ icon: 'pin', color: '#E5333F', text: place });
      if (!parts.length) parts.push({ icon: null, text: `cataloko.net.pe/${activeAdminSlug || ''}` });
      const gap = 56; const maxW = BN_W - 240;
      let widths = parts.map((t) => (t.icon ? 50 : 0) + ctx.measureText(t.text).width);
      let total = widths.reduce((a, b) => a + b, 0) + gap * (parts.length - 1);
      if (total > maxW && parts.length > 1) {
        // Si no entra, se acorta el lugar
        const room = maxW - widths[0] - gap - 50;
        parts[1].text = bnFit(ctx, parts[1].text, room);
        widths = parts.map((t) => (t.icon ? 50 : 0) + ctx.measureText(t.text).width);
        total = widths.reduce((a, b) => a + b, 0) + gap * (parts.length - 1);
      }
      let x = cx - Math.min(total, maxW) / 2;
      const my = fy + fh / 2;
      parts.forEach((t, i) => {
        if (i) {
          ctx.fillStyle = '#D4D6DB';
          ctx.fillRect(x - gap / 2 - 1, my - 22, 2, 44);
        }
        if (t.icon) { bnIcon(ctx, t.icon, x, my - 19, 38, { stroke: t.color, width: 2.2 }); x += 50; }
        ctx.fillStyle = '#1f2024';
        ctx.fillText(bnFit(ctx, t.text, maxW), x, my + 2);
        x += ctx.measureText(t.text).width + gap;
      });
    }
  }
];

/* -------- Carga de imágenes y fuentes -------- */
const bnImgCache = new Map();
function bnLoad(url) {
  if (!url) return Promise.resolve(null);
  if (!bnImgCache.has(url)) {
    bnImgCache.set(url, new Promise((resolve) => {
      const im = new Image();
      im.decoding = 'async';
      im.onload = () => resolve(im);
      im.onerror = () => resolve(null);
      im.src = url;
    }));
  }
  return bnImgCache.get(url);
}

let bnFonts = null;
function bnFontsReady() {
  if (!bnFonts) {
    bnFonts = document.fonts
      ? Promise.all(['700 60px "Dancing Script"', '800 50px Montserrat', '600 30px Montserrat', '500 27px Montserrat'].map((f) => document.fonts.load(f))).catch(() => null)
      : Promise.resolve();
  }
  return bnFonts;
}

async function bnRender(tpl, cfg, p) {
  await bnFontsReady();
  const [photo, logo] = await Promise.all([
    bnLoad(p.imagenes && p.imagenes[0] ? imgUrl(p.imagenes[0], 1200) : ''),
    bnLoad(cfg.logoUrl ? imgUrl(cfg.logoUrl, 160) : '')
  ]);
  const c = document.createElement('canvas');
  c.width = BN_W;
  c.height = BN_H;
  tpl.draw(c.getContext('2d'), { cfg, p, photo, logo });
  return new Promise((resolve) => c.toBlob((b) => resolve(b), 'image/png'));
}

/* -------- Todo en una imagen: varios productos con precios, WhatsApp, dirección y horario -------- */
const BN_LOOKS = [
  { id: 'color', name: 'Color de tu tienda', thumb: (C) => `background:${C.prim}` },
  { id: 'claro', name: 'Claro', thumb: () => 'background:#F5F1EA' },
  { id: 'oscuro', name: 'Oscuro', thumb: () => 'background:#17181C' }
];

/** "Lun a Sáb · 9 a. m. a 6 p. m." (vacío si la tienda no muestra horario). */
function bnHorario(cfg) {
  if (typeof storeHorario !== 'function') return '';
  const h = storeHorario(cfg);
  if (!h.activo) return '';
  const abiertos = h.dias.map((d, i) => ({ ...d, i })).filter((d) => !d.cerrado);
  if (!abiertos.length) return '';
  const corto = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
  const seguidos = abiertos.every((d, k) => !k || d.i === abiertos[k - 1].i + 1);
  let dias = abiertos.length === 7 ? 'Todos los días'
    : seguidos && abiertos.length > 2 ? `${corto[abiertos[0].i]} a ${corto[abiertos[abiertos.length - 1].i]}`
      : abiertos.map((d) => corto[d.i]).join(', ');
  const mismo = abiertos.every((d) => d.abre === abiertos[0].abre && d.cierra === abiertos[0].cierra);
  return mismo ? `${dias} · ${fmtHora(abiertos[0].abre)} a ${fmtHora(abiertos[0].cierra)}` : dias;
}

function bnDireccion(cfg) {
  const u = storeLocation(cfg);
  const lugar = locationLabel(cfg);
  return [u.direccion, lugar].filter(Boolean).join(' · ');
}

function bnLayout(n) {
  const cols = n <= 2 ? Math.max(1, n) : n === 4 ? 2 : 3;
  const rows = Math.ceil(n / cols);
  const pad = 48;
  const gap = cols >= 3 ? 22 : 28;
  const cardW = (BN_W - pad * 2 - gap * (cols - 1)) / cols;
  const photoH = cols === 1 ? 700 : cols === 2 ? Math.round(cardW * 0.92) : Math.round(cardW);
  const nameFS = cols >= 3 ? 27 : cols === 2 ? 33 : 40;
  const priceFS = cols >= 3 ? 42 : cols === 2 ? 54 : 66;
  const textH = Math.round(nameFS * 1.22 * 2 + priceFS + 52);
  return { cols, rows, pad, gap, cardW, photoH, nameFS, priceFS, cardH: photoH + textH };
}

const BN_HEAD = 330;

/** Renglones del pie (dirección, horario; si no hay ninguno, el enlace de la tienda). */
function bnFootRows(cfg) {
  const rows = [['pin', bnDireccion(cfg)], ['clock', bnHorario(cfg)]].filter((x) => x[1]);
  if (!rows.length) rows.push(['link', storeUrl(cfg.slug || activeAdminSlug).replace(/^https?:\/\//, '')]);
  return rows;
}
const bnFootCard = (cfg) => 26 + 112 + 30 + bnFootRows(cfg).length * 48 + 6;
const bnFootH = (cfg) => 24 + bnFootCard(cfg) + 64;

function bnComboHeight(n, cfg) {
  const L = bnLayout(n);
  const grid = L.rows * L.cardH + (L.rows - 1) * L.gap;
  return Math.max(BN_H, BN_HEAD + grid + 40 + bnFootH(cfg));
}

function bnDrawCombo(ctx, { cfg, items, logo, look, title, H }) {
  const C = bnColors(cfg);
  const T = look === 'claro'
    ? { bg1: '#FBF8F3', bg2: '#EFE8DC', text: '#16171a', soft: 'rgba(22,23,26,.62)', deco: 'rgba(0,0,0,.035)' }
    : look === 'oscuro'
      ? { bg1: '#22242A', bg2: '#121317', text: '#FFFFFF', soft: 'rgba(255,255,255,.72)', deco: 'rgba(255,255,255,.04)' }
      : { bg1: C.prim, bg2: C.prim, text: C.onPrim, soft: C.onPrim === '#FFFFFF' ? 'rgba(255,255,255,.8)' : 'rgba(22,23,26,.7)', deco: C.onPrim === '#FFFFFF' ? 'rgba(255,255,255,.07)' : 'rgba(0,0,0,.05)' };
  // Color del precio sobre tarjeta blanca: el de la tienda si se lee bien, si no, casi negro
  const priceColor = luminance(hexToRgb(C.prim)) < 0.45 ? C.prim : '#16171a';
  const cx = BN_W / 2;

  // Fondo
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, T.bg1);
  bg.addColorStop(1, T.bg2);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, BN_W, H);
  if (look === 'color') {
    const sh = ctx.createLinearGradient(0, 0, 0, H);
    sh.addColorStop(0, 'rgba(255,255,255,.10)');
    sh.addColorStop(1, 'rgba(0,0,0,.20)');
    ctx.fillStyle = sh;
    ctx.fillRect(0, 0, BN_W, H);
  }
  ctx.fillStyle = T.deco;
  ctx.beginPath(); ctx.arc(-60, 180, 280, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(BN_W + 40, H * 0.55, 320, 0, Math.PI * 2); ctx.fill();

  // Encabezado: logo + nombre + título en etiqueta
  const ly = 92;
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, ly, 58, 0, Math.PI * 2);
  ctx.fillStyle = '#fff'; ctx.fill();
  ctx.lineWidth = 4; ctx.strokeStyle = look === 'claro' ? 'rgba(0,0,0,.08)' : 'rgba(255,255,255,.5)'; ctx.stroke();
  if (logo) { ctx.clip(); bnCover(ctx, logo, cx - 58, ly - 58, 116, 116); }
  else {
    ctx.fillStyle = C.prim;
    ctx.font = '800 54px Montserrat, Inter, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(String(cfg.nombre || 'T').trim().charAt(0).toUpperCase(), cx, ly + 3);
  }
  ctx.restore();
  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = T.text;
  ctx.font = '800 54px Montserrat, Inter, sans-serif';
  ctx.fillText(bnFit(ctx, cfg.nombre || 'Mi tienda', BN_W - 120), cx, 212);
  const t = String(title || '').trim() || '¡Haz tu pedido hoy!';
  ctx.font = '700 32px Montserrat, Inter, sans-serif';
  const tt = bnFit(ctx, t.toUpperCase(), BN_W - 220);
  const tw = ctx.measureText(tt).width + 64;
  ctx.fillStyle = look === 'color' ? C.acc : C.prim;
  bnRound(ctx, cx - tw / 2, 236, tw, 58, 29); ctx.fill();
  ctx.fillStyle = look === 'color' ? C.onAcc : C.onPrim;
  ctx.fillText(tt, cx, 276);

  // Tarjetas de productos
  const L = bnLayout(items.length);
  const gridH = L.rows * L.cardH + (L.rows - 1) * L.gap;
  const top = BN_HEAD + Math.max(0, (H - BN_HEAD - bnFootH(cfg) - 40 - gridH) / 2);
  items.forEach(({ p, photo }, i) => {
    const r = Math.floor(i / L.cols);
    const inRow = Math.min(L.cols, items.length - r * L.cols);
    const offset = (L.cols - inRow) * (L.cardW + L.gap) / 2; // última fila incompleta, centrada
    const x = L.pad + offset + (i % L.cols) * (L.cardW + L.gap);
    const y = top + r * (L.cardH + L.gap);
    const rad = L.cols >= 3 ? 22 : 28;
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,.18)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 8;
    ctx.fillStyle = '#fff';
    bnRound(ctx, x, y, L.cardW, L.cardH, rad); ctx.fill();
    ctx.restore();
    // Foto
    ctx.save();
    bnRound(ctx, x, y, L.cardW, L.cardH, rad); ctx.clip();
    if (photo) bnCover(ctx, photo, x, y, L.cardW, L.photoH);
    else { ctx.fillStyle = '#EEF0F3'; ctx.fillRect(x, y, L.cardW, L.photoH); }
    ctx.restore();
    const pct = discountPct(p);
    const agotado = p.estado === 'AGOTADO';
    if (agotado) {
      ctx.save();
      bnRound(ctx, x, y, L.cardW, L.cardH, rad); ctx.clip();
      ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.fillRect(x, y, L.cardW, L.photoH);
      ctx.restore();
    }
    const tag = agotado ? 'AGOTADO' : pct ? `-${pct}%` : '';
    if (tag) {
      ctx.font = `800 ${L.cols >= 3 ? 24 : 30}px Montserrat, Inter, sans-serif`;
      const w = ctx.measureText(tag).width + 30;
      ctx.fillStyle = agotado ? '#475569' : '#E11D48';
      bnRound(ctx, x + 14, y + 14, w, L.cols >= 3 ? 42 : 50, 21); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillText(tag, x + 29, y + 14 + (L.cols >= 3 ? 22 : 26));
    }
    // Nombre (2 renglones) y precio grande
    const ix = x + 20;
    const iw = L.cardW - 40;
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#1f2024';
    ctx.font = `600 ${L.nameFS}px Montserrat, Inter, sans-serif`;
    const lines = bnWrap(ctx, prodName(p), iw, 2);
    lines.forEach((ln, k) => ctx.fillText(ln, ix, y + L.photoH + 18 + L.nameFS * (k + 1) * 1.18));
    const py = y + L.cardH - 24;
    ctx.fillStyle = priceColor;
    ctx.font = `800 ${L.priceFS}px Montserrat, Inter, sans-serif`;
    const price = formatPEN(p.precio).replace(/\.00$/, '');
    ctx.fillText(bnFit(ctx, price, iw), ix, py);
    if (pct) {
      const pw = ctx.measureText(price).width;
      ctx.font = `500 ${Math.round(L.priceFS * 0.5)}px Montserrat, Inter, sans-serif`;
      const old = formatPEN(p.precioAnterior).replace(/\.00$/, '');
      const ow = ctx.measureText(old).width;
      if (pw + 14 + ow <= iw) {
        ctx.fillStyle = '#94a3b8';
        ctx.fillText(old, ix + pw + 14, py);
        ctx.fillRect(ix + pw + 14, py - L.priceFS * 0.18, ow, 3);
      }
    }
  });

  // Pie: WhatsApp grande, dirección, horario y enlace
  const fy = H - bnFootH(cfg) + 24;
  const fx = 48;
  const fw = BN_W - 96;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,.18)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 8;
  ctx.fillStyle = '#fff';
  bnRound(ctx, fx, fy, fw, bnFootCard(cfg), 34); ctx.fill();
  ctx.restore();
  const tel = bnPhone(cfg);
  // Botón verde de WhatsApp
  const by = fy + 26;
  ctx.fillStyle = '#16A34A';
  bnRound(ctx, fx + 26, by, fw - 52, 112, 56); ctx.fill();
  bnIcon(ctx, 'phone', fx + 62, by + 32, 48, { stroke: '#fff', width: 2.2 });
  ctx.fillStyle = '#fff'; ctx.textAlign = 'left';
  ctx.font = '600 26px Montserrat, Inter, sans-serif';
  ctx.fillText(tel ? 'Pedidos por WhatsApp' : 'Haz tu pedido en', fx + 134, by + 44);
  ctx.font = `800 ${tel ? 50 : 34}px Montserrat, Inter, sans-serif`;
  ctx.fillText(bnFit(ctx, tel || storeUrl(cfg.slug || activeAdminSlug).replace(/^https?:\/\//, ''), fw - 190), fx + 134, by + 94);
  // Dirección y horario
  let ry = by + 112 + 52;
  const rows = bnFootRows(cfg);
  ctx.font = '600 28px Montserrat, Inter, sans-serif';
  rows.slice(0, 2).forEach(([ic, txt]) => {
    bnIcon(ctx, ic, fx + 40, ry - 27, 34, { stroke: priceColor, width: 2.2 });
    ctx.fillStyle = '#334155';
    ctx.fillText(bnFit(ctx, txt, fw - 120), fx + 90, ry);
    ry += 48;
  });
  // Enlace a la tienda, discreto, debajo de la tarjeta
  ctx.textAlign = 'center';
  ctx.fillStyle = T.soft;
  ctx.font = '600 24px Montserrat, Inter, sans-serif';
  ctx.fillText(`Mira todo el catálogo: ${storeUrl(cfg.slug || activeAdminSlug).replace(/^https?:\/\//, '')}`, cx, H - 26);
}

async function bnRenderCombo(cfg, list, look, title) {
  await bnFontsReady();
  const [logo, ...photos] = await Promise.all([
    bnLoad(cfg.logoUrl ? imgUrl(cfg.logoUrl, 200) : ''),
    ...list.map((p) => bnLoad(p.imagenes && p.imagenes[0] ? imgUrl(p.imagenes[0], list.length > 2 ? 600 : 1000) : ''))
  ]);
  const H = bnComboHeight(list.length, cfg);
  const c = document.createElement('canvas');
  c.width = BN_W;
  c.height = H;
  bnDrawCombo(c.getContext('2d'), { cfg, items: list.map((p, i) => ({ p, photo: photos[i] })), logo, look, title, H });
  return new Promise((resolve) => c.toBlob((b) => resolve(b), 'image/jpeg', 0.92));
}

/* -------- Panel -------- */
function bnProducts() { return (adminStoreData && adminStoreData.productos) || []; }
function bnSelected() {
  const ids = bnSel[activeAdminSlug] || [];
  const all = bnProducts();
  return ids.map((id) => all.find((p) => p.id === id)).filter(Boolean);
}

function renderBannersPanel() {
  const box = $('panelStoreBanners');
  if (!box || !adminStoreData) return;
  if (!bnSel[activeAdminSlug]) {
    // Al entrar por primera vez se proponen los destacados (o los primeros 3)
    const all = bnProducts().filter((p) => p.estado !== 'AGOTADO');
    const star = all.filter((p) => p.destacado);
    bnSel[activeAdminSlug] = (star.length ? star : all).slice(0, 6).map((p) => p.id);
  }
  const cfg = adminStoreData.config || {};
  const falta = [!cfg.whatsapp && 'tu WhatsApp', !bnDireccion(cfg) && 'tu dirección'].filter(Boolean);
  const modeBtn = (id, icon, t, d) => `
    <button type="button" onclick="bnPickMode('${id}')" aria-pressed="${bnMode === id}"
      class="flex items-start gap-3 rounded-xl border-2 p-3 text-left transition ${bnMode === id ? 'border-primary bg-primary/5' : 'border-slate-200 hover:border-slate-300'}">
      <i data-lucide="${icon}" class="mt-0.5 h-5 w-5 shrink-0 text-slate-700"></i>
      <span><span class="block text-sm font-bold text-slate-900">${t}</span><span class="block text-xs text-slate-500">${d}</span></span>
    </button>`;
  box.innerHTML = `
    <div class="mb-4">
      <h2 class="text-lg font-bold text-slate-900">Banners para enviar</h2>
      <p class="text-xs text-slate-500">Elige tus productos y te armamos una imagen con fotos, precios, tu WhatsApp, dirección y horario. Envíala a tus grupos o súbela a tus estados.</p>
    </div>
    ${falta.length ? `<p class="mb-4 flex flex-wrap items-center gap-2 rounded-xl bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900"><i data-lucide="info" class="h-4 w-4"></i>Para que salga en el banner, agrega ${esc(falta.join(' y '))}. <button type="button" onclick="goPanelPart('data','tienda')" class="font-bold underline underline-offset-2">Completar</button></p>` : ''}
    <div class="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
      <div class="space-y-5">
        <section class="card p-4">
          <h3 class="text-sm font-bold text-slate-900">1. ¿Cómo lo quieres?</h3>
          <div class="mt-3 grid gap-2">
            ${modeBtn('uno', 'layout-grid', 'Todos en una sola imagen', 'Ideal para grupos de WhatsApp y estados (hasta 12 productos).')}
            ${modeBtn('cada', 'images', 'Uno por uno (estilo Instagram)', 'Una imagen por producto, como un post de Instagram, para publicar o subir a estados.')}
          </div>
        </section>
        <section class="card p-4">
          <h3 class="text-sm font-bold text-slate-900">2. Diseño</h3>
          <div id="bnTpls" class="mt-3 grid grid-cols-2 gap-2"></div>
          <label id="bnTitleRow" class="mt-3 block ${bnMode === 'uno' ? '' : 'hidden'}"><span class="label">Frase de arriba</span>
            <input id="bnTitle" maxlength="40" class="input" placeholder="¡Haz tu pedido hoy!" value="${esc(bnTitle)}" oninput="bnTitle = this.value; clearTimeout(bnTimer); bnTimer = setTimeout(bnOutRender, 400)">
          </label>
        </section>
        <section class="card p-4">
          <div class="flex items-center justify-between gap-2">
            <h3 class="text-sm font-bold text-slate-900">3. Productos <span id="bnCount" class="text-xs font-semibold text-slate-400"></span></h3>
            <button type="button" onclick="bnClear()" class="text-xs font-semibold text-slate-500 underline underline-offset-4 hover:text-slate-900">Quitar todos</button>
          </div>
          <input id="bnSearch" type="search" placeholder="Buscar producto…" value="${esc(bnQuery)}" oninput="bnQuery = this.value; bnListRender()" class="input mt-3">
          <ul id="bnList" class="mt-3 max-h-[26rem] space-y-1 overflow-y-auto pr-1"></ul>
        </section>
      </div>
      <section class="card p-4 lg:sticky lg:top-36">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h3 class="text-sm font-bold text-slate-900">4. Tu banner</h3>
          <button type="button" id="bnAll" onclick="bnDownloadAll()" class="btn-dark px-4 py-2 text-xs"><i data-lucide="download" class="h-4 w-4"></i>Descargar todos</button>
        </div>
        <div id="bnOut" class="mt-4 grid grid-cols-2 gap-3"></div>
      </section>
    </div>`;
  bnTplsRender();
  bnListRender();
  bnOutRender();
  refreshIcons();
}

function bnTplsRender() {
  const box = $('bnTpls');
  if (!box) return;
  if (bnMode === 'uno') {
    const C = bnColors(adminStoreData.config || {});
    box.className = 'mt-3 grid grid-cols-3 gap-2';
    box.innerHTML = BN_LOOKS.map((l) => `
      <button type="button" onclick="bnPickLook('${l.id}')" aria-pressed="${l.id === bnLook}"
        class="rounded-xl border-2 p-1.5 text-center transition ${l.id === bnLook ? 'border-primary bg-primary/5' : 'border-slate-200 hover:border-slate-300'}">
        <span class="relative block aspect-[4/5] w-full overflow-hidden rounded-lg" style="${esc(l.thumb(C))}" aria-hidden="true">
          <span class="absolute left-1/2 top-[7%] h-[10%] w-[18%] -translate-x-1/2 rounded-full bg-white"></span>
          <span class="absolute inset-x-[10%] top-[24%] grid grid-cols-2 gap-[6%]"><span class="aspect-[3/4] rounded bg-white"></span><span class="aspect-[3/4] rounded bg-white"></span></span>
          <span class="absolute inset-x-[10%] bottom-[7%] h-[14%] rounded bg-white"><span class="absolute inset-x-[10%] top-[22%] h-[40%] rounded-full bg-green-600"></span></span>
        </span>
        <span class="mt-1.5 block text-[11px] font-bold leading-tight text-slate-900">${esc(l.name)}</span>
      </button>`).join('');
    return;
  }
  box.className = 'mt-3 grid grid-cols-2 gap-2';
  box.innerHTML = BANNER_TPLS.map((t) => `
    <button type="button" onclick="bnPickTpl('${t.id}')" aria-pressed="${t.id === bnTpl}" title="${esc(t.desc)}"
      class="rounded-xl border-2 p-2 text-left transition ${t.id === bnTpl ? 'border-primary bg-primary/5' : 'border-slate-200 hover:border-slate-300'}">
      <span class="relative mx-auto block aspect-[4/5] w-full overflow-hidden rounded-lg" style="--bn-p:${esc(bnColors(adminStoreData.config || {}).prim)};--bn-a:${esc(bnColors(adminStoreData.config || {}).acc)}" aria-hidden="true">
        ${t.thumb}
      </span>
      <span class="mt-2 block text-xs font-bold text-slate-900">${esc(t.name)}</span>
    </button>`).join('') + `
    <div class="flex items-center justify-center rounded-xl border-2 border-dashed border-slate-200 p-2 text-center text-[11px] font-semibold text-slate-400">Pronto más diseños</div>`;
}

function bnMax() { return bnMode === 'uno' ? BN_MAX_UNO : BN_MAX; }

function bnPickMode(id) {
  bnMode = id;
  const sel = bnSel[activeAdminSlug] || [];
  if (sel.length > bnMax()) {
    bnSel[activeAdminSlug] = sel.slice(0, bnMax());
    showToast(`En una sola imagen entran hasta ${bnMax()} productos: dejamos los primeros ${bnMax()}.`, 'info');
  }
  renderBannersPanel();
}

function bnPickLook(id) {
  bnLook = id;
  bnTplsRender();
  bnOutRender();
}

function bnPickTpl(id) {
  bnTpl = id;
  bnTplsRender();
  bnOutRender();
}

function bnListRender() {
  const ul = $('bnList');
  if (!ul) return;
  const sel = bnSel[activeAdminSlug] || [];
  const q = bnQuery.trim().toLowerCase();
  const list = bnProducts().filter((p) => !q || prodName(p).toLowerCase().includes(q));
  $('bnCount').textContent = `(${sel.length} de ${bnMax()})`;
  ul.innerHTML = list.length ? list.map((p) => {
    const on = sel.includes(p.id);
    const img = p.imagenes && p.imagenes[0] ? imgUrl(p.imagenes[0], 120) : '';
    return `
    <li>
      <label class="flex cursor-pointer items-center gap-3 rounded-xl px-2 py-1.5 transition ${on ? 'bg-primary/5' : 'hover:bg-slate-50'}">
        <input type="checkbox" ${on ? 'checked' : ''} onchange="bnToggle(${jsArg(p.id)}, this.checked)" class="h-4 w-4 shrink-0 accent-[rgb(var(--primary))]">
        <span class="h-10 w-10 shrink-0 overflow-hidden rounded-lg bg-slate-100">${img ? `<img src="${esc(img)}" alt="" class="h-full w-full object-cover" loading="lazy">` : ''}</span>
        <span class="min-w-0 flex-1">
          <span class="block truncate text-sm font-semibold text-slate-800">${esc(prodName(p))}</span>
          <span class="block text-xs text-slate-500">${formatPEN(p.precio)}${p.estado === 'AGOTADO' ? ' · Agotado' : ''}</span>
        </span>
      </label>
    </li>`;
  }).join('') : '<li class="px-2 py-6 text-center text-sm text-slate-400">No hay productos con ese nombre.</li>';
}

function bnToggle(id, on) {
  let sel = bnSel[activeAdminSlug] || [];
  if (on && !sel.includes(id)) {
    if (sel.length >= bnMax()) { showToast(bnMode === 'uno' ? `En una sola imagen entran hasta ${bnMax()} productos.` : `Puedes elegir hasta ${bnMax()} productos a la vez.`, 'error'); bnListRender(); return; }
    sel = [...sel, id];
  }
  if (!on) sel = sel.filter((x) => x !== id);
  bnSel[activeAdminSlug] = sel;
  bnListRender();
  clearTimeout(bnTimer);
  bnTimer = setTimeout(bnOutRender, 250);
}

function bnClear() {
  bnSel[activeAdminSlug] = [];
  bnListRender();
  bnOutRender();
}

async function bnOutRender() {
  const out = $('bnOut');
  if (!out) return;
  const run = ++bnRun;
  const tpl = BANNER_TPLS.find((t) => t.id === bnTpl) || BANNER_TPLS[0];
  const cfg = adminStoreData.config || {};
  const list = bnSelected();
  bnUrls.forEach((u) => URL.revokeObjectURL(u));
  bnUrls = [];
  $('bnAll').hidden = bnMode === 'uno' || list.length < 2;
  if (!list.length) {
    out.innerHTML = '<p class="col-span-full rounded-xl bg-slate-50 px-4 py-10 text-center text-sm text-slate-500">Marca uno o más productos para crear tu banner.</p>';
    return;
  }
  if (bnMode === 'uno') {
    out.className = 'mt-4';
    out.innerHTML = `
      <div class="mx-auto max-w-md">
        <div id="bnUnoImg" class="aspect-[4/5] w-full animate-pulse rounded-xl bg-slate-100"></div>
        <div class="mt-3 grid grid-cols-2 gap-2">
          <button type="button" class="btn-whatsapp justify-center px-3 py-2.5 text-sm" onclick="bnShare(0)"><i data-lucide="share-2" class="h-4 w-4"></i>Compartir</button>
          <button type="button" class="btn-soft justify-center px-3 py-2.5 text-sm" onclick="bnDownload(0)"><i data-lucide="download" class="h-4 w-4"></i>Descargar</button>
        </div>
        <p class="mt-2 text-center text-[11px] text-slate-500">En el celular, “Compartir” te deja enviarla directo a WhatsApp.</p>
      </div>`;
    refreshIcons();
    const blob = await bnRenderCombo(adminStoreData.config || {}, list, bnLook, bnTitle);
    if (run !== bnRun) return;
    const url = blob ? URL.createObjectURL(blob) : '';
    bnUrls[0] = url;
    const ph = $('bnUnoImg');
    if (ph && url) ph.outerHTML = `<img id="bnUnoImg" src="${url}" alt="Banner con ${list.length} productos" class="w-full rounded-xl border border-slate-200 bg-white shadow-sm">`;
    return;
  }
  out.className = 'mt-4 grid grid-cols-2 gap-3';
  out.innerHTML = list.map((p, i) => `
    <figure class="m-0" data-i="${i}">
      <div class="aspect-[4/5] w-full animate-pulse overflow-hidden rounded-xl bg-slate-100"></div>
      <figcaption class="mt-2">
        <p class="truncate text-xs font-semibold text-slate-700">${esc(prodName(p))}</p>
        <div class="mt-1.5 flex gap-1.5">
          <button type="button" class="btn-soft shrink-0 px-2.5 py-1.5 text-xs" onclick="bnShare(${i})" aria-label="Compartir ${esc(prodName(p))}"><i data-lucide="share-2" class="h-4 w-4"></i></button>
          <button type="button" class="btn-primary min-w-0 flex-1 justify-center px-2 py-1.5 text-xs" onclick="bnDownload(${i})"><i data-lucide="download" class="h-4 w-4"></i>Descargar</button>
        </div>
      </figcaption>
    </figure>`).join('');
  refreshIcons();
  for (let i = 0; i < list.length; i++) {
    const blob = await bnRender(tpl, cfg, list[i]);
    if (run !== bnRun) return; // se cambió la selección mientras se dibujaba
    const url = blob ? URL.createObjectURL(blob) : '';
    bnUrls[i] = url;
    const fig = out.querySelector(`figure[data-i="${i}"] > div`);
    if (fig && url) fig.outerHTML = `<img src="${url}" alt="Banner de ${esc(prodName(list[i]))}" class="aspect-[4/5] w-full rounded-xl border border-slate-200 bg-white object-cover shadow-sm">`;
  }
}

function bnFileName(i) {
  if (bnMode === 'uno') return `${(typeof slugify === 'function' ? slugify(activeAdminSlug) : '') || 'tienda'}-banner.jpg`;
  const p = bnSelected()[i];
  const base = typeof slugify === 'function' ? slugify(`${activeAdminSlug}-${p ? prodName(p) : 'banner'}`) : 'banner';
  return `${base || 'banner'}.png`;
}

function bnDownload(i) {
  const url = bnUrls[i];
  if (!url) { showToast('El banner aún se está preparando.', 'info'); return; }
  const a = document.createElement('a');
  a.href = url;
  a.download = bnFileName(i);
  document.body.appendChild(a);
  a.click();
  a.remove();
}

async function bnDownloadAll() {
  for (let i = 0; i < bnSelected().length; i++) {
    bnDownload(i);
    await new Promise((r) => setTimeout(r, 400));
  }
}

async function bnShare(i) {
  const url = bnUrls[i];
  if (!url) { showToast('El banner aún se está preparando.', 'info'); return; }
  try {
    const blob = await (await fetch(url)).blob();
    const file = new File([blob], bnFileName(i), { type: blob.type || 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file] });
      return;
    }
  } catch (e) {
    if (e && e.name === 'AbortError') return;
  }
  // Computadoras sin "compartir": se descarga
  bnDownload(i);
  showToast('Se descargó la imagen para que la compartas.', 'info');
}
