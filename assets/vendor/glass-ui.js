/*! glass-ui (https://github.com/tonyjhonfernandez-cell/glass-ui) — copia fija de la versión 1892bb9.
    No editar aquí: actualizar copiando de nuevo desde el repositorio glass-ui. */
/**
 * Glass UI — Librería modular de Web Components (Vanilla JS + Shadow DOM)
 * Componentes incluidos:
 *  - <glass-toggle>
 *  - <glass-hold-btn>
 */
(() => {
  // Audio táctil sutil (Web Audio API, sin archivos externos)
  let audioCtx = null;
  function playTick(freq = 520, duration = 0.035, gainVal = 0.04) {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      if (!audioCtx) audioCtx = new Ctx();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.65, audioCtx.currentTime + duration);
      gain.gain.setValueAtTime(gainVal, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + duration);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + duration);
    } catch (_) {}
  }

  /* =========================================================================
   * 1. <glass-toggle> — Interruptor ON/OFF Premium Glass
   * Atributos: checked, label-on="ON", label-off="OFF", disabled
   * Evento: "toggle" -> e.detail = { checked: boolean }
   * ========================================================================= */
  class GlassToggle extends HTMLElement {
    static get observedAttributes() {
      return ['checked', 'label-on', 'label-off', 'disabled'];
    }

    constructor() {
      super();
      this.attachShadow({ mode: 'open' });
      this._rendered = false;
    }

    get checked() {
      return this.hasAttribute('checked');
    }

    set checked(val) {
      if (val) this.setAttribute('checked', '');
      else this.removeAttribute('checked');
    }

    connectedCallback() {
      if (!this._rendered) {
        this._render();
        this._rendered = true;
      }
      this._sync();
    }

    attributeChangedCallback() {
      if (this._rendered) this._sync();
    }

    _render() {
      const dots = Array.from({ length: 15 }, () => `<span class="dot"></span>`).join('');
      this.shadowRoot.innerHTML = `
        <style>
          :host {
            display: inline-block;
            vertical-align: middle;
            user-select: none;
            -webkit-tap-highlight-color: transparent;
            --glass-accent: #ff6a00;
            --glass-accent-rgb: 255, 106, 0;
          }

          .track {
            position: relative;
            width: 196px;
            height: 76px;
            border-radius: 999px;
            border: 1px solid rgba(255, 255, 255, 0.08);
            background: linear-gradient(180deg, #0b0b0e 0%, #141419 100%);
            box-shadow:
              inset 0 6px 14px rgba(0, 0, 0, 0.85),
              inset 0 -2px 6px rgba(255, 255, 255, 0.04),
              0 10px 26px rgba(0, 0, 0, 0.55);
            cursor: pointer;
            padding: 0;
            outline: none;
            overflow: hidden;
            transition: border-color 0.35s ease, box-shadow 0.35s ease;
            font-family: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
          }

          .track:focus-visible {
            box-shadow:
              inset 0 6px 14px rgba(0, 0, 0, 0.85),
              0 0 0 2px rgba(var(--glass-accent-rgb), 0.7);
          }

          .track[aria-disabled="true"] {
            opacity: 0.45;
            cursor: not-allowed;
          }

          /* Resplandor ambiental interno */
          .ambient {
            position: absolute;
            inset: 0;
            background:
              radial-gradient(circle at 65% 50%, rgba(var(--glass-accent-rgb), 0.42) 0%, rgba(var(--glass-accent-rgb), 0.14) 45%, transparent 75%);
            opacity: 0;
            transition: opacity 0.4s cubic-bezier(0.22, 1, 0.36, 1);
            pointer-events: none;
          }

          .track[aria-checked="true"] {
            border-color: rgba(var(--glass-accent-rgb), 0.28);
            box-shadow:
              inset 0 6px 16px rgba(0, 0, 0, 0.75),
              0 0 24px rgba(var(--glass-accent-rgb), 0.14),
              0 12px 28px rgba(0, 0, 0, 0.6);
          }

          .track[aria-checked="true"] .ambient {
            opacity: 1;
          }

          /* Etiquetas ON / OFF */
          .label {
            position: absolute;
            top: 50%;
            transform: translateY(-50%);
            font-size: 16px;
            font-weight: 700;
            letter-spacing: 0.08em;
            pointer-events: none;
            transition: opacity 0.3s ease, color 0.3s ease, text-shadow 0.35s ease;
          }

          .label-on {
            left: 26px;
            color: #ffffff;
            opacity: 0;
            text-shadow:
              0 0 8px rgba(255, 255, 255, 0.85),
              0 0 18px rgba(var(--glass-accent-rgb), 0.95),
              0 0 32px rgba(var(--glass-accent-rgb), 0.65);
          }

          .label-off {
            right: 24px;
            color: rgba(255, 255, 255, 0.35);
            opacity: 1;
          }

          .track[aria-checked="true"] .label-on { opacity: 1; }
          .track[aria-checked="true"] .label-off { opacity: 0; }

          /* Perilla de cristal translúcido */
          .thumb {
            position: absolute;
            top: 6px;
            left: 6px;
            width: 102px;
            height: 62px;
            border-radius: 999px;
            display: flex;
            align-items: center;
            justify-content: space-between;
            padding: 0 9px 0 13px;
            box-sizing: border-box;
            background: linear-gradient(145deg, rgba(255, 255, 255, 0.12) 0%, rgba(255, 255, 255, 0.04) 100%);
            backdrop-filter: blur(8px);
            -webkit-backdrop-filter: blur(8px);
            border: 1px solid rgba(255, 255, 255, 0.16);
            box-shadow:
              inset 0 1px 1px rgba(255, 255, 255, 0.25),
              inset 0 -3px 8px rgba(0, 0, 0, 0.45),
              0 4px 14px rgba(0, 0, 0, 0.6);
            transform: translateX(0);
            transition:
              transform 0.38s cubic-bezier(0.34, 1.35, 0.64, 1),
              background 0.35s ease,
              border-color 0.35s ease,
              box-shadow 0.35s ease;
          }

          .track[aria-checked="true"] .thumb {
            transform: translateX(80px);
            background: linear-gradient(
              145deg,
              rgba(var(--glass-accent-rgb), 0.52) 0%,
              rgba(170, 58, 8, 0.42) 60%,
              rgba(90, 26, 4, 0.55) 100%
            );
            border-color: rgba(255, 168, 96, 0.48);
            box-shadow:
              inset 0 1px 2px rgba(255, 220, 185, 0.45),
              inset 0 -4px 10px rgba(60, 14, 0, 0.65),
              0 0 22px rgba(var(--glass-accent-rgb), 0.42),
              0 6px 16px rgba(0, 0, 0, 0.65);
          }

          /* Matriz de puntos táctiles */
          .dots {
            display: grid;
            grid-template-columns: repeat(5, 4px);
            grid-template-rows: repeat(3, 4px);
            gap: 4px;
          }

          .dot {
            width: 4px;
            height: 4px;
            border-radius: 50%;
            background: rgba(255, 255, 255, 0.18);
            box-shadow: inset 0 1px 1px rgba(0, 0, 0, 0.6);
            transition: background 0.3s ease, box-shadow 0.3s ease;
          }

          .track[aria-checked="true"] .dot {
            background: rgba(255, 196, 140, 0.58);
            box-shadow:
              inset 0 1px 1px rgba(100, 28, 0, 0.6),
              0 0 4px rgba(var(--glass-accent-rgb), 0.55);
          }

          /* Núcleo circular con textura estriada */
          .core {
            width: 44px;
            height: 44px;
            border-radius: 50%;
            background:
              repeating-linear-gradient(
                45deg,
                rgba(0, 0, 0, 0.38) 0px,
                rgba(0, 0, 0, 0.38) 2px,
                rgba(255, 255, 255, 0.04) 2px,
                rgba(255, 255, 255, 0.04) 4px
              ),
              radial-gradient(circle at 35% 30%, rgba(255, 255, 255, 0.12), rgba(0, 0, 0, 0.72));
            border: 1px solid rgba(0, 0, 0, 0.55);
            box-shadow:
              inset 0 3px 8px rgba(0, 0, 0, 0.85),
              0 1px 1px rgba(255, 255, 255, 0.16);
            transition: background 0.35s ease, box-shadow 0.35s ease;
          }

          .track[aria-checked="true"] .core {
            background:
              repeating-linear-gradient(
                45deg,
                rgba(36, 10, 0, 0.62) 0px,
                rgba(36, 10, 0, 0.62) 2px,
                rgba(255, 130, 45, 0.12) 2px,
                rgba(255, 130, 45, 0.12) 4px
              ),
              radial-gradient(circle at 35% 30%, rgba(160, 62, 12, 0.55), rgba(32, 10, 2, 0.88));
            box-shadow:
              inset 0 4px 10px rgba(0, 0, 0, 0.85),
              0 1px 2px rgba(255, 190, 130, 0.28);
          }
        </style>

        <button class="track" role="switch" type="button" aria-checked="false">
          <span class="ambient"></span>
          <span class="label label-on"></span>
          <span class="label label-off"></span>
          <span class="thumb">
            <span class="dots">${dots}</span>
            <span class="core"></span>
          </span>
        </button>
      `;

      this._btn = this.shadowRoot.querySelector('.track');
      this._labelOn = this.shadowRoot.querySelector('.label-on');
      this._labelOff = this.shadowRoot.querySelector('.label-off');

      this._btn.addEventListener('click', () => {
        if (this.hasAttribute('disabled')) return;
        this.checked = !this.checked;
        playTick(this.checked ? 640 : 420);
        this.dispatchEvent(new CustomEvent('toggle', {
          detail: { checked: this.checked },
          bubbles: true,
          composed: true
        }));
      });
    }

    _sync() {
      const isChecked = this.checked;
      const isDisabled = this.hasAttribute('disabled');
      this._btn.setAttribute('aria-checked', String(isChecked));
      this._btn.setAttribute('aria-disabled', String(isDisabled));
      this._btn.disabled = isDisabled;
      this._labelOn.textContent = this.getAttribute('label-on') || 'ON';
      this._labelOff.textContent = this.getAttribute('label-off') || 'OFF';
    }
  }

  /* =========================================================================
   * 2. <glass-hold-btn> — Botón Mantener Presionado (Hold to Confirm)
   * Atributos: label="MANTENER", done-label="LISTO", mode="primary|success|danger",
   *            duration="1500", disabled
   * Evento: "confirm" -> e.detail = { mode, label }
   * ========================================================================= */
  class GlassHoldBtn extends HTMLElement {
    static get observedAttributes() {
      return ['label', 'done-label', 'mode', 'duration', 'disabled'];
    }

    constructor() {
      super();
      this.attachShadow({ mode: 'open' });
      this._rendered = false;
      this._raf = null;
      this._holding = false;
      this._completed = false;
      this._progress = 0;
      this._startTime = 0;
    }

    connectedCallback() {
      if (!this._rendered) {
        this._render();
        this._rendered = true;
      }
      this._sync();
    }

    disconnectedCallback() {
      cancelAnimationFrame(this._raf);
    }

    attributeChangedCallback() {
      if (this._rendered) this._sync();
    }

    _getPalette(mode) {
      if (mode === 'danger') return { hex: '#ff3b30', rgb: '255, 59, 48' };
      if (mode === 'success') return { hex: '#10b981', rgb: '16, 185, 129' };
      return { hex: '#ff6a00', rgb: '255, 106, 0' };
    }

    _render() {
      const dots = Array.from({ length: 15 }, (_, i) => `<span class="dot" data-i="${i}"></span>`).join('');
      this.shadowRoot.innerHTML = `
        <style>
          :host {
            display: inline-block;
            vertical-align: middle;
            user-select: none;
            -webkit-tap-highlight-color: transparent;
            --accent: #ff6a00;
            --accent-rgb: 255, 106, 0;
          }

          .wrap {
            position: relative;
            width: 248px;
            height: 76px;
            display: inline-flex;
            align-items: center;
            justify-content: center;
          }

          .btn {
            position: relative;
            width: 100%;
            height: 100%;
            border-radius: 999px;
            border: 1px solid rgba(255, 255, 255, 0.08);
            background: linear-gradient(180deg, #0b0b0e 0%, #141419 100%);
            box-shadow:
              inset 0 6px 14px rgba(0, 0, 0, 0.85),
              0 10px 26px rgba(0, 0, 0, 0.55);
            cursor: pointer;
            padding: 6px;
            box-sizing: border-box;
            outline: none;
            display: flex;
            align-items: center;
            justify-content: space-between;
            overflow: hidden;
            transition: transform 0.16s ease, box-shadow 0.3s ease;
            font-family: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
          }

          .btn:active:not(:disabled) {
            transform: scale(0.985);
          }

          .btn:disabled {
            opacity: 0.45;
            cursor: not-allowed;
          }

          .btn:focus-visible {
            box-shadow: 0 0 0 2px rgba(var(--accent-rgb), 0.75);
          }

          /* Glow dinámico interior */
          .glow {
            position: absolute;
            inset: 0;
            background: radial-gradient(circle at 25% 50%, rgba(var(--accent-rgb), 0.45) 0%, transparent 72%);
            opacity: 0.12;
            pointer-events: none;
            transition: opacity 0.2s ease;
          }

          /* Borde SVG luminoso */
          .ring {
            position: absolute;
            inset: 0;
            width: 100%;
            height: 100%;
            pointer-events: none;
            overflow: visible;
          }

          .ring-path {
            fill: none;
            stroke: var(--accent);
            stroke-width: 2.5;
            stroke-linecap: round;
            filter: drop-shadow(0 0 6px var(--accent));
          }

          /* Texto izquierdo */
          .text-box {
            position: relative;
            z-index: 2;
            padding-left: 20px;
            display: flex;
            flex-direction: column;
            align-items: flex-start;
            pointer-events: none;
          }

          .label {
            color: #ffffff;
            font-size: 14px;
            font-weight: 700;
            letter-spacing: 0.08em;
            text-transform: uppercase;
            text-shadow: 0 0 12px rgba(var(--accent-rgb), 0.45);
            transition: text-shadow 0.2s ease;
          }

          .hint {
            font-size: 10px;
            letter-spacing: 0.06em;
            color: rgba(255, 255, 255, 0.42);
            margin-top: 2px;
          }

          /* Cápsula táctil derecha */
          .capsule {
            position: relative;
            z-index: 2;
            width: 98px;
            height: 62px;
            border-radius: 999px;
            display: flex;
            align-items: center;
            justify-content: space-between;
            padding: 0 8px 0 12px;
            box-sizing: border-box;
            background: linear-gradient(
              145deg,
              rgba(var(--accent-rgb), 0.22) 0%,
              rgba(255, 255, 255, 0.04) 100%
            );
            backdrop-filter: blur(8px);
            -webkit-backdrop-filter: blur(8px);
            border: 1px solid rgba(var(--accent-rgb), 0.3);
            box-shadow:
              inset 0 1px 1px rgba(255, 255, 255, 0.25),
              inset 0 -3px 8px rgba(0, 0, 0, 0.55);
            transition: background 0.25s ease, box-shadow 0.25s ease, border-color 0.25s ease;
          }

          .btn.holding .capsule,
          .btn.done .capsule {
            background: linear-gradient(
              145deg,
              rgba(var(--accent-rgb), 0.52) 0%,
              rgba(var(--accent-rgb), 0.22) 100%
            );
            border-color: rgba(var(--accent-rgb), 0.65);
            box-shadow:
              inset 0 1px 2px rgba(255, 255, 255, 0.4),
              0 0 20px rgba(var(--accent-rgb), 0.45);
          }

          .dots {
            display: grid;
            grid-template-columns: repeat(5, 4px);
            grid-template-rows: repeat(3, 4px);
            gap: 4px;
          }

          .dot {
            width: 4px;
            height: 4px;
            border-radius: 50%;
            background: rgba(255, 255, 255, 0.16);
            transition: background 0.12s ease, box-shadow 0.12s ease;
          }

          .dot.lit {
            background: #ffffff;
            box-shadow: 0 0 6px var(--accent), 0 0 10px var(--accent);
          }

          .core {
            width: 42px;
            height: 42px;
            border-radius: 50%;
            display: grid;
            place-items: center;
            background:
              repeating-linear-gradient(
                45deg,
                rgba(0, 0, 0, 0.52) 0px,
                rgba(0, 0, 0, 0.52) 2px,
                rgba(255, 255, 255, 0.06) 2px,
                rgba(255, 255, 255, 0.06) 4px
              ),
              radial-gradient(circle at 35% 30%, rgba(var(--accent-rgb), 0.35), rgba(10, 10, 12, 0.92));
            border: 1px solid rgba(0, 0, 0, 0.6);
            box-shadow:
              inset 0 3px 8px rgba(0, 0, 0, 0.85),
              0 1px 1px rgba(255, 255, 255, 0.2);
          }

          .check {
            width: 18px;
            height: 18px;
            stroke: #ffffff;
            stroke-width: 2.8;
            fill: none;
            stroke-linecap: round;
            stroke-linejoin: round;
            opacity: 0;
            transform: scale(0.5);
            transition: opacity 0.25s ease, transform 0.3s cubic-bezier(0.34, 1.56, 0.64, 1);
            filter: drop-shadow(0 0 6px var(--accent));
          }

          .btn.done .check {
            opacity: 1;
            transform: scale(1);
          }
        </style>

        <div class="wrap">
          <button class="btn" type="button">
            <span class="glow"></span>
            <span class="text-box">
              <span class="label"></span>
              <span class="hint">MANTENER</span>
            </span>
            <span class="capsule">
              <span class="dots">${dots}</span>
              <span class="core">
                <svg class="check" viewBox="0 0 24 24">
                  <polyline points="5 13 10 18 19 7"></polyline>
                </svg>
              </span>
            </span>
          </button>
          <svg class="ring" viewBox="0 0 248 76" preserveAspectRatio="none">
            <rect class="ring-path" x="1.5" y="1.5" width="245" height="73" rx="36.5" ry="36.5"></rect>
          </svg>
        </div>
      `;

      this._btn = this.shadowRoot.querySelector('.btn');
      this._glow = this.shadowRoot.querySelector('.glow');
      this._labelEl = this.shadowRoot.querySelector('.label');
      this._hintEl = this.shadowRoot.querySelector('.hint');
      this._dots = Array.from(this.shadowRoot.querySelectorAll('.dot'));
      this._ring = this.shadowRoot.querySelector('.ring-path');
      this._perimeter = this._ring.getTotalLength();
      this._ring.style.strokeDasharray = `${this._perimeter}`;
      this._ring.style.strokeDashoffset = `${this._perimeter}`;

      const startHold = (e) => {
        if (this.hasAttribute('disabled') || this._completed) return;
        if (e.type === 'pointerdown' && e.button !== 0) return;
        e.preventDefault();
        this._holding = true;
        this._btn.classList.add('holding');
        const duration = Math.max(300, Number(this.getAttribute('duration')) || 1500);
        this._startTime = performance.now() - this._progress * duration;
        playTick(360, 0.03, 0.03);
        cancelAnimationFrame(this._raf);
        this._tick();
      };

      const stopHold = () => {
        if (!this._holding) return;
        this._holding = false;
        this._btn.classList.remove('holding');
        if (!this._completed) {
          cancelAnimationFrame(this._raf);
          this._rewind();
        }
      };

      this._btn.addEventListener('pointerdown', startHold);
      window.addEventListener('pointerup', stopHold);
      window.addEventListener('pointercancel', stopHold);
      this._btn.addEventListener('keydown', (e) => {
        if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) startHold(e);
      });
      this._btn.addEventListener('keyup', (e) => {
        if (e.key === ' ' || e.key === 'Enter') stopHold();
      });
    }

    _tick() {
      const duration = Math.max(300, Number(this.getAttribute('duration')) || 1500);
      const elapsed = performance.now() - this._startTime;
      this._progress = Math.min(1, elapsed / duration);
      this._applyProgress(this._progress);

      if (this._progress >= 1) {
        this._finish();
        return;
      }
      if (this._holding) {
        this._raf = requestAnimationFrame(() => this._tick());
      }
    }

    _rewind() {
      this._progress = Math.max(0, this._progress - 0.06);
      this._applyProgress(this._progress);
      if (this._progress > 0 && !this._holding) {
        this._raf = requestAnimationFrame(() => this._rewind());
      }
    }

    _applyProgress(p) {
      this._ring.style.strokeDashoffset = `${this._perimeter * (1 - p)}`;
      this._glow.style.opacity = `${0.12 + p * 0.78}`;
      const litCount = Math.round(p * this._dots.length);
      this._dots.forEach((d, idx) => d.classList.toggle('lit', idx < litCount));
      if (p > 0 && p < 1) {
        this._hintEl.textContent = `${Math.round(p * 100)}%`;
      } else if (p === 0) {
        this._hintEl.textContent = 'MANTENER';
      }
    }

    _finish() {
      this._holding = false;
      this._completed = true;
      this._btn.classList.remove('holding');
      this._btn.classList.add('done');
      this._labelEl.textContent = this.getAttribute('done-label') || 'CONFIRMADO';
      this._hintEl.textContent = 'COMPLETADO';
      playTick(820, 0.08, 0.06);

      this.dispatchEvent(new CustomEvent('confirm', {
        detail: {
          mode: this.getAttribute('mode') || 'primary',
          label: this.getAttribute('label') || 'MANTENER'
        },
        bubbles: true,
        composed: true
      }));

      // Reset automático suave tras 1.4s para permitir reutilización
      setTimeout(() => {
        this._completed = false;
        this._progress = 0;
        this._btn.classList.remove('done');
        this._applyProgress(0);
        this._sync();
      }, 1400);
    }

    _sync() {
      const mode = this.getAttribute('mode') || 'primary';
      const { hex, rgb } = this._getPalette(mode);
      this.style.setProperty('--accent', hex);
      this.style.setProperty('--accent-rgb', rgb);
      this._btn.disabled = this.hasAttribute('disabled');
      if (!this._completed) {
        this._labelEl.textContent = this.getAttribute('label') || 'ACTIVAR';
      }
    }
  }

  if (!customElements.get('glass-toggle')) customElements.define('glass-toggle', GlassToggle);
  if (!customElements.get('glass-hold-btn')) customElements.define('glass-hold-btn', GlassHoldBtn);
})();
/* ===== <glass-progress-btn> ===== */
(() => {
      // Motor de audio táctil ligero (Web Audio API, sin archivos externos)
      let sharedAudioCtx = null;

      function getAudioContext() {
        try {
          const Ctx = window.AudioContext || window.webkitAudioContext;
          if (!Ctx) return null;
          if (!sharedAudioCtx) sharedAudioCtx = new Ctx();
          if (sharedAudioCtx.state === 'suspended') sharedAudioCtx.resume();
          return sharedAudioCtx;
        } catch (_) {
          return null;
        }
      }

      function playStartSound() {
        const ctx = getAudioContext();
        if (!ctx) return;
        try {
          const now = ctx.currentTime;
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(340, now);
          osc.frequency.exponentialRampToValueAtTime(520, now + 0.065);
          gain.gain.setValueAtTime(0.0001, now);
          gain.gain.linearRampToValueAtTime(0.045, now + 0.012);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now);
          osc.stop(now + 0.08);
        } catch (_) {}
      }

      function playCompleteSound() {
        const ctx = getAudioContext();
        if (!ctx) return;
        try {
          const now = ctx.currentTime;
          const notes = [523.25, 659.25, 783.99]; // Acorde limpio C5-E5-G5
          notes.forEach((freq, idx) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            const t = now + idx * 0.055;
            osc.type = 'sine';
            osc.frequency.setValueAtTime(freq, t);
            gain.gain.setValueAtTime(0.0001, t);
            gain.gain.linearRampToValueAtTime(0.05, t + 0.015);
            gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.34);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(t);
            osc.stop(t + 0.36);
          });
        } catch (_) {}
      }

      /* =======================================================================
       * <glass-progress-btn> — Botón de Descarga / Carga animado (Shadow DOM)
       * Atributos:
       *   label="DESCARGAR", loading-label="CARGANDO", done-label="COMPLETADO",
       *   icon="download|upload|sync", mode="primary|success|info",
       *   duration="2200", manual, disabled
       * Métodos públicos:
       *   setProgress(0..100)
       * Eventos:
       *   "start"    -> e.detail = { mode, label, icon }
       *   "complete" -> e.detail = { mode, label, icon }
       * ======================================================================= */
      class GlassProgressBtn extends HTMLElement {
        static get observedAttributes() {
          return ['label', 'loading-label', 'done-label', 'icon', 'mode', 'duration', 'manual', 'disabled'];
        }

        constructor() {
          super();
          this.attachShadow({ mode: 'open' });
          this._rendered = false;
          this._state = 'idle'; // 'idle' | 'loading' | 'done'
          this._progress = 0;   // 0..100
          this._raf = null;
          this._resetTimer = null;
          this._compressTimer = null;
          this._startTime = 0;
        }

        connectedCallback() {
          if (!this._rendered) {
            this._render();
            this._rendered = true;
          }
          this._syncAttributes();
        }

        disconnectedCallback() {
          cancelAnimationFrame(this._raf);
          clearTimeout(this._resetTimer);
          clearTimeout(this._compressTimer);
        }

        attributeChangedCallback() {
          if (this._rendered) this._syncAttributes();
        }

        /**
         * Permite controlar el progreso externamente (0 a 100),
         * ideal cuando se usa el atributo `manual` con descargas o subidas reales.
         */
        setProgress(value) {
          const num = Math.max(0, Math.min(100, Number(value) || 0));
          clearTimeout(this._resetTimer);
          cancelAnimationFrame(this._raf);

          if (num <= 0 && this._state !== 'loading') {
            this._resetToIdle();
            return;
          }

          if (this._state === 'idle') {
            this._enterLoadingState(false);
          }

          this._progress = num;
          this._applyProgressUI(num);

          if (num >= 100 && this._state !== 'done') {
            this._complete();
          }
        }

        _getPalette(mode) {
          if (mode === 'success') {
            return { hex: '#10b981', light: '#6ee7b7', deep: '#064e3b', rgb: '16, 185, 129', lightRgb: '110, 231, 183' };
          }
          if (mode === 'info') {
            return { hex: '#00d2ff', light: '#7dd3fc', deep: '#083344', rgb: '0, 210, 255', lightRgb: '125, 211, 252' };
          }
          return { hex: '#ff6a00', light: '#ffaa5c', deep: '#6b2100', rgb: '255, 106, 0', lightRgb: '255, 170, 92' };
        }

        _getIconMarkup(iconName) {
          if (iconName === 'upload') {
            return `
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
              <polyline class="arrow-part" points="17 8 12 3 7 8"></polyline>
              <line class="arrow-part" x1="12" y1="3" x2="12" y2="15"></line>
            `;
          }
          if (iconName === 'sync') {
            return `
              <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"></path>
              <path d="M3 3v5h5"></path>
              <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16"></path>
              <path d="M16 16h5v5"></path>
            `;
          }
          // Default: download
          return `
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
            <polyline class="arrow-part" points="7 10 12 15 17 10"></polyline>
            <line class="arrow-part" x1="12" y1="15" x2="12" y2="3"></line>
          `;
        }

        _render() {
          const dots = Array.from({ length: 15 }, () => `<span class="dot"></span>`).join('');

          this.shadowRoot.innerHTML = `
            <style>
              :host {
                display: inline-block;
                vertical-align: middle;
                user-select: none;
                -webkit-user-select: none;
                -webkit-tap-highlight-color: transparent;
                --accent: #ff6a00;
                --accent-light: #ffaa5c;
                --accent-deep: #6b2100;
                --accent-rgb: 255, 106, 0;
                --accent-light-rgb: 255, 170, 92;
                --p: 0;
              }

              .btn {
                position: relative;
                width: 292px;
                max-width: 100%;
                height: 78px;
                border-radius: 999px;
                border: 1px solid rgba(255, 255, 255, 0.08);
                background: linear-gradient(180deg, #0b0b0e 0%, #141419 100%);
                box-shadow:
                  inset 0 6px 14px rgba(0, 0, 0, 0.88),
                  inset 0 -2px 6px rgba(255, 255, 255, 0.04),
                  0 14px 32px rgba(0, 0, 0, 0.65),
                  0 0 calc(16px + var(--p) * 20px) rgba(var(--accent-rgb), calc(0.06 + var(--p) * 0.24));
                padding: 7px 7px 7px 24px;
                box-sizing: border-box;
                display: flex;
                align-items: center;
                justify-content: space-between;
                cursor: pointer;
                outline: none;
                overflow: hidden;
                font-family: 'Inter', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
                transition:
                  transform 0.22s cubic-bezier(0.22, 1, 0.36, 1),
                  border-color 0.3s ease,
                  box-shadow 0.3s ease;
              }

              .btn:hover:not(:disabled) {
                border-color: rgba(var(--accent-rgb), 0.26);
              }

              .btn:focus-visible {
                box-shadow:
                  inset 0 6px 14px rgba(0, 0, 0, 0.88),
                  0 0 0 2px rgba(var(--accent-rgb), 0.75),
                  0 14px 32px rgba(0, 0, 0, 0.65);
              }

              .btn:disabled {
                opacity: 0.45;
                cursor: not-allowed;
              }

              /* Micro-compresión táctil al iniciar */
              .btn.compressing {
                transform: scale(0.955, 0.945);
              }

              /* Pulso de confirmación al completar */
              .btn.done {
                border-color: rgba(var(--accent-light-rgb), 0.55);
                animation: doneBounce 0.5s cubic-bezier(0.22, 1, 0.36, 1);
              }

              @keyframes doneBounce {
                0% { transform: scale(0.97); }
                45% { transform: scale(1.025); }
                100% { transform: scale(1); }
              }

              /* Reflejo especular fino en el cristal superior */
              .specular {
                position: absolute;
                top: 1px;
                left: 24px;
                right: 24px;
                height: 1px;
                background: linear-gradient(
                  90deg,
                  transparent 0%,
                  rgba(255, 255, 255, 0.16) 30%,
                  rgba(var(--accent-light-rgb), calc(0.25 + var(--p) * 0.5)) 70%,
                  transparent 100%
                );
                pointer-events: none;
                z-index: 4;
              }

              /* ==============================================================
                 BARRA DE PROGRESO LUMINOSA LÍQUIDA
                 ============================================================== */
              .liquid-track {
                position: absolute;
                inset: 0;
                border-radius: 999px;
                overflow: hidden;
                pointer-events: none;
                z-index: 1;
              }

              .liquid-fill {
                position: absolute;
                top: 0;
                bottom: 0;
                left: 0;
                width: 0%;
                background: linear-gradient(
                  90deg,
                  rgba(var(--accent-rgb), 0.12) 0%,
                  rgba(var(--accent-rgb), 0.32) 68%,
                  rgba(var(--accent-light-rgb), 0.52) 100%
                );
                box-shadow: inset 0 1px 1px rgba(255, 255, 255, 0.22);
                opacity: 0;
                transition: opacity 0.25s ease;
                will-change: width;
              }

              .btn.loading .liquid-fill,
              .btn.done .liquid-fill {
                opacity: 1;
              }

              /* Onda / flujo luminoso interno moviéndose continuamente */
              .liquid-wave {
                position: absolute;
                inset: 0;
                background:
                  linear-gradient(
                    110deg,
                    transparent 0%,
                    rgba(255, 255, 255, 0.08) 22%,
                    rgba(var(--accent-light-rgb), 0.28) 45%,
                    transparent 70%
                  );
                background-size: 220% 100%;
                animation: liquidFlow 1.6s linear infinite;
              }

              @keyframes liquidFlow {
                0% { background-position: 200% 0; }
                100% { background-position: -200% 0; }
              }

              /* Destello brillante en el borde frontal de la barra líquida */
              .liquid-edge {
                position: absolute;
                top: 4px;
                bottom: 4px;
                right: -1px;
                width: 3px;
                border-radius: 999px;
                background: #ffffff;
                box-shadow:
                  0 0 8px #ffffff,
                  0 0 16px var(--accent),
                  0 0 28px var(--accent);
                opacity: 0;
                transition: opacity 0.2s ease;
              }

              .btn.loading .liquid-edge {
                opacity: 1;
              }

              /* Destello flash de confirmación */
              .flash {
                position: absolute;
                inset: 0;
                border-radius: 999px;
                background: radial-gradient(
                  circle at 55% 50%,
                  rgba(255, 255, 255, 0.5) 0%,
                  rgba(var(--accent-light-rgb), 0.35) 45%,
                  transparent 78%
                );
                opacity: 0;
                pointer-events: none;
                z-index: 3;
              }

              .btn.done .flash {
                animation: confirmFlash 0.65s ease-out forwards;
              }

              @keyframes confirmFlash {
                0% { opacity: 0.92; transform: scale(0.94); }
                100% { opacity: 0; transform: scale(1.12); }
              }

              /* ==============================================================
                 ZONA IZQUIERDA: TEXTO + PORCENTAJE DINÁMICO
                 ============================================================== */
              .label-zone {
                position: relative;
                z-index: 2;
                display: flex;
                flex-direction: column;
                align-items: flex-start;
                justify-content: center;
                min-width: 132px;
                text-align: left;
                pointer-events: none;
              }

              .main-label {
                font-size: 13.5px;
                font-weight: 800;
                letter-spacing: 0.085em;
                text-transform: uppercase;
                color: #ffffff;
                line-height: 1.15;
                text-shadow:
                  0 0 calc(10px + var(--p) * 12px) rgba(var(--accent-rgb), calc(0.45 + var(--p) * 0.5)),
                  0 0 22px rgba(var(--accent-rgb), calc(0.2 + var(--p) * 0.35));
                transition: text-shadow 0.25s ease;
              }

              .sub-label {
                margin-top: 4px;
                font-size: 10px;
                font-weight: 600;
                letter-spacing: 0.11em;
                text-transform: uppercase;
                color: rgba(255, 255, 255, calc(0.42 + var(--p) * 0.45));
                font-variant-numeric: tabular-nums;
                display: inline-flex;
                align-items: center;
                gap: 6px;
                transition: color 0.25s ease;
              }

              .btn.loading .sub-label {
                color: #ffffff;
                text-shadow: 0 0 10px rgba(var(--accent-rgb), 0.9);
              }

              .status-dot {
                width: 5px;
                height: 5px;
                border-radius: 50%;
                background: var(--accent-light);
                box-shadow: 0 0 8px var(--accent);
                opacity: calc(0.4 + var(--p) * 0.6);
              }

              /* ==============================================================
                 ZONA DERECHA: CÁPSULA TÁCTIL (PUNTOS 5x3 + NÚCLEO ESTRIADO)
                 ============================================================== */
              .capsule {
                position: relative;
                z-index: 2;
                width: 106px;
                height: 62px;
                border-radius: 999px;
                padding: 0 8px 0 13px;
                box-sizing: border-box;
                display: flex;
                align-items: center;
                justify-content: space-between;
                flex-shrink: 0;
                background: linear-gradient(
                  145deg,
                  rgba(var(--accent-rgb), calc(0.28 + var(--p) * 0.32)) 0%,
                  color-mix(in srgb, var(--accent-deep) 68%, transparent) 60%,
                  rgba(var(--accent-rgb), calc(0.18 + var(--p) * 0.24)) 100%
                );
                backdrop-filter: blur(8px);
                -webkit-backdrop-filter: blur(8px);
                border: 1px solid rgba(var(--accent-light-rgb), calc(0.32 + var(--p) * 0.42));
                box-shadow:
                  inset 0 1px 1.5px rgba(255, 255, 255, 0.3),
                  inset 0 -3px 8px rgba(0, 0, 0, 0.55),
                  0 0 calc(12px + var(--p) * 18px) rgba(var(--accent-rgb), calc(0.18 + var(--p) * 0.34)),
                  0 6px 14px rgba(0, 0, 0, 0.55);
                transition: border-color 0.25s ease, box-shadow 0.25s ease;
              }

              /* Matriz de 15 puntos táctiles (5x3) */
              .dots {
                display: grid;
                grid-template-columns: repeat(5, 4px);
                grid-template-rows: repeat(3, 4px);
                gap: 4px;
              }

              .dot {
                width: 4px;
                height: 4px;
                border-radius: 50%;
                background: rgba(255, 255, 255, 0.16);
                box-shadow: inset 0 1px 1px rgba(0, 0, 0, 0.65);
                transition: background 0.15s ease, box-shadow 0.15s ease;
              }

              .dot.lit {
                background: #ffffff;
                box-shadow:
                  0 0 5px #ffffff,
                  0 0 9px var(--accent);
              }

              /* Núcleo circular con textura diagonal estriada */
              .core {
                position: relative;
                width: 44px;
                height: 44px;
                border-radius: 50%;
                display: grid;
                place-items: center;
                background:
                  radial-gradient(circle at 65% 65%, rgba(var(--accent-rgb), calc(0.2 + var(--p) * 0.28)), transparent 70%),
                  repeating-linear-gradient(
                    -45deg,
                    rgba(0, 0, 0, 0.56) 0px,
                    rgba(0, 0, 0, 0.56) 2px,
                    rgba(var(--accent-light-rgb), 0.13) 2px,
                    rgba(var(--accent-light-rgb), 0.13) 4px
                  ),
                  #0d0a08;
                border: 1px solid rgba(0, 0, 0, 0.58);
                box-shadow:
                  inset 0 4px 10px rgba(0, 0, 0, 0.88),
                  inset 0 -2px 4px rgba(var(--accent-rgb), 0.22),
                  0 1px 1.5px rgba(255, 255, 255, 0.2);
                overflow: hidden;
              }

              .action-icon,
              .check-icon {
                position: absolute;
                width: 19px;
                height: 19px;
                fill: none;
                stroke: rgba(255, 245, 238, 0.85);
                stroke-width: 2.1;
                stroke-linecap: round;
                stroke-linejoin: round;
                filter: drop-shadow(0 0 6px rgba(var(--accent-rgb), 0.65));
                transition: opacity 0.22s ease, transform 0.28s cubic-bezier(0.22, 1, 0.36, 1);
              }

              .check-icon {
                stroke: #ffffff;
                stroke-width: 2.8;
                opacity: 0;
                transform: scale(0.5);
                filter: drop-shadow(0 0 7px #ffffff) drop-shadow(0 0 14px var(--accent));
              }

              .check-icon polyline {
                stroke-dasharray: 28;
                stroke-dashoffset: 28;
              }

              .btn.done .action-icon {
                opacity: 0;
                transform: scale(0.55);
              }

              .btn.done .check-icon {
                opacity: 1;
                transform: scale(1.08);
              }

              .btn.done .check-icon polyline {
                animation: drawCheck 0.38s cubic-bezier(0.22, 1, 0.36, 1) forwards;
              }

              @keyframes drawCheck {
                to { stroke-dashoffset: 0; }
              }

              /* Animaciones del ícono durante la carga */
              .btn.loading[data-icon="download"] .action-icon {
                animation: floatDown 0.85s ease-in-out infinite;
              }

              .btn.loading[data-icon="upload"] .action-icon {
                animation: floatUp 0.85s ease-in-out infinite;
              }

              .btn.loading[data-icon="sync"] .action-icon {
                animation: spinSmooth 1.05s linear infinite;
              }

              @keyframes floatDown {
                0%, 100% { transform: translateY(-1.5px); }
                50% { transform: translateY(2.5px); }
              }

              @keyframes floatUp {
                0%, 100% { transform: translateY(1.5px); }
                50% { transform: translateY(-2.5px); }
              }

              @keyframes spinSmooth {
                from { transform: rotate(0deg); }
                to { transform: rotate(360deg); }
              }
            </style>

            <button class="btn" type="button" data-icon="download" aria-live="polite">
              <span class="specular" aria-hidden="true"></span>

              <!-- Capa de progreso líquida -->
              <span class="liquid-track" aria-hidden="true">
                <span class="liquid-fill">
                  <span class="liquid-wave"></span>
                  <span class="liquid-edge"></span>
                </span>
              </span>

              <!-- Flash de confirmación -->
              <span class="flash" aria-hidden="true"></span>

              <!-- Zona izquierda: etiqueta y progreso -->
              <span class="label-zone">
                <span class="main-label">DESCARGAR</span>
                <span class="sub-label">
                  <span class="status-dot"></span>
                  <span class="sub-text">CLICK PARA INICIAR</span>
                </span>
              </span>

              <!-- Zona derecha: cápsula táctil -->
              <span class="capsule" aria-hidden="true">
                <span class="dots">${dots}</span>
                <span class="core">
                  <svg class="action-icon" viewBox="0 0 24 24"></svg>
                  <svg class="check-icon" viewBox="0 0 24 24">
                    <polyline points="4 12.5 9.5 18 20 6.5"></polyline>
                  </svg>
                </span>
              </span>
            </button>
          `;

          this._btn = this.shadowRoot.querySelector('.btn');
          this._liquidFill = this.shadowRoot.querySelector('.liquid-fill');
          this._mainLabel = this.shadowRoot.querySelector('.main-label');
          this._subText = this.shadowRoot.querySelector('.sub-text');
          this._actionIcon = this.shadowRoot.querySelector('.action-icon');
          this._dots = Array.from(this.shadowRoot.querySelectorAll('.dot'));

          this._btn.addEventListener('click', () => this._handleClick());
        }

        _handleClick() {
          if (this.hasAttribute('disabled') || this._state !== 'idle') return;

          // Micro-compresión táctil antes de desplegar la barra líquida
          this._btn.classList.add('compressing');
          playStartSound();

          clearTimeout(this._compressTimer);
          this._compressTimer = setTimeout(() => {
            this._btn.classList.remove('compressing');
            this._enterLoadingState(true);
          }, 120);
        }

        _enterLoadingState(autoSimulate) {
          this._state = 'loading';
          this._progress = 0;
          this._btn.classList.remove('done');
          this._btn.classList.add('loading');
          this._mainLabel.textContent = this.getAttribute('loading-label') || 'CARGANDO';
          this._applyProgressUI(0);

          this.dispatchEvent(new CustomEvent('start', {
            detail: {
              mode: this.getAttribute('mode') || 'primary',
              label: this.getAttribute('label') || 'DESCARGAR',
              icon: this.getAttribute('icon') || 'download'
            },
            bubbles: true,
            composed: true
          }));

          // Si no está en modo manual, iniciar simulación fluida a 60fps
          if (autoSimulate && !this.hasAttribute('manual')) {
            this._startTime = performance.now();
            this._tick();
          }
        }

        _tick() {
          if (this._state !== 'loading') return;
          const duration = Math.max(400, Number(this.getAttribute('duration')) || 2200);
          const elapsed = performance.now() - this._startTime;
          const raw = Math.min(1, elapsed / duration);

          // Curva orgánica con ligera desaceleración natural al final
          const eased = raw < 0.85
            ? (raw / 0.85) * 0.9
            : 0.9 + ((raw - 0.85) / 0.15) * 0.1;

          this._progress = Math.min(100, eased * 100);
          this._applyProgressUI(this._progress);

          if (raw >= 1) {
            this._complete();
            return;
          }
          this._raf = requestAnimationFrame(() => this._tick());
        }

        _applyProgressUI(pct) {
          const clamped = Math.max(0, Math.min(100, pct));
          const ratio = clamped / 100;
          this.style.setProperty('--p', ratio.toFixed(4));
          this._liquidFill.style.width = `${clamped.toFixed(2)}%`;

          // Encender los 15 puntos táctiles progresivamente
          const litCount = Math.round(ratio * this._dots.length);
          for (let i = 0; i < this._dots.length; i++) {
            this._dots[i].classList.toggle('lit', i < litCount);
          }

          if (this._state === 'loading') {
            this._subText.textContent = `${Math.round(clamped)}% COMPLETADO`;
          }
        }

        _complete() {
          cancelAnimationFrame(this._raf);
          this._state = 'done';
          this._progress = 100;
          this._applyProgressUI(100);

          this._btn.classList.remove('loading');
          this._btn.classList.add('done');
          this._mainLabel.textContent = this.getAttribute('done-label') || 'COMPLETADO';
          this._subText.textContent = 'LISTO';

          playCompleteSound();
          if (navigator.vibrate) {
            try { navigator.vibrate([18, 35, 22]); } catch (_) {}
          }

          this.dispatchEvent(new CustomEvent('complete', {
            detail: {
              mode: this.getAttribute('mode') || 'primary',
              label: this.getAttribute('label') || 'DESCARGAR',
              icon: this.getAttribute('icon') || 'download'
            },
            bubbles: true,
            composed: true
          }));

          // Regresar suavemente al estado inicial tras 1.8s
          clearTimeout(this._resetTimer);
          this._resetTimer = setTimeout(() => {
            this._resetToIdle();
          }, 1800);
        }

        _resetToIdle() {
          cancelAnimationFrame(this._raf);
          clearTimeout(this._resetTimer);
          this._state = 'idle';
          this._progress = 0;
          this._btn.classList.remove('loading', 'done', 'compressing');
          this._applyProgressUI(0);
          this._mainLabel.textContent = this.getAttribute('label') || 'DESCARGAR';
          this._subText.textContent = 'CLICK PARA INICIAR';
        }

        _syncAttributes() {
          const mode = this.getAttribute('mode') || 'primary';
          const icon = this.getAttribute('icon') || 'download';
          const palette = this._getPalette(mode);

          this.style.setProperty('--accent', palette.hex);
          this.style.setProperty('--accent-light', palette.light);
          this.style.setProperty('--accent-deep', palette.deep);
          this.style.setProperty('--accent-rgb', palette.rgb);
          this.style.setProperty('--accent-light-rgb', palette.lightRgb);

          this._btn.disabled = this.hasAttribute('disabled');
          this._btn.setAttribute('data-icon', icon);
          this._actionIcon.innerHTML = this._getIconMarkup(icon);

          if (this._state === 'idle') {
            this._mainLabel.textContent = this.getAttribute('label') || 'DESCARGAR';
            this._subText.textContent = 'CLICK PARA INICIAR';
          } else if (this._state === 'loading') {
            this._mainLabel.textContent = this.getAttribute('loading-label') || 'CARGANDO';
          } else if (this._state === 'done') {
            this._mainLabel.textContent = this.getAttribute('done-label') || 'COMPLETADO';
          }
        }
      }

      if (!customElements.get('glass-progress-btn')) {
        customElements.define('glass-progress-btn', GlassProgressBtn);
      }
    })();

/* #####################################################################
 * DIVISIÓN SHOP — componentes de tienda (cristal claro/cálido/oscuro)
 * ##################################################################### */
(() => {
/* =========================================================================
 * <glass-product-card> — Tarjeta de Producto con Cristal Flotante (Shadow DOM)
 * Atributos:
 *   title, subtitle, price, old-price, badge, rating, image,
 *   theme="light|warm|dark", cta="Añadir"
 * Eventos (bubbles: true, composed: true):
 *   "add-to-cart" -> e.detail = { title, price, subtitle }
 *   "favorite"    -> e.detail = { title, active: boolean }
 * ========================================================================= */
class GlassProductCard extends HTMLElement {
  static get observedAttributes() {
    return ['name', 'title', 'subtitle', 'price', 'old-price', 'badge', 'rating', 'image', 'theme', 'cta'];
  }

  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this._rendered = false;
    this._favorite = false;
    this._addedTimer = null;
  }

  connectedCallback() {
    this._migrateTitle();
    if (!this._rendered) {
      this._render();
      this._rendered = true;
    }
    this._sync();
  }

  _migrateTitle() {
    // "title" muestra un tooltip nativo del navegador: se pasa a "name"
    if (this.hasAttribute('title')) {
      const t = this.getAttribute('title');
      this.removeAttribute('title');
      if (!this.hasAttribute('name')) this.setAttribute('name', t);
      return true;
    }
    return false;
  }

  disconnectedCallback() {
    clearTimeout(this._addedTimer);
  }

  attributeChangedCallback() {
    if (this._migrateTitle()) return;
    if (this._rendered) this._sync();
  }

  _render() {
    this.shadowRoot.innerHTML = `
      <style>
        :host {
          display: block;
          width: 100%;
          max-width: 316px;
          font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
          -webkit-tap-highlight-color: transparent;
          user-select: none;
          -webkit-user-select: none;
        }

        /* ==============================================================
           CONTENEDOR PRINCIPAL DE LA TARJETA
           ============================================================== */
        .card {
          position: relative;
          width: 100%;
          height: 432px;
          border-radius: 28px;
          overflow: hidden;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          background: linear-gradient(155deg, #d7dde8 0%, #c9c3bc 50%, #a99f96 100%);
          box-shadow:
            0 20px 44px -16px rgba(15, 18, 25, 0.24),
            0 4px 14px -4px rgba(15, 18, 25, 0.1);
          transition: transform 0.42s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.42s ease;
        }

        .card:hover {
          transform: translateY(-4px);
          box-shadow:
            0 28px 54px -16px rgba(15, 18, 25, 0.3),
            0 8px 20px -6px rgba(15, 18, 25, 0.14);
        }

        /* Fallback elegante según tema si la imagen no carga */
        .card[data-theme="warm"] {
          background: linear-gradient(155deg, #dfd2c3 0%, #c6b097 52%, #9a7f67 100%);
        }
        .card[data-theme="dark"] {
          background: linear-gradient(155deg, #2b303a 0%, #1e222a 55%, #12151a 100%);
          box-shadow:
            0 24px 52px -14px rgba(0, 0, 0, 0.62),
            0 0 0 1px rgba(255, 255, 255, 0.08);
        }

        /* ==============================================================
           IMAGEN A SANGRE COMPLETA + ZOOM SUAVE
           ============================================================== */
        .photo {
          position: absolute;
          inset: 0;
          width: 100%;
          height: 100%;
          object-fit: cover;
          object-position: center;
          transition: transform 0.75s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.35s ease;
          z-index: 0;
        }

        .photo.is-hidden {
          opacity: 0;
        }

        .card:hover .photo {
          transform: scale(1.06);
        }

        /* Velos sutiles en bordes superior e inferior para profundidad natural */
        .scrim {
          position: absolute;
          inset: 0;
          background:
            linear-gradient(180deg, rgba(0, 0, 0, 0.2) 0%, rgba(0, 0, 0, 0) 26%, rgba(0, 0, 0, 0) 56%, rgba(0, 0, 0, 0.28) 100%);
          pointer-events: none;
          z-index: 1;
        }

        /* ==============================================================
           FILA SUPERIOR: BADGE Y BOTÓN FAVORITO
           ============================================================== */
        .top-bar {
          position: relative;
          z-index: 2;
          padding: 14px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
        }

        .badge {
          display: inline-flex;
          align-items: center;
          padding: 6px 13px;
          border-radius: 999px;
          font-size: 11.5px;
          font-weight: 600;
          letter-spacing: 0.02em;
          backdrop-filter: blur(18px) saturate(160%);
          -webkit-backdrop-filter: blur(18px) saturate(160%);
          transition: opacity 0.2s ease, background 0.3s ease, color 0.3s ease;
        }

        .badge.is-empty {
          opacity: 0;
          pointer-events: none;
        }

        .fav-btn {
          width: 40px;
          height: 40px;
          border-radius: 50%;
          border: none;
          padding: 0;
          display: grid;
          place-items: center;
          cursor: pointer;
          outline: none;
          backdrop-filter: blur(18px) saturate(160%);
          -webkit-backdrop-filter: blur(18px) saturate(160%);
          transition: transform 0.25s cubic-bezier(0.34, 1.56, 0.64, 1), background 0.25s ease;
        }

        .fav-btn:hover {
          transform: scale(1.07);
        }

        .fav-btn:active {
          transform: scale(0.92);
        }

        .fav-btn:focus-visible {
          box-shadow: 0 0 0 2px rgba(255, 255, 255, 0.85);
        }

        .heart-svg {
          width: 18px;
          height: 18px;
          fill: transparent;
          stroke: currentColor;
          stroke-width: 1.9;
          stroke-linecap: round;
          stroke-linejoin: round;
          transition: fill 0.25s ease, stroke 0.25s ease, transform 0.35s cubic-bezier(0.34, 1.56, 0.64, 1);
        }

        .fav-btn.is-active .heart-svg {
          fill: #e11d48;
          stroke: #e11d48;
          transform: scale(1.16);
        }

        /* ==============================================================
           PANEL FLOTANTE INFERIOR DE VIDRIO ESMERILADO
           ============================================================== */
        .glass-panel {
          position: relative;
          z-index: 2;
          margin: 12px;
          padding: 16px 17px 15px;
          border-radius: 22px;
          backdrop-filter: blur(20px) saturate(165%);
          -webkit-backdrop-filter: blur(20px) saturate(165%);
          display: flex;
          flex-direction: column;
          gap: 10px;
          transition: background 0.35s ease, border-color 0.35s ease, box-shadow 0.35s ease;
        }

        .meta-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          font-size: 12px;
          font-weight: 500;
        }

        .subtitle {
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .rating {
          display: inline-flex;
          align-items: center;
          gap: 4px;
          font-weight: 600;
          flex-shrink: 0;
        }

        .rating.is-empty {
          display: none;
        }

        .star-svg {
          width: 13px;
          height: 13px;
          fill: #eab308;
          stroke: none;
        }

        .title {
          margin: 0;
          font-size: 17px;
          font-weight: 600;
          letter-spacing: -0.015em;
          line-height: 1.25;
          display: -webkit-box;
          -webkit-line-clamp: 2;
          -webkit-box-orient: vertical;
          overflow: hidden;
        }

        .bottom-row {
          margin-top: 2px;
          display: flex;
          align-items: flex-end;
          justify-content: space-between;
          gap: 12px;
        }

        .price-group {
          display: flex;
          flex-direction: column;
          gap: 1px;
          line-height: 1.15;
        }

        .old-price {
          font-size: 11.5px;
          font-weight: 500;
          text-decoration: line-through;
          opacity: 0.58;
        }

        .old-price.is-empty {
          display: none;
        }

        .price {
          font-size: 19px;
          font-weight: 700;
          letter-spacing: -0.02em;
        }

        /* Botón táctil CTA */
        .cta-btn {
          height: 40px;
          min-width: 102px;
          padding: 0 16px;
          border-radius: 13px;
          border: none;
          font-family: inherit;
          font-size: 13px;
          font-weight: 600;
          letter-spacing: -0.005em;
          cursor: pointer;
          outline: none;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 6px;
          flex-shrink: 0;
          transition: transform 0.2s cubic-bezier(0.22, 1, 0.36, 1), background 0.25s ease, color 0.25s ease, box-shadow 0.25s ease;
        }

        .cta-btn:hover {
          transform: translateY(-1px);
        }

        .cta-btn:active {
          transform: scale(0.96);
        }

        .cta-btn:focus-visible {
          box-shadow: 0 0 0 2px rgba(255, 255, 255, 0.8);
        }

        .cta-check {
          width: 15px;
          height: 15px;
          fill: none;
          stroke: currentColor;
          stroke-width: 2.5;
          stroke-linecap: round;
          stroke-linejoin: round;
          display: none;
        }

        .cta-btn.is-added .cta-check {
          display: inline-block;
          animation: checkPop 0.3s cubic-bezier(0.34, 1.56, 0.64, 1);
        }

        @keyframes checkPop {
          0% { transform: scale(0.4); opacity: 0; }
          100% { transform: scale(1); opacity: 1; }
        }

        /* ==============================================================
           TEMA 1: LIGHT (CRISTAL CLARO / FROSTED LIGHT)
           ============================================================== */
        .card[data-theme="light"] .badge,
        .card[data-theme="light"] .fav-btn {
          background: rgba(255, 255, 255, 0.68);
          color: #18181b;
          border: 1px solid rgba(255, 255, 255, 0.72);
          box-shadow: 0 6px 18px rgba(0, 0, 0, 0.09), inset 0 1px 0 rgba(255, 255, 255, 0.85);
        }

        .card[data-theme="light"] .glass-panel {
          background: rgba(255, 255, 255, 0.68);
          border: 1px solid rgba(255, 255, 255, 0.72);
          box-shadow:
            0 12px 32px rgba(0, 0, 0, 0.14),
            inset 0 1px 0 rgba(255, 255, 255, 0.9);
          color: #18181b;
        }

        .card[data-theme="light"] .subtitle {
          color: rgba(24, 24, 27, 0.64);
        }

        .card[data-theme="light"] .cta-btn {
          background: #18181b;
          color: #ffffff;
          box-shadow: 0 6px 16px rgba(24, 24, 27, 0.22);
        }

        .card[data-theme="light"] .cta-btn:hover {
          background: #27272a;
        }

        .card[data-theme="light"] .cta-btn.is-added {
          background: #15803d;
          color: #ffffff;
        }

        /* ==============================================================
           TEMA 2: WARM (CRISTAL CÁLIDO / ORGÁNICO)
           ============================================================== */
        .card[data-theme="warm"] .badge,
        .card[data-theme="warm"] .fav-btn {
          background: rgba(250, 244, 235, 0.72);
          color: #2c1e16;
          border: 1px solid rgba(255, 250, 242, 0.76);
          box-shadow: 0 6px 18px rgba(44, 30, 22, 0.12), inset 0 1px 0 rgba(255, 252, 247, 0.88);
        }

        .card[data-theme="warm"] .glass-panel {
          background: rgba(250, 244, 235, 0.72);
          border: 1px solid rgba(255, 250, 242, 0.78);
          box-shadow:
            0 12px 32px rgba(44, 30, 22, 0.16),
            inset 0 1px 0 rgba(255, 253, 248, 0.92);
          color: #2c1e16;
        }

        .card[data-theme="warm"] .subtitle {
          color: rgba(44, 30, 22, 0.66);
        }

        .card[data-theme="warm"] .cta-btn {
          background: #6f3e29;
          color: #fdf9f4;
          box-shadow: 0 6px 16px rgba(111, 62, 41, 0.28);
        }

        .card[data-theme="warm"] .cta-btn:hover {
          background: #5b3220;
        }

        .card[data-theme="warm"] .cta-btn.is-added {
          background: #2f6b4b;
          color: #fdf9f4;
        }

        /* ==============================================================
           TEMA 3: DARK (CRISTAL AHUMADO ELEGANTE / DARK MINIMAL)
           ============================================================== */
        .card[data-theme="dark"] .badge,
        .card[data-theme="dark"] .fav-btn {
          background: rgba(22, 24, 29, 0.62);
          color: #f8fafc;
          border: 1px solid rgba(255, 255, 255, 0.15);
          box-shadow: 0 8px 20px rgba(0, 0, 0, 0.34), inset 0 1px 0 rgba(255, 255, 255, 0.16);
        }

        .card[data-theme="dark"] .glass-panel {
          background: rgba(22, 24, 29, 0.62);
          border: 1px solid rgba(255, 255, 255, 0.15);
          box-shadow:
            0 16px 36px rgba(0, 0, 0, 0.42),
            inset 0 1px 0 rgba(255, 255, 255, 0.18);
          color: #f8fafc;
        }

        .card[data-theme="dark"] .subtitle {
          color: rgba(248, 250, 252, 0.68);
        }

        .card[data-theme="dark"] .cta-btn {
          background: #f5f4f0;
          color: #14161a;
          box-shadow: 0 6px 18px rgba(0, 0, 0, 0.28);
        }

        .card[data-theme="dark"] .cta-btn:hover {
          background: #ffffff;
        }

        .card[data-theme="dark"] .cta-btn.is-added {
          background: #22c55e;
          color: #052e16;
        }
      </style>

      <article class="card" data-theme="light">
        <img class="photo" alt="" loading="lazy" />
        <div class="scrim" aria-hidden="true"></div>

        <div class="top-bar">
          <span class="badge"></span>
          <button class="fav-btn" type="button" aria-label="Guardar en favoritos" aria-pressed="false">
            <svg class="heart-svg" viewBox="0 0 24 24">
              <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path>
            </svg>
          </button>
        </div>

        <div class="glass-panel">
          <div class="meta-row">
            <span class="subtitle"></span>
            <span class="rating">
              <svg class="star-svg" viewBox="0 0 24 24" aria-hidden="true">
                <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon>
              </svg>
              <span class="rating-val"></span>
            </span>
          </div>

          <h3 class="title"></h3>

          <div class="bottom-row">
            <div class="price-group">
              <span class="old-price"></span>
              <span class="price"></span>
            </div>
            <button class="cta-btn" type="button">
              <svg class="cta-check" viewBox="0 0 24 24" aria-hidden="true">
                <polyline points="20 6 9 17 4 12"></polyline>
              </svg>
              <span class="cta-text">Añadir</span>
            </button>
          </div>
        </div>
      </article>
    `;

    this._card = this.shadowRoot.querySelector('.card');
    this._photo = this.shadowRoot.querySelector('.photo');
    this._badge = this.shadowRoot.querySelector('.badge');
    this._favBtn = this.shadowRoot.querySelector('.fav-btn');
    this._subtitle = this.shadowRoot.querySelector('.subtitle');
    this._ratingWrap = this.shadowRoot.querySelector('.rating');
    this._ratingVal = this.shadowRoot.querySelector('.rating-val');
    this._title = this.shadowRoot.querySelector('.title');
    this._oldPrice = this.shadowRoot.querySelector('.old-price');
    this._price = this.shadowRoot.querySelector('.price');
    this._ctaBtn = this.shadowRoot.querySelector('.cta-btn');
    this._ctaText = this.shadowRoot.querySelector('.cta-text');

    // Fallback elegante si la imagen falla al cargar
    this._photo.addEventListener('error', () => {
      this._photo.classList.add('is-hidden');
    });
    this._photo.addEventListener('load', () => {
      this._photo.classList.remove('is-hidden');
    });

    // Evento: favorito
    this._favBtn.addEventListener('click', () => {
      this._favorite = !this._favorite;
      this._favBtn.classList.toggle('is-active', this._favorite);
      this._favBtn.setAttribute('aria-pressed', String(this._favorite));

      this.dispatchEvent(new CustomEvent('favorite', {
        detail: {
          title: (this.getAttribute('name') || '') || '',
          active: this._favorite
        },
        bubbles: true,
        composed: true
      }));
    });

    // Evento: añadir al carrito con feedback suave
    this._ctaBtn.addEventListener('click', () => {
      this.dispatchEvent(new CustomEvent('add-to-cart', {
        detail: {
          title: (this.getAttribute('name') || '') || '',
          price: this.getAttribute('price') || '',
          subtitle: this.getAttribute('subtitle') || ''
        },
        bubbles: true,
        composed: true
      }));

      clearTimeout(this._addedTimer);
      this._ctaBtn.classList.add('is-added');
      this._ctaText.textContent = 'Añadido';

      this._addedTimer = setTimeout(() => {
        this._ctaBtn.classList.remove('is-added');
        this._ctaText.textContent = this.getAttribute('cta') || 'Añadir';
      }, 1450);
    });
  }

  _sync() {
    const theme = this.getAttribute('theme') || 'light';
    const validTheme = ['light', 'warm', 'dark'].includes(theme) ? theme : 'light';
    const title = (this.getAttribute('name') || '') || 'Producto';
    const subtitle = this.getAttribute('subtitle') || '';
    const price = this.getAttribute('price') || '';
    const oldPrice = this.getAttribute('old-price') || '';
    const badge = this.getAttribute('badge') || '';
    const rating = this.getAttribute('rating') || '';
    const image = this.getAttribute('image') || '';
    const cta = this.getAttribute('cta') || 'Añadir';

    this._card.setAttribute('data-theme', validTheme);
    this._title.textContent = title;
    this._subtitle.textContent = subtitle;
    this._price.textContent = price;

    this._oldPrice.textContent = oldPrice;
    this._oldPrice.classList.toggle('is-empty', !oldPrice);

    this._badge.textContent = badge;
    this._badge.classList.toggle('is-empty', !badge);

    this._ratingVal.textContent = rating;
    this._ratingWrap.classList.toggle('is-empty', !rating);

    if (!this._ctaBtn.classList.contains('is-added')) {
      this._ctaText.textContent = cta;
    }

    if (image) {
      if (this._photo.getAttribute('src') !== image) {
        this._photo.classList.remove('is-hidden');
        this._photo.setAttribute('src', image);
      }
      this._photo.setAttribute('alt', title);
    } else {
      this._photo.classList.add('is-hidden');
    }
  }
}

if (!customElements.get('glass-product-card')) {
  customElements.define('glass-product-card', GlassProductCard);
}
})();

/* ===== División Shop: <market-tactile-icon> ===== */
(() => {
/* =========================================================================
 * <market-tactile-icon> — Ícono Táctil 3D de Tienda (Shadow DOM, cero texto)
 * Atributos:
 *   active            -> booleano; enciende el domo en verde esmeralda
 *   count="0"         -> entero >= 0; si es > 0 enciende el botón en verde
 *   housing="light|dark" -> acabado de carcasa squircle (cerámica / grafito)
 *   size="64"         -> tamaño en px (escala proporcionalmente sin perder nitidez)
 * Método público:
 *   pulse()           -> dispara latido elástico y onda radial verde en el domo
 * Evento:
 *   "market-click"    -> e.detail = { active: boolean, count: number }
 * ========================================================================= */
class MarketTactileIcon extends HTMLElement {
  static get observedAttributes() {
    return ['active', 'count', 'housing', 'size'];
  }

  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this._rendered = false;
    this._wasActive = false;
    this._prevCount = 0;
    this._audioCtx = null;
    this._uid = 'mti-' + Math.random().toString(36).slice(2, 9);
  }

  get count() {
    return Math.max(0, parseInt(this.getAttribute('count') || '0', 10) || 0);
  }

  set count(val) {
    const clean = Math.max(0, parseInt(val, 10) || 0);
    this.setAttribute('count', String(clean));
  }

  get isActive() {
    return this.hasAttribute('active') || this.count > 0;
  }

  connectedCallback() {
    if (!this._rendered) {
      this._render();
      this._rendered = true;
    }
    this._sync(false);
  }

  attributeChangedCallback(name, oldVal, newVal) {
    if (!this._rendered || oldVal === newVal) return;
    this._sync(name === 'active' || name === 'count');
  }

  /**
   * Dispara la micro-animación elástica de latido y la onda verde radial.
   */
  pulse() {
    if (!this._rendered || !this._dome || !this._wave) return;
    this._dome.classList.remove('is-pulsing');
    this._wave.classList.remove('is-rippling');
    void this._dome.offsetWidth;
    this._dome.classList.add('is-pulsing');
    this._wave.classList.add('is-rippling');
  }

  _playClickSound(isOn) {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      if (!this._audioCtx) this._audioCtx = new Ctx();
      if (this._audioCtx.state === 'suspended') this._audioCtx.resume();

      const now = this._audioCtx.currentTime;
      const osc = this._audioCtx.createOscillator();
      const gain = this._audioCtx.createGain();

      // Clic mecánico táctil corto y limpio
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(isOn ? 320 : 210, now);
      osc.frequency.exponentialRampToValueAtTime(isOn ? 120 : 82, now + 0.042);

      gain.gain.setValueAtTime(0.055, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.048);

      osc.connect(gain);
      gain.connect(this._audioCtx.destination);
      osc.start(now);
      osc.stop(now + 0.052);
    } catch (_) {}
  }

  _render() {
    const weaveId = `${this._uid}-weave`;
    const iconWeaveId = `${this._uid}-icon-weave`;

    this.shadowRoot.innerHTML = `
      <style>
        :host {
          display: inline-block;
          vertical-align: middle;
          line-height: 0;
          user-select: none;
          -webkit-user-select: none;
          -webkit-tap-highlight-color: transparent;
          --size: 180px;
        }

        /* Unidad base escalable: 1em = 1% del tamaño total (--size) */
        .housing {
          position: relative;
          width: var(--size);
          height: var(--size);
          font-size: calc(var(--size) / 100);
          border-radius: 24%;
          border: none;
          padding: 0;
          margin: 0;
          cursor: pointer;
          outline: none;
          display: grid;
          place-items: center;
          transition:
            box-shadow 0.42s cubic-bezier(0.22, 1, 0.36, 1),
            transform 0.2s cubic-bezier(0.22, 1, 0.36, 1),
            background 0.35s ease;
        }

        .housing:focus-visible {
          outline: 2.2em solid rgba(16, 185, 129, 0.55);
          outline-offset: 2.5em;
        }

        /* ==============================================================
           CARCASA EXTERIOR: SQUIRCLE MATE 3D (LIGHT & DARK)
           ============================================================== */
        .housing[data-housing="light"] {
          background:
            radial-gradient(circle at 28% 16%, rgba(255, 255, 255, 0.96) 0%, rgba(240, 242, 246, 0.4) 42%, transparent 72%),
            linear-gradient(155deg, #f5f6f9 0%, #e4e7ed 50%, #cfd4de 100%);
          box-shadow:
            0 12em 24em -6em rgba(18, 24, 38, 0.24),
            0 4em 9em -2em rgba(18, 24, 38, 0.14),
            inset 0 1.8em 2.6em rgba(255, 255, 255, 0.96),
            inset 1.2em 1.2em 2.2em rgba(255, 255, 255, 0.65),
            inset 0 -3.2em 5.5em rgba(140, 149, 166, 0.48),
            inset 0 0 0 0.7em rgba(255, 255, 255, 0.55);
        }

        .housing[data-housing="light"].is-active {
          box-shadow:
            0 12em 26em -5em rgba(18, 24, 38, 0.24),
            0 10em 28em -4em rgba(16, 185, 129, 0.34),
            0 4em 9em -2em rgba(18, 24, 38, 0.12),
            inset 0 1.8em 2.6em rgba(255, 255, 255, 0.98),
            inset 0 -3.2em 5.5em rgba(125, 148, 145, 0.42),
            inset 0 0 0 0.7em rgba(255, 255, 255, 0.65);
        }

        .housing[data-housing="dark"] {
          background:
            radial-gradient(circle at 28% 16%, rgba(255, 255, 255, 0.11) 0%, transparent 56%),
            linear-gradient(155deg, #343943 0%, #242830 52%, #171a20 100%);
          box-shadow:
            0 14em 28em -6em rgba(0, 0, 0, 0.72),
            0 4em 10em -2em rgba(0, 0, 0, 0.52),
            inset 0 1.5em 2.2em rgba(255, 255, 255, 0.16),
            inset 0 -3.2em 5.5em rgba(0, 0, 0, 0.72),
            inset 0 0 0 0.7em rgba(255, 255, 255, 0.06);
        }

        .housing[data-housing="dark"].is-active {
          box-shadow:
            0 14em 28em -6em rgba(0, 0, 0, 0.75),
            0 10em 32em -3em rgba(16, 229, 139, 0.36),
            0 4em 10em -2em rgba(0, 0, 0, 0.5),
            inset 0 1.5em 2.2em rgba(255, 255, 255, 0.19),
            inset 0 -3.2em 5.5em rgba(0, 0, 0, 0.72),
            inset 0 0 0 0.7em rgba(34, 229, 139, 0.16);
        }

        /* ==============================================================
           CAVIDAD CIRCULAR HUNDIDA (WELL) CON AMBIENT OCCLUSION
           ============================================================== */
        .well {
          position: relative;
          width: 75%;
          height: 75%;
          border-radius: 50%;
          display: grid;
          place-items: center;
          transition: box-shadow 0.42s ease, background 0.42s ease;
        }

        .housing[data-housing="light"] .well {
          background: linear-gradient(180deg, #b8bec9 0%, #d4d8e0 55%, #eceff4 100%);
          box-shadow:
            inset 0 4.5em 8em rgba(18, 24, 38, 0.42),
            inset 0 1.5em 3em rgba(18, 24, 38, 0.32),
            0 1.8em 2.6em rgba(255, 255, 255, 0.92),
            0 -1.2em 2.4em rgba(120, 128, 144, 0.32);
        }

        .housing[data-housing="light"].is-active .well {
          box-shadow:
            inset 0 4.5em 8em rgba(4, 60, 42, 0.48),
            inset 0 0 7em rgba(34, 229, 139, 0.42),
            0 1.8em 3em rgba(255, 255, 255, 0.94),
            0 0 6em rgba(16, 185, 129, 0.24);
        }

        .housing[data-housing="dark"] .well {
          background: linear-gradient(180deg, #0b0d11 0%, #15181e 60%, #242832 100%);
          box-shadow:
            inset 0 4.8em 9em rgba(0, 0, 0, 0.92),
            inset 0 1.4em 2.6em rgba(0, 0, 0, 0.8),
            0 1.6em 2.4em rgba(255, 255, 255, 0.11),
            0 -1.2em 2.4em rgba(0, 0, 0, 0.65);
        }

        .housing[data-housing="dark"].is-active .well {
          box-shadow:
            inset 0 4.8em 9em rgba(0, 0, 0, 0.88),
            inset 0 0 8.5em rgba(34, 229, 139, 0.45),
            0 1.6em 2.6em rgba(34, 229, 139, 0.18),
            0 0 8em rgba(16, 185, 129, 0.28);
        }

        /* ==============================================================
           BOTÓN CIRCULAR ABOMBADO (DOME) CON TEXTURA MICRO-TEJIDA 3D
           ============================================================== */
        .dome {
          position: relative;
          width: 90.5%;
          height: 90.5%;
          border-radius: 50%;
          overflow: hidden;
          display: grid;
          place-items: center;
          /* Estado apagado / reposo */
          background:
            radial-gradient(circle at 46% 30%, #4b515d 0%, #2f343e 44%, #1d2027 78%, #111318 100%);
          box-shadow:
            0 3.2em 6em rgba(0, 0, 0, 0.56),
            0 1.2em 2.4em rgba(0, 0, 0, 0.42),
            inset 0 2.2em 4.5em rgba(255, 255, 255, 0.14),
            inset 0 -5.5em 10em rgba(0, 0, 0, 0.68),
            inset 0 0 0 0.8em rgba(0, 0, 0, 0.35);
          transform: scale(1) translateY(0);
          transition:
            transform 0.16s cubic-bezier(0.22, 1, 0.36, 1),
            box-shadow 0.28s ease;
        }

        /* Capa de encendido en verde esmeralda/lima con transición orgánica */
        .dome-green-layer {
          position: absolute;
          inset: 0;
          border-radius: 50%;
          background:
            radial-gradient(circle at 45% 28%, #57ffae 0%, #22e58b 24%, #10b981 55%, #057a55 82%, #024933 100%);
          opacity: 0;
          transition: opacity 0.45s cubic-bezier(0.22, 1, 0.36, 1);
          pointer-events: none;
        }

        .housing.is-active .dome {
          box-shadow:
            0 3.2em 7em rgba(3, 52, 36, 0.62),
            0 0 9em rgba(34, 229, 139, 0.48),
            inset 0 2.6em 5em rgba(210, 255, 232, 0.42),
            inset 0 -5.8em 11em rgba(2, 56, 38, 0.72),
            inset 0 0 0 0.8em rgba(3, 84, 58, 0.45);
        }

        .housing.is-active .dome-green-layer {
          opacity: 1;
        }

        /* Física táctil al presionar: el domo se hunde físicamente */
        .housing:active .dome,
        .housing.is-pressed .dome {
          transform: scale(0.95) translateY(1.2em);
          box-shadow:
            0 1em 2.4em rgba(0, 0, 0, 0.52),
            inset 0 3.5em 7.5em rgba(0, 0, 0, 0.58),
            inset 0 -2em 5em rgba(0, 0, 0, 0.45);
        }

        /* Latido elástico al entrar un producto nuevo */
        .dome.is-pulsing {
          animation: domeHeartbeat 0.52s cubic-bezier(0.22, 1.4, 0.36, 1);
        }

        @keyframes domeHeartbeat {
          0%   { transform: scale(1); }
          28%  { transform: scale(0.935); }
          62%  { transform: scale(1.045); }
          100% { transform: scale(1); }
        }

        /* Textura micro-tejida / knurled 3D (SVG Pattern) */
        .weave-svg {
          position: absolute;
          inset: 0;
          width: 100%;
          height: 100%;
          pointer-events: none;
          mix-blend-mode: overlay;
          opacity: 0.72;
          z-index: 2;
        }

        /* Sombreado esférico perimetral + brillo especular superior */
        .dome-lighting {
          position: absolute;
          inset: 0;
          border-radius: 50%;
          pointer-events: none;
          z-index: 3;
          background:
            radial-gradient(ellipse 58% 36% at 50% 18%, rgba(255, 255, 255, 0.36) 0%, rgba(255, 255, 255, 0.08) 55%, transparent 100%),
            radial-gradient(circle at 50% 50%, transparent 56%, rgba(0, 0, 0, 0.36) 88%, rgba(0, 0, 0, 0.62) 100%);
        }

        /* Onda radial verde al pulsar o encender */
        .pulse-wave {
          position: absolute;
          inset: 0;
          border-radius: 50%;
          pointer-events: none;
          z-index: 4;
          opacity: 0;
          transform: scale(0.25);
          background: radial-gradient(
            circle,
            rgba(255, 255, 255, 0.75) 0%,
            rgba(110, 255, 190, 0.55) 38%,
            rgba(16, 185, 129, 0) 72%
          );
        }

        .pulse-wave.is-rippling {
          animation: radialGreenWave 0.62s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }

        @keyframes radialGreenWave {
          0%   { opacity: 0.95; transform: scale(0.22); }
          100% { opacity: 0; transform: scale(1.38); }
        }

        /* ==============================================================
           ÍCONO VECTORIAL DE TIENDA / MERCADO (CERO TEXTO)
           ============================================================== */
        .store-icon {
          position: relative;
          z-index: 5;
          width: 53%;
          height: 53%;
          pointer-events: none;
          opacity: 0.72;
          filter: drop-shadow(0 2.2em 2.8em rgba(0, 0, 0, 0.45));
          transition: opacity 0.38s ease, transform 0.32s cubic-bezier(0.22, 1, 0.36, 1), filter 0.38s ease;
        }

        .housing.is-active .store-icon {
          opacity: 0.98;
          filter:
            drop-shadow(0 2.2em 3.2em rgba(2, 60, 40, 0.52))
            drop-shadow(0 0 2.5em rgba(255, 255, 255, 0.25));
        }

        .housing:active .store-icon,
        .housing.is-pressed .store-icon {
          transform: scale(0.97);
        }
      </style>

      <button class="housing" type="button" data-housing="light" aria-label="Tienda">
        <span class="well" aria-hidden="true">
          <span class="dome">
            <span class="dome-green-layer"></span>

            <!-- Malla micro-tejida / romboidal 3D sobre el domo -->
            <svg class="weave-svg" viewBox="0 0 200 200" preserveAspectRatio="none">
              <defs>
                <pattern id="${weaveId}" width="8" height="8" patternUnits="userSpaceOnUse">
                  <path d="M0 4 L4 0 L8 4 L4 8 Z" fill="none" stroke="rgba(255,255,255,0.42)" stroke-width="0.95" />
                  <path d="M0 4 L4 8 L8 4" fill="none" stroke="rgba(0,0,0,0.62)" stroke-width="0.95" />
                  <circle cx="4" cy="4" r="0.85" fill="rgba(255,255,255,0.28)" />
                </pattern>
              </defs>
              <circle cx="100" cy="100" r="100" fill="url(#${weaveId})" />
            </svg>

            <span class="dome-lighting"></span>
            <span class="pulse-wave"></span>

            <!-- Ícono de fachada de tienda/mercado con micro-textura sutil -->
            <svg class="store-icon" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
              <defs>
                <pattern id="${iconWeaveId}" width="4.5" height="4.5" patternUnits="userSpaceOnUse">
                  <path d="M0 2.25 L2.25 0 L4.5 2.25 L2.25 4.5 Z" fill="none" stroke="rgba(0,0,0,0.09)" stroke-width="0.65" />
                </pattern>
              </defs>

              <!-- Silueta blanca mate principal -->
              <g fill="#f4f6f8">
                <!-- Barra superior horizontal del techo -->
                <rect x="16" y="13" width="68" height="10" rx="4" />

                <!-- Toldo con 5 franjas redondeadas -->
                <path d="M16 27 H84 L91 49 C91.8 51.8 89.6 54.5 86.7 54.5 C83.8 54.5 81.5 52.3 81.2 49.4 L78.5 34 H72.5 L74.2 49.5 C74.5 52.4 72.2 54.5 69.3 54.5 C66.4 54.5 64.2 52.3 64 49.4 L62.6 34 H55.6 L56 49.5 C56.1 52.4 53.8 54.5 50.9 54.5 C48 54.5 45.7 52.4 45.8 49.5 L46.2 34 H39.2 L37.8 49.4 C37.6 52.3 35.4 54.5 32.5 54.5 C29.6 54.5 27.3 52.4 27.6 49.5 L29.3 34 H23.3 L20.6 49.4 C20.3 52.3 18 54.5 15.1 54.5 C12.2 54.5 10 51.8 10.8 49 L16 27 Z" />

                <!-- Cuerpo de la tienda: ventana izquierda y puerta derecha -->
                <path fill-rule="evenodd" d="M18 58 H82 V82 C82 85.3 79.3 88 76 88 H68 V64 C68 62.3 66.7 61 65 61 H54 C52.3 61 51 62.3 51 64 V88 H24 C20.7 88 18 85.3 18 82 V58 Z M26 63 V76 C26 77.7 27.3 79 29 79 H43 C44.7 79 46 77.7 46 76 V63 C46 61.3 44.7 60 43 60 H29 C27.3 60 26 61.3 26 63 Z" />
              </g>

              <!-- Textura tejida sutil superpuesta sobre el ícono -->
              <g fill="url(#${iconWeaveId})">
                <rect x="16" y="13" width="68" height="10" rx="4" />
                <path d="M16 27 H84 L91 49 C91.8 51.8 89.6 54.5 86.7 54.5 C83.8 54.5 81.5 52.3 81.2 49.4 L78.5 34 H72.5 L74.2 49.5 C74.5 52.4 72.2 54.5 69.3 54.5 C66.4 54.5 64.2 52.3 64 49.4 L62.6 34 H55.6 L56 49.5 C56.1 52.4 53.8 54.5 50.9 54.5 C48 54.5 45.7 52.4 45.8 49.5 L46.2 34 H39.2 L37.8 49.4 C37.6 52.3 35.4 54.5 32.5 54.5 C29.6 54.5 27.3 52.4 27.6 49.5 L29.3 34 H23.3 L20.6 49.4 C20.3 52.3 18 54.5 15.1 54.5 C12.2 54.5 10 51.8 10.8 49 L16 27 Z" />
                <path fill-rule="evenodd" d="M18 58 H82 V82 C82 85.3 79.3 88 76 88 H68 V64 C68 62.3 66.7 61 65 61 H54 C52.3 61 51 62.3 51 64 V88 H24 C20.7 88 18 85.3 18 82 V58 Z M26 63 V76 C26 77.7 27.3 79 29 79 H43 C44.7 79 46 77.7 46 76 V63 C46 61.3 44.7 60 43 60 H29 C27.3 60 26 61.3 26 63 Z" />
              </g>
            </svg>
          </span>
        </span>
      </button>
    `;

    this._housing = this.shadowRoot.querySelector('.housing');
    this._dome = this.shadowRoot.querySelector('.dome');
    this._wave = this.shadowRoot.querySelector('.pulse-wave');

    this._housing.addEventListener('click', () => {
      this._playClickSound(this.isActive);
      if (navigator.vibrate) {
        try { navigator.vibrate(12); } catch (_) {}
      }
      this.dispatchEvent(new CustomEvent('market-click', {
        detail: {
          active: this.isActive,
          count: this.count
        },
        bubbles: true,
        composed: true
      }));
    });

    this._housing.addEventListener('keydown', (e) => {
      if (e.key === ' ' || e.key === 'Enter') {
        this._housing.classList.add('is-pressed');
      }
    });
    this._housing.addEventListener('keyup', () => {
      this._housing.classList.remove('is-pressed');
    });
    this._housing.addEventListener('blur', () => {
      this._housing.classList.remove('is-pressed');
    });
  }

  _sync(allowPulse) {
    const housing = this.getAttribute('housing') === 'dark' ? 'dark' : 'light';
    const rawSize = parseFloat(this.getAttribute('size'));
    const sizePx = Number.isFinite(rawSize) && rawSize >= 24 ? rawSize : 180;
    const currentCount = this.count;
    const activeNow = this.isActive;

    this.style.setProperty('--size', `${sizePx}px`);
    this._housing.setAttribute('data-housing', housing);
    this._housing.classList.toggle('is-active', activeNow);
    this._housing.setAttribute('aria-pressed', String(activeNow));
    this._housing.setAttribute(
      'aria-label',
      activeNow ? `Tienda con productos (${currentCount})` : 'Tienda vacía'
    );

    // Disparar pulso automático al pasar de 0 a >0 o al incrementar count
    if (allowPulse && ((activeNow && !this._wasActive) || currentCount > this._prevCount)) {
      this.pulse();
    }

    this._wasActive = activeNow;
    this._prevCount = currentCount;
  }
}

if (!customElements.get('market-tactile-icon')) {
  customElements.define('market-tactile-icon', MarketTactileIcon);
}
})();

/* ===== División Shop: <market-pill-nav> ===== */
(() => {
/* =========================================================================
 * <market-pill-nav> — Barra de Pestañas Flotante Editorial (Shadow DOM)
 * Atributos:
 *   variant="dark-wave|vibrant|light"  -> estilo visual
 *   layout="desktop|mobile"            -> proporción PC o dock móvil
 *   accent="#e11d38"                   -> color de acento dinámico (hex)
 *   active="inicio"                    -> id de la pestaña activa
 *   items="id:Label:icon:notify|..."   -> formato pipes o JSON array
 * Eventos:
 *   "nav-change"  -> e.detail = { id, label, index }
 *   "brand-click" -> e.detail = { variant, active }
 * ========================================================================= */
class MarketPillNav extends HTMLElement {
  static get observedAttributes() {
    return ['variant', 'layout', 'accent', 'active', 'items'];
  }

  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this._rendered = false;
    this._items = [];
    this._audioCtx = null;
    this._resizeObserver = null;

    // Estado de animación suave para la onda SVG (dark-wave)
    this._waveRaf = null;
    this._currentCx = null;
    this._targetCx = null;
    this._uid = 'mpn-' + Math.random().toString(36).slice(2, 9);
  }

  connectedCallback() {
    if (!this._rendered) {
      this._render();
      this._rendered = true;
    }
    this._syncAll();

    if (typeof ResizeObserver !== 'undefined') {
      this._resizeObserver = new ResizeObserver(() => this._syncGeometry(false));
      this._resizeObserver.observe(this._pill);
    }
  }

  disconnectedCallback() {
    cancelAnimationFrame(this._waveRaf);
    if (this._resizeObserver) this._resizeObserver.disconnect();
  }

  attributeChangedCallback(name, oldVal, newVal) {
    if (!this._rendered || oldVal === newVal) return;
    if (name === 'items') {
      this._buildTabs();
      this._syncGeometry(false);
    } else if (name === 'active') {
      this._updateActiveTab(true);
    } else if (name === 'accent') {
      this._syncAccent();
    } else if (name === 'variant' || name === 'layout') {
      this._syncModeAttributes();
      requestAnimationFrame(() => this._syncGeometry(false));
    }
  }

  _hexToRgb(hex) {
    const clean = (hex || '#e11d38').trim().replace('#', '');
    const full = clean.length === 3
      ? clean.split('').map((c) => c + c).join('')
      : clean.padEnd(6, '0').slice(0, 6);
    const num = parseInt(full, 16);
    if (Number.isNaN(num)) return '225, 29, 56';
    return `${(num >> 16) & 255}, ${(num >> 8) & 255}, ${num & 255}`;
  }

  _parseItems(raw) {
    if (!raw || !raw.trim()) {
      return [
        { id: 'inicio', label: 'Inicio', icon: 'home', notify: false },
        { id: 'buscar', label: 'Buscar', icon: 'search', notify: false },
        { id: 'ofertas', label: 'Ofertas', icon: 'plus', notify: false },
        { id: 'pedidos', label: 'Pedidos', icon: 'bag', notify: true },
        { id: 'guardados', label: 'Guardados', icon: 'user', notify: false }
      ];
    }

    const trimmed = raw.trim();
    if (trimmed.startsWith('[')) {
      try {
        const arr = JSON.parse(trimmed);
        if (Array.isArray(arr) && arr.length) {
          return arr.map((it) => ({
            id: String(it.id || ''),
            label: String(it.label || it.id || ''),
            icon: String(it.icon || 'home'),
            notify: Boolean(it.notify)
          }));
        }
      } catch (_) {}
    }

    return trimmed
      .split('|')
      .map((part) => part.trim())
      .filter(Boolean)
      .map((part) => {
        const [id = '', label = '', icon = 'home', notify = ''] = part.split(':');
        return {
          id: id.trim(),
          label: (label || id).trim(),
          icon: (icon || 'home').trim(),
          notify: notify === '1' || notify === 'true'
        };
      });
  }

  _getTabIcon(name, filled) {
    if (name === 'home') {
      return filled
        ? '<path fill="currentColor" stroke="none" d="M12 3.1c.5 0 1 .2 1.4.5l7.1 6c.6.5.9 1.2.9 2v7.8c0 1.2-1 2.1-2.1 2.1h-4.4a1 1 0 0 1-1-1v-4.7a1.9 1.9 0 0 0-3.8 0v4.7a1 1 0 0 1-1 1H4.7c-1.2 0-2.1-.9-2.1-2.1v-7.8c0-.8.3-1.5.9-2l7.1-6c.4-.3.9-.5 1.4-.5z"/>'
        : '<path d="M3.5 10.6L12 3.5l8.5 7.1"/><path d="M5.5 9.6v9.8a1.6 1.6 0 0 0 1.6 1.6h9.8a1.6 1.6 0 0 0 1.6-1.6V9.6"/><path d="M9.8 21v-5.6a2.2 2.2 0 0 1 4.4 0V21"/>';
    }
    if (name === 'search') {
      return filled
        ? '<circle cx="10.8" cy="10.8" r="6.8" fill="currentColor" fill-opacity="0.24" stroke="currentColor" stroke-width="2.2"/><line x1="16" y1="16" x2="20.6" y2="20.6" stroke="currentColor" stroke-width="2.6"/>'
        : '<circle cx="10.8" cy="10.8" r="6.8"/><line x1="16" y1="16" x2="20.5" y2="20.5"/>';
    }
    if (name === 'plus' || name === 'spark') {
      return filled
        ? '<circle cx="12" cy="12" r="9.2" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="1.8"/><line x1="12" y1="7.5" x2="12" y2="16.5" stroke="currentColor" stroke-width="2.3"/><line x1="7.5" y1="12" x2="16.5" y2="12" stroke="currentColor" stroke-width="2.3"/>'
        : '<line x1="12" y1="5.5" x2="12" y2="18.5"/><line x1="5.5" y1="12" x2="18.5" y2="12"/>';
    }
    if (name === 'bag' || name === 'inbox') {
      return filled
        ? '<path fill="currentColor" stroke="none" d="M7.2 7V6a4.8 4.8 0 0 1 9.6 0v1h2.4a1.6 1.6 0 0 1 1.6 1.7l-.8 10.7A2.6 2.6 0 0 1 17.4 22H6.6A2.6 2.6 0 0 1 4 19.4L3.2 8.7A1.6 1.6 0 0 1 4.8 7h2.4zm1.8 0h6V6a3 3 0 0 0-6 0v1z"/>'
        : '<path d="M6.5 7.5h11l.9 11.4a2 2 0 0 1-2 2.1H7.6a2 2 0 0 1-2-2.1l.9-11.4z"/><path d="M9 7.5V6a3 3 0 0 1 6 0v1.5"/>';
    }
    // user / bookmark
    return filled
      ? '<circle cx="12" cy="8" r="4" fill="currentColor" stroke="none"/><path fill="currentColor" stroke="none" d="M4.6 19.6c0-3.4 3.3-5.8 7.4-5.8s7.4 2.4 7.4 5.8c0 .8-.6 1.4-1.4 1.4H6c-.8 0-1.4-.6-1.4-1.4z"/>'
      : '<circle cx="12" cy="8" r="3.8"/><path d="M5 20c.6-3.4 3.4-5.4 7-5.4s6.4 2 7 5.4"/>';
  }

  _playTick() {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      if (!this._audioCtx) this._audioCtx = new Ctx();
      if (this._audioCtx.state === 'suspended') this._audioCtx.resume();

      const now = this._audioCtx.currentTime;
      const osc = this._audioCtx.createOscillator();
      const gain = this._audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(290, now + 0.032);
      gain.gain.setValueAtTime(0.032, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.036);
      osc.connect(gain);
      gain.connect(this._audioCtx.destination);
      osc.start(now);
      osc.stop(now + 0.04);
    } catch (_) {}
  }

  _render() {
    const gradId = `${this._uid}-wave-grad`;

    this.shadowRoot.innerHTML = `
      <style>
        :host {
          display: block;
          width: 100%;
          max-width: 604px;
          font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "Segoe UI", Roboto, sans-serif;
          user-select: none;
          -webkit-user-select: none;
          -webkit-tap-highlight-color: transparent;
          --accent: #e11d38;
          --accent-rgb: 225, 29, 56;
        }

        :host([layout="mobile"]) {
          max-width: 348px;
        }

        .pill {
          position: relative;
          width: 100%;
          height: 82px;
          border-radius: 999px;
          padding: 0 22px 0 13px;
          box-sizing: border-box;
          display: flex;
          align-items: center;
          gap: 10px;
          overflow: hidden;
          transition:
            background 0.32s ease,
            box-shadow 0.32s ease,
            height 0.28s ease,
            padding 0.28s ease;
        }

        .pill[data-layout="mobile"] {
          height: 68px;
          padding: 0 10px;
          gap: 0;
        }

        /* ==============================================================
           VARIANTE 1: LIGHT (BLANCO EDITORIAL LIMPIO)
           ============================================================== */
        .pill[data-variant="light"] {
          background: #ffffff;
          border: 1px solid rgba(24, 24, 27, 0.045);
          box-shadow:
            0 22px 44px -16px rgba(24, 24, 27, 0.14),
            0 4px 12px -4px rgba(24, 24, 27, 0.06);
          --brand-bg: var(--accent);
          --brand-fg: #ffffff;
          --brand-shadow: 0 8px 18px -6px rgba(var(--accent-rgb), 0.55);
          --tab-fg: #52525b;
          --tab-active-fg: var(--accent);
          --dot-bg: var(--accent);
          --notify-bg: var(--accent);
          --notify-ring: #ffffff;
          --slider-bg: rgba(var(--accent-rgb), 0.09);
          --slider-shadow: inset 0 0 0 1px rgba(var(--accent-rgb), 0.12);
        }

        /* ==============================================================
           VARIANTE 2: VIBRANT (SÓLIDO VIBRANTE ESCULPIDO)
           ============================================================== */
        .pill[data-variant="vibrant"] {
          background: linear-gradient(180deg, rgba(255, 255, 255, 0.08) 0%, rgba(0, 0, 0, 0.08) 100%), var(--accent);
          border: 1px solid rgba(255, 255, 255, 0.14);
          box-shadow:
            0 24px 46px -14px rgba(var(--accent-rgb), 0.45),
            0 6px 14px -4px rgba(0, 0, 0, 0.14),
            inset 0 1px 0 rgba(255, 255, 255, 0.25);
          --brand-bg: #ffffff;
          --brand-fg: var(--accent);
          --brand-shadow: 0 8px 18px -6px rgba(0, 0, 0, 0.22);
          --tab-fg: rgba(255, 255, 255, 0.78);
          --tab-active-fg: #ffffff;
          --dot-bg: #ffffff;
          --notify-bg: #ffffff;
          --notify-ring: var(--accent);
          --slider-bg: rgba(255, 255, 255, 0.18);
          --slider-shadow:
            0 8px 20px -6px rgba(0, 0, 0, 0.22),
            inset 0 1px 0 rgba(255, 255, 255, 0.34);
        }

        /* ==============================================================
           VARIANTE 3: DARK-WAVE (OSCURO CON ONDA CURVA CONTINUA)
           ============================================================== */
        .pill[data-variant="dark-wave"] {
          background: linear-gradient(180deg, #212126 0%, #17171b 100%);
          border: 1px solid rgba(255, 255, 255, 0.06);
          box-shadow:
            0 26px 50px -14px rgba(0, 0, 0, 0.48),
            0 6px 16px -4px rgba(0, 0, 0, 0.32),
            inset 0 1px 0 rgba(255, 255, 255, 0.09);
          --brand-bg: linear-gradient(145deg, #27272d 0%, #17171b 100%);
          --brand-fg: var(--accent);
          --brand-shadow:
            0 6px 14px rgba(0, 0, 0, 0.55),
            inset 0 1px 1px rgba(255, 255, 255, 0.12),
            inset 0 -3px 6px rgba(0, 0, 0, 0.55);
          --tab-fg: #8d8d97;
          --tab-active-fg: var(--accent);
          --dot-bg: var(--accent);
          --notify-bg: var(--accent);
          --notify-ring: #1b1b20;
          --slider-bg: transparent;
          --slider-shadow: none;
        }

        /* ==============================================================
           BOTÓN CIRCULAR DE MARCA (IZQUIERDA)
           ============================================================== */
        .brand-btn {
          position: relative;
          z-index: 3;
          width: 56px;
          height: 56px;
          border-radius: 50%;
          border: none;
          padding: 0;
          flex-shrink: 0;
          cursor: pointer;
          outline: none;
          display: grid;
          place-items: center;
          background: var(--brand-bg);
          color: var(--brand-fg);
          box-shadow: var(--brand-shadow);
          transition: transform 0.2s cubic-bezier(0.22, 1, 0.36, 1), background 0.3s ease, color 0.3s ease;
        }

        .brand-btn:hover {
          transform: scale(1.05);
        }

        .brand-btn:active {
          transform: scale(0.94);
        }

        .brand-btn:focus-visible {
          box-shadow: 0 0 0 2px rgba(var(--accent-rgb), 0.75);
        }

        .pill[data-layout="mobile"] .brand-btn {
          display: none;
        }

        .brand-svg {
          width: 24px;
          height: 24px;
          fill: currentColor;
        }

        /* ==============================================================
           INDICADOR DESLIZANTE (LIGHT Y VIBRANT) + ONDA SVG (DARK-WAVE)
           ============================================================== */
        .slider-bg {
          position: absolute;
          top: 9px;
          bottom: 9px;
          left: 0;
          width: 0;
          border-radius: 20px;
          background: var(--slider-bg);
          box-shadow: var(--slider-shadow);
          pointer-events: none;
          z-index: 1;
          opacity: 0;
          will-change: transform, width;
        }

        .pill[data-layout="mobile"] .slider-bg {
          top: 7px;
          bottom: 7px;
          border-radius: 18px;
        }

        .slider-bg.is-animated {
          transition:
            transform 0.38s cubic-bezier(0.32, 1.2, 0.56, 1),
            width 0.38s cubic-bezier(0.32, 1.2, 0.56, 1),
            opacity 0.2s ease;
        }

        .pill[data-variant="dark-wave"] .slider-bg {
          display: none;
        }

        /* Capa SVG para la onda continua de dark-wave */
        .wave-svg {
          position: absolute;
          inset: 0;
          width: 100%;
          height: 100%;
          pointer-events: none;
          z-index: 2;
          display: none;
          overflow: visible;
        }

        .pill[data-variant="dark-wave"] .wave-svg {
          display: block;
        }

        .wave-glow {
          fill: none;
          stroke: var(--accent);
          stroke-width: 5;
          stroke-linecap: round;
          opacity: 0.28;
          filter: blur(4px);
        }

        .wave-line {
          fill: none;
          stroke: url(#${gradId});
          stroke-width: 2.2;
          stroke-linecap: round;
        }

        /* ==============================================================
           CONTENEDOR DE PESTAÑAS
           ============================================================== */
        .tabs {
          position: relative;
          z-index: 3;
          flex: 1;
          height: 100%;
          display: grid;
          grid-template-columns: repeat(5, minmax(0, 1fr));
          align-items: center;
        }

        .tab {
          position: relative;
          height: 100%;
          border: none;
          background: transparent;
          color: var(--tab-fg);
          font-family: inherit;
          padding: 0 4px;
          cursor: pointer;
          outline: none;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 4px;
          transition: color 0.25s ease, transform 0.16s ease;
        }

        .tab:active {
          transform: scale(0.94);
        }

        .tab:focus-visible {
          box-shadow: inset 0 0 0 2px rgba(var(--accent-rgb), 0.55);
          border-radius: 16px;
        }

        .tab[aria-current="page"] {
          color: var(--tab-active-fg);
        }

        .pill[data-variant="dark-wave"] .tab[aria-current="page"] .tab-label {
          color: #ffffff;
        }

        .icon-wrap {
          position: relative;
          width: 22px;
          height: 22px;
          display: grid;
          place-items: center;
          transition: transform 0.28s cubic-bezier(0.34, 1.56, 0.64, 1);
        }

        .tab[aria-current="page"] .icon-wrap {
          transform: translateY(-1.5px) scale(1.06);
        }

        .tab-svg {
          width: 21px;
          height: 21px;
          fill: none;
          stroke: currentColor;
          stroke-width: 1.85;
          stroke-linecap: round;
          stroke-linejoin: round;
        }

        .pill[data-layout="mobile"] .tab-svg {
          width: 20px;
          height: 20px;
        }

        .tab-label {
          font-size: 11px;
          font-weight: 600;
          letter-spacing: 0.01em;
          line-height: 1;
          white-space: nowrap;
          transition: color 0.25s ease;
        }

        .pill[data-layout="mobile"] .tab-label {
          font-size: 10px;
        }

        /* Punto activo sutil debajo del texto */
        .active-dot {
          width: 4.5px;
          height: 4.5px;
          border-radius: 50%;
          background: var(--dot-bg);
          opacity: 0;
          transform: scale(0);
          transition: opacity 0.25s ease, transform 0.3s cubic-bezier(0.34, 1.56, 0.64, 1);
        }

        .tab[aria-current="page"] .active-dot {
          opacity: 1;
          transform: scale(1);
        }

        .pill[data-variant="dark-wave"] .tab[aria-current="page"] .active-dot {
          box-shadow: 0 0 7px var(--accent);
        }

        /* Punto de notificación (badge dot) */
        .notify-dot {
          position: absolute;
          top: -2px;
          right: -3px;
          width: 7.5px;
          height: 7.5px;
          border-radius: 50%;
          background: var(--notify-bg);
          box-shadow: 0 0 0 2px var(--notify-ring);
          animation: notifyPulse 2.4s ease-in-out infinite;
        }

        @keyframes notifyPulse {
          0%, 100% { transform: scale(1); opacity: 1; }
          50% { transform: scale(1.22); opacity: 0.85; }
        }
      </style>

      <nav class="pill" data-variant="dark-wave" data-layout="desktop" aria-label="Navegación principal">
        <!-- Indicador deslizante para light y vibrant -->
        <span class="slider-bg" aria-hidden="true"></span>

        <!-- Onda SVG continua para dark-wave -->
        <svg class="wave-svg" aria-hidden="true">
          <defs>
            <linearGradient id="${gradId}" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" style="stop-color: var(--accent)" stop-opacity="0.12" />
              <stop offset="12%" style="stop-color: var(--accent)" stop-opacity="0.95" />
              <stop offset="88%" style="stop-color: var(--accent)" stop-opacity="0.95" />
              <stop offset="100%" style="stop-color: var(--accent)" stop-opacity="0.12" />
            </linearGradient>
          </defs>
          <path class="wave-glow" d=""></path>
          <path class="wave-line" d=""></path>
        </svg>

        <!-- Botón circular de marca -->
        <button class="brand-btn" type="button" aria-label="Ir al inicio de la tienda">
          <svg class="brand-svg" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4.5 4h15a1 1 0 0 1 .96.73l1.2 4.2a2.7 2.7 0 0 1-2.6 3.45 2.68 2.68 0 0 1-2.06-.96 2.68 2.68 0 0 1-4.12 0 2.68 2.68 0 0 1-4.12 0 2.68 2.68 0 0 1-2.06.96 2.7 2.7 0 0 1-2.6-3.45l1.2-4.2A1 1 0 0 1 4.5 4zM5.5 13.8h13v5a2 2 0 0 1-2 2h-3.2v-4.2a1.3 1.3 0 0 0-2.6 0v4.2H7.5a2 2 0 0 1-2-2v-5z"/>
          </svg>
        </button>

        <!-- Pestañas -->
        <div class="tabs" role="tablist"></div>
      </nav>
    `;

    this._pill = this.shadowRoot.querySelector('.pill');
    this._slider = this.shadowRoot.querySelector('.slider-bg');
    this._waveSvg = this.shadowRoot.querySelector('.wave-svg');
    this._waveGlow = this.shadowRoot.querySelector('.wave-glow');
    this._waveLine = this.shadowRoot.querySelector('.wave-line');
    this._brandBtn = this.shadowRoot.querySelector('.brand-btn');
    this._tabsWrap = this.shadowRoot.querySelector('.tabs');

    this._brandBtn.addEventListener('click', () => {
      this._playTick();
      this.dispatchEvent(new CustomEvent('brand-click', {
        detail: {
          variant: this.getAttribute('variant') || 'dark-wave',
          active: this.getAttribute('active') || ''
        },
        bubbles: true,
        composed: true
      }));
    });
  }

  _syncAll() {
    this._syncAccent();
    this._syncModeAttributes();
    this._buildTabs();
    requestAnimationFrame(() => this._syncGeometry(false));
  }

  _syncAccent() {
    const hex = this.getAttribute('accent') || '#e11d38';
    this.style.setProperty('--accent', hex);
    this.style.setProperty('--accent-rgb', this._hexToRgb(hex));
  }

  _syncModeAttributes() {
    const v = this.getAttribute('variant') || 'dark-wave';
    const validVariant = ['dark-wave', 'vibrant', 'light'].includes(v) ? v : 'dark-wave';
    const layout = this.getAttribute('layout') === 'mobile' ? 'mobile' : 'desktop';
    this._pill.setAttribute('data-variant', validVariant);
    this._pill.setAttribute('data-layout', layout);
  }

  _buildTabs() {
    this._items = this._parseItems(this.getAttribute('items'));
    this._tabsWrap.style.gridTemplateColumns = `repeat(${this._items.length}, minmax(0, 1fr))`;
    this._tabsWrap.innerHTML = '';

    const activeId = this.getAttribute('active') || (this._items[0] && this._items[0].id) || '';

    this._items.forEach((item, index) => {
      const isCurrent = item.id === activeId;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'tab';
      btn.dataset.id = item.id;
      btn.dataset.icon = item.icon;
      btn.dataset.index = String(index);
      if (isCurrent) btn.setAttribute('aria-current', 'page');

      btn.innerHTML = `
        <span class="icon-wrap">
          <svg class="tab-svg" viewBox="0 0 24 24" aria-hidden="true">${this._getTabIcon(item.icon, isCurrent)}</svg>
          ${item.notify ? '<span class="notify-dot" aria-hidden="true"></span>' : ''}
        </span>
        <span class="tab-label">${String(item.label).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))}</span>
        <span class="active-dot" aria-hidden="true"></span>
      `;

      btn.addEventListener('click', () => {
        this._playTick();
        if (this.getAttribute('active') !== item.id) {
          this.setAttribute('active', item.id);
        } else {
          this._updateActiveTab(true);
        }

        this.dispatchEvent(new CustomEvent('nav-change', {
          detail: { id: item.id, label: item.label, index },
          bubbles: true,
          composed: true
        }));
      });

      this._tabsWrap.appendChild(btn);
    });
  }

  _updateActiveTab(animate) {
    const activeId = this.getAttribute('active') || (this._items[0] && this._items[0].id) || '';
    const buttons = this._tabsWrap.querySelectorAll('.tab');

    buttons.forEach((btn) => {
      const isCurrent = btn.dataset.id === activeId;
      if (isCurrent) btn.setAttribute('aria-current', 'page');
      else btn.removeAttribute('aria-current');

      const svg = btn.querySelector('.tab-svg');
      if (svg) svg.innerHTML = this._getTabIcon(btn.dataset.icon, isCurrent);
    });

    this._syncGeometry(animate);
  }

  _syncGeometry(animate) {
    const activeBtn = this._tabsWrap.querySelector('.tab[aria-current="page"]') || this._tabsWrap.querySelector('.tab');
    if (!activeBtn) return;

    const pillRect = this._pill.getBoundingClientRect();
    const btnRect = activeBtn.getBoundingClientRect();
    if (!pillRect.width || !btnRect.width) return;

    const relLeft = btnRect.left - pillRect.left;
    const centerX = relLeft + btnRect.width / 2;

    // 1. Posicionar tarjeta deslizante (light / vibrant)
    const padX = this._pill.getAttribute('data-layout') === 'mobile' ? 4 : 8;
    const sliderW = Math.max(44, btnRect.width - padX * 2);
    const sliderX = relLeft + (btnRect.width - sliderW) / 2;

    this._slider.classList.toggle('is-animated', Boolean(animate));
    this._slider.style.width = `${sliderW.toFixed(1)}px`;
    this._slider.style.transform = `translateX(${sliderX.toFixed(1)}px)`;
    this._slider.style.opacity = '1';

    // 2. Actualizar vista SVG y animar onda continua (dark-wave)
    this._waveSvg.setAttribute('viewBox', `0 0 ${pillRect.width} ${pillRect.height}`);
    this._targetCx = centerX;

    if (!animate || this._currentCx === null) {
      cancelAnimationFrame(this._waveRaf);
      this._currentCx = centerX;
      this._drawWave(pillRect.width, pillRect.height, centerX, btnRect.width);
    } else {
      this._animateWave(pillRect.width, pillRect.height, btnRect.width);
    }
  }

  _animateWave(width, height, tabWidth) {
    cancelAnimationFrame(this._waveRaf);
    const step = () => {
      const diff = this._targetCx - this._currentCx;
      if (Math.abs(diff) < 0.35) {
        this._currentCx = this._targetCx;
        this._drawWave(width, height, this._currentCx, tabWidth);
        return;
      }
      this._currentCx += diff * 0.22;
      this._drawWave(width, height, this._currentCx, tabWidth);
      this._waveRaf = requestAnimationFrame(step);
    };
    this._waveRaf = requestAnimationFrame(step);
  }

  _drawWave(W, H, cx, tabWidth) {
    const isMobile = this._pill.getAttribute('data-layout') === 'mobile';
    const startX = isMobile ? 16 : 68;
    const endX = W - 20;
    const baseY = H - 5.5;
    const topY = 5.5;

    const halfArch = Math.min(tabWidth * 0.62, isMobile ? 42 : 54);
    const leftFoot = Math.max(startX + 2, cx - halfArch);
    const rightFoot = Math.min(endX - 2, cx + halfArch);

    const c1x = leftFoot + (cx - leftFoot) * 0.48;
    const c2x = leftFoot + (cx - leftFoot) * 0.36;
    const c3x = cx + (rightFoot - cx) * 0.64;
    const c4x = cx + (rightFoot - cx) * 0.52;

    const d = [
      `M ${startX.toFixed(1)} ${baseY.toFixed(1)}`,
      `L ${leftFoot.toFixed(1)} ${baseY.toFixed(1)}`,
      `C ${c1x.toFixed(1)} ${baseY.toFixed(1)}, ${c2x.toFixed(1)} ${topY.toFixed(1)}, ${cx.toFixed(1)} ${topY.toFixed(1)}`,
      `C ${c3x.toFixed(1)} ${topY.toFixed(1)}, ${c4x.toFixed(1)} ${baseY.toFixed(1)}, ${rightFoot.toFixed(1)} ${baseY.toFixed(1)}`,
      `L ${endX.toFixed(1)} ${baseY.toFixed(1)}`
    ].join(' ');

    this._waveGlow.setAttribute('d', d);
    this._waveLine.setAttribute('d', d);
  }
}

if (!customElements.get('market-pill-nav')) {
  customElements.define('market-pill-nav', MarketPillNav);
}
})();

/* #####################################################################
 * DIVISIÓN ARTISAN — tienda cálida (crema / espresso / caramelo)
 * ##################################################################### */
/**
 * Artisan UI — 6 Web Components encapsulados con Shadow DOM (Vanilla JS)
 * Componentes incluidos:
 *   1. <artisan-search-bar>
 *   2. <artisan-category-pills>
 *   3. <artisan-popout-card>
 *   4. <artisan-curved-hero>
 *   5. <artisan-variant-stepper>
 *   6. <artisan-checkout-bar>
 */
(() => {
  const FONT_STACK = "'Plus Jakarta Sans', system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";

  /* =========================================================================
   * 1. <artisan-search-bar>
   * Atributos: placeholder, value
   * Evento: "search-change" -> e.detail = { query }
   * ========================================================================= */
  class ArtisanSearchBar extends HTMLElement {
    static get observedAttributes() {
      return ['placeholder', 'value'];
    }

    constructor() {
      super();
      this.attachShadow({ mode: 'open' });
      this._rendered = false;
    }

    connectedCallback() {
      if (!this._rendered) {
        this._render();
        this._rendered = true;
      }
      this._sync();
    }

    attributeChangedCallback() {
      if (this._rendered) this._sync();
    }

    _render() {
      this.shadowRoot.innerHTML = `
        <style>
          :host {
            display: block;
            width: 100%;
            font-family: ${FONT_STACK};
          }
          .field {
            position: relative;
            width: 100%;
            height: 50px;
            border-radius: 999px;
            background: #F3F1EE;
            border: 1px solid transparent;
            padding: 5px 5px 5px 20px;
            box-sizing: border-box;
            display: flex;
            align-items: center;
            gap: 6px;
            transition: background-color 0.2s ease, border-color 0.2s ease, box-shadow 0.2s ease;
          }
          .field:focus-within {
            background: #FFFFFF;
            border-color: rgba(200, 153, 107, 0.55);
            box-shadow: 0 8px 20px -12px rgba(28, 22, 18, 0.16);
          }
          input {
            flex: 1;
            min-width: 0;
            border: none;
            background: transparent;
            outline: none;
            font-family: inherit;
            font-size: 13.5px;
            font-weight: 500;
            color: #1C1612;
          }
          input::placeholder {
            color: #8B8178;
            font-weight: 400;
          }
          .clear-btn {
            width: 26px;
            height: 26px;
            border-radius: 50%;
            border: none;
            background: rgba(28, 22, 18, 0.06);
            color: #8B8178;
            cursor: pointer;
            display: none;
            place-items: center;
            padding: 0;
            flex-shrink: 0;
            transition: background-color 0.16s ease, color 0.16s ease;
          }
          .clear-btn.is-visible {
            display: grid;
          }
          .clear-btn:hover {
            background: rgba(28, 22, 18, 0.12);
            color: #1C1612;
          }
          .clear-btn svg {
            width: 13px;
            height: 13px;
            fill: none;
            stroke: currentColor;
            stroke-width: 1.9;
            stroke-linecap: round;
          }
          .search-btn {
            width: 40px;
            height: 40px;
            border-radius: 50%;
            border: none;
            background: #C8996B;
            color: #FFFFFF;
            cursor: pointer;
            display: grid;
            place-items: center;
            flex-shrink: 0;
            transition: background-color 0.2s ease, transform 0.15s ease;
          }
          .search-btn:hover {
            background: #B88656;
          }
          .search-btn:active {
            transform: scale(0.94);
          }
          .search-btn svg {
            width: 17px;
            height: 17px;
            fill: none;
            stroke: currentColor;
            stroke-width: 1.9;
            stroke-linecap: round;
            stroke-linejoin: round;
          }
        </style>
        <div class="field">
          <input type="text" autocomplete="off" spellcheck="false" />
          <button type="button" class="clear-btn" aria-label="Limpiar búsqueda">
            <svg viewBox="0 0 24 24">
              <line x1="18" y1="6" x2="6" y2="18"></line>
              <line x1="6" y1="6" x2="18" y2="18"></line>
            </svg>
          </button>
          <button type="button" class="search-btn" aria-label="Buscar">
            <svg viewBox="0 0 24 24">
              <circle cx="11" cy="11" r="7"></circle>
              <line x1="16.5" y1="16.5" x2="21" y2="21"></line>
            </svg>
          </button>
        </div>
      `;

      this._input = this.shadowRoot.querySelector('input');
      this._clearBtn = this.shadowRoot.querySelector('.clear-btn');
      this._searchBtn = this.shadowRoot.querySelector('.search-btn');

      const emit = () => {
        const query = this._input.value;
        this._clearBtn.classList.toggle('is-visible', query.length > 0);
        this.dispatchEvent(new CustomEvent('search-change', {
          detail: { query },
          bubbles: true,
          composed: true
        }));
      };

      this._input.addEventListener('input', emit);
      this._clearBtn.addEventListener('click', () => {
        this._input.value = '';
        this._input.focus();
        emit();
      });
      this._searchBtn.addEventListener('click', () => {
        this._input.focus();
        emit();
      });
    }

    _sync() {
      this._input.placeholder = this.getAttribute('placeholder') || 'Buscar...';
      if (this.hasAttribute('value') && this._input.value !== this.getAttribute('value')) {
        this._input.value = this.getAttribute('value') || '';
        this._clearBtn.classList.toggle('is-visible', this._input.value.length > 0);
      }
    }
  }

  /* =========================================================================
   * 2. <artisan-category-pills>
   * Atributos: active="Todos", items="Todos:grid|Cappuccino:cup|..."
   * Evento: "category-change" -> e.detail = { category }
   * ========================================================================= */
  class ArtisanCategoryPills extends HTMLElement {
    static get observedAttributes() {
      return ['active', 'items'];
    }

    constructor() {
      super();
      this.attachShadow({ mode: 'open' });
      this._rendered = false;
    }

    connectedCallback() {
      if (!this._rendered) {
        this._render();
        this._rendered = true;
      }
      this._build();
    }

    attributeChangedCallback() {
      if (this._rendered) this._build();
    }

    _getIcon(name) {
      const map = {
        grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"></rect><rect x="14" y="3" width="7" height="7" rx="1.5"></rect><rect x="3" y="14" width="7" height="7" rx="1.5"></rect><rect x="14" y="14" width="7" height="7" rx="1.5"></rect>',
        cup: '<path d="M4 9h12v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V9z"></path><path d="M16 10h2a2 2 0 0 1 0 4h-2"></path>',
        glass: '<path d="M6 6h12l-1.4 13.5a1.5 1.5 0 0 1-1.5 1.5H8.9a1.5 1.5 0 0 1-1.5-1.5L6 6z"></path><line x1="5" y1="6" x2="19" y2="6"></line>',
        drop: '<path d="M12 3.5c-4 5.2-6 8.2-6 11a6 6 0 0 0 12 0c0-2.8-2-5.8-6-11z"></path>',
        leaf: '<path d="M19 5c-7 0-12 4.5-12 12 0 1 .2 2 .5 2.5C15 19.5 19 14.5 19 5z"></path><path d="M7 19.5c2-3 5-6 9-8.5"></path>'
      };
      return map[name] || map.cup;
    }

    _parseItems(raw) {
      if (!raw || !raw.trim()) {
        return [
          { name: 'Todos', icon: 'grid' },
          { name: 'Cappuccino', icon: 'cup' },
          { name: 'Latte', icon: 'glass' },
          { name: 'Espresso', icon: 'drop' },
          { name: 'Matcha', icon: 'leaf' }
        ];
      }
      return raw.split('|').map((chunk) => {
        const [name = '', icon = 'cup'] = chunk.split(':');
        return { name: name.trim(), icon: icon.trim() };
      }).filter((c) => c.name);
    }

    _render() {
      this.shadowRoot.innerHTML = `
        <style>
          :host {
            display: block;
            width: 100%;
            font-family: ${FONT_STACK};
          }
          .strip {
            display: flex;
            align-items: center;
            gap: 8px;
            overflow-x: auto;
            padding: 2px 2px 4px;
            scrollbar-width: none;
            -webkit-overflow-scrolling: touch;
          }
          .strip::-webkit-scrollbar { display: none; }
          .pill {
            border: none;
            background: #F3F1EE;
            color: #1C1612;
            font-family: inherit;
            font-size: 12.5px;
            font-weight: 600;
            height: 36px;
            padding: 0 14px;
            border-radius: 999px;
            cursor: pointer;
            display: inline-flex;
            align-items: center;
            gap: 7px;
            white-space: nowrap;
            flex-shrink: 0;
            transition: background-color 0.22s ease, color 0.22s ease, transform 0.14s ease;
          }
          .pill:hover:not(.is-active) {
            background: #EAE6E1;
          }
          .pill:active {
            transform: scale(0.96);
          }
          .pill svg {
            width: 14px;
            height: 14px;
            fill: none;
            stroke: currentColor;
            stroke-width: 1.75;
            stroke-linecap: round;
            stroke-linejoin: round;
          }
          .pill.is-active {
            background: #C8996B;
            color: #FFFFFF;
          }
        </style>
        <div class="strip" role="tablist" aria-label="Categorías"></div>
      `;
      this._strip = this.shadowRoot.querySelector('.strip');
    }

    _build() {
      const items = this._parseItems(this.getAttribute('items'));
      const active = this.getAttribute('active') || items[0].name;
      this._strip.innerHTML = '';

      items.forEach((cat) => {
        const isCurrent = cat.name === active;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `pill ${isCurrent ? 'is-active' : ''}`;
        btn.setAttribute('role', 'tab');
        btn.setAttribute('aria-selected', String(isCurrent));
        btn.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${this._getIcon(cat.icon)}</svg><span>${String(cat.name).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))}</span>`;
        btn.addEventListener('click', () => {
          this.setAttribute('active', cat.name);
          this.dispatchEvent(new CustomEvent('category-change', {
            detail: { category: cat.name },
            bubbles: true,
            composed: true
          }));
        });
        this._strip.appendChild(btn);
      });
    }
  }

  /* =========================================================================
   * 3. <artisan-popout-card>
   * Atributos: item-id, src, fit="circle|cutout", title, rating, meta, price,
   *            editable, selected
   * Eventos: "card-select", "quick-add", "image-upload" ({ id, file, url })
   * ========================================================================= */
  class ArtisanPopoutCard extends HTMLElement {
    static get observedAttributes() {
      return ['item-id', 'src', 'fit', 'name', 'title', 'rating', 'meta', 'price', 'editable', 'selected'];
    }

    constructor() {
      super();
      this.attachShadow({ mode: 'open' });
      this._rendered = false;
      this._hasError = false;
    }

    connectedCallback() {
      this._migrateTitle();
      if (!this._rendered) {
        this._render();
        this._rendered = true;
      }
      this._sync();
    }

    attributeChangedCallback() {
      if (this._migrateTitle()) return;
      if (this._rendered) this._sync();
    }

    _migrateTitle() {
      // "title" muestra un tooltip nativo del navegador: se pasa a "name"
      if (this.hasAttribute('title')) {
        const t = this.getAttribute('title');
        this.removeAttribute('title');
        if (!this.hasAttribute('name')) this.setAttribute('name', t);
        return true;
      }
      return false;
    }

    _handleFile(file) {
      if (!file || !file.type.startsWith('image/')) return;
      const url = URL.createObjectURL(file);
      this._hasError = false;
      this.setAttribute('src', url);
      this.dispatchEvent(new CustomEvent('image-upload', {
        detail: { id: this.getAttribute('item-id') || '', file, url },
        bubbles: true,
        composed: true
      }));
    }

    _render() {
      this.shadowRoot.innerHTML = `
        <style>
          :host {
            display: block;
            width: 100%;
            font-family: ${FONT_STACK};
            user-select: none;
            -webkit-user-select: none;
          }
          .wrap {
            position: relative;
            padding-top: 72px;
            cursor: pointer;
          }

          /* Contenedor de imagen flotante (sobresale ~45% fuera del borde superior) */
          .media-slot {
            position: absolute;
            top: 0;
            left: 50%;
            transform: translateX(-50%);
            width: 156px;
            height: 156px;
            z-index: 3;
            display: grid;
            place-items: center;
            transition: transform 0.34s cubic-bezier(0.22, 1, 0.36, 1);
          }
          .wrap:hover .media-slot {
            transform: translateX(-50%) translateY(-4px);
          }

          /* Encuadre 1: Circular con borde limpio y sombra de contacto realista */
          .media-frame {
            position: relative;
            width: 100%;
            height: 100%;
            display: grid;
            place-items: center;
            transition: border-radius 0.25s ease, box-shadow 0.25s ease, border-color 0.25s ease;
          }
          .media-frame[data-fit="circle"] {
            border-radius: 50%;
            overflow: hidden;
            background: #EAE6E1;
            border: 3px solid rgba(255, 255, 255, 0.94);
            box-shadow:
              0 20px 36px -10px rgba(24, 12, 5, 0.38),
              0 6px 14px -4px rgba(24, 12, 5, 0.2);
          }
          .media-frame[data-fit="circle"] .product-img {
            width: 100%;
            height: 100%;
            object-fit: cover;
            display: block;
          }

          /* Encuadre 2: PNG sin fondo flotando libremente con drop-shadow realista */
          .media-frame[data-fit="cutout"] {
            border-radius: 20px;
            overflow: visible;
            background: transparent;
            border: none;
            box-shadow: none;
          }
          .media-frame[data-fit="cutout"] .product-img {
            width: 100%;
            height: 100%;
            object-fit: contain;
            display: block;
            filter:
              drop-shadow(0 20px 18px rgba(24, 12, 5, 0.36))
              drop-shadow(0 6px 8px rgba(24, 12, 5, 0.18));
          }

          .product-img.is-hidden {
            display: none !important;
          }

          /* Placeholder elegante de estudio cuando no hay imagen o falla la carga */
          .placeholder {
            width: 100%;
            height: 100%;
            border-radius: 50%;
            background: #F3F1EE;
            border: 1.5px dashed #B9AFA5;
            display: none;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            gap: 6px;
            color: #8B8178;
            font-size: 11.5px;
            font-weight: 600;
            text-align: center;
            padding: 12px;
            box-sizing: border-box;
          }
          .placeholder.is-visible {
            display: flex;
          }
          .placeholder svg {
            width: 22px;
            height: 22px;
            fill: none;
            stroke: currentColor;
            stroke-width: 1.75;
            stroke-linecap: round;
            stroke-linejoin: round;
          }

          /* Indicador sutil en hover / drag & drop para subir imagen real */
          .upload-hint {
            position: absolute;
            inset: 0;
            border-radius: 50%;
            background: rgba(28, 22, 18, 0.48);
            backdrop-filter: blur(4px);
            -webkit-backdrop-filter: blur(4px);
            color: #FFFFFF;
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            gap: 5px;
            font-size: 11px;
            font-weight: 600;
            opacity: 0;
            pointer-events: none;
            transition: opacity 0.2s ease;
          }
          .media-frame[data-fit="cutout"] .upload-hint {
            border-radius: 20px;
          }
          .upload-hint svg {
            width: 18px;
            height: 18px;
            fill: none;
            stroke: currentColor;
            stroke-width: 1.75;
            stroke-linecap: round;
            stroke-linejoin: round;
          }
          .media-slot[data-editable="true"]:hover .upload-hint,
          .media-slot.is-dragover .upload-hint {
            opacity: 1;
          }
          .media-slot.is-dragover .media-frame {
            outline: 2px dashed #C8996B;
            outline-offset: 4px;
          }

          /* Cuerpo de tarjeta Espresso profundo */
          .card {
            position: relative;
            border-radius: 28px;
            padding: 96px 20px 20px;
            background: linear-gradient(160deg, #684023 0%, #3A1F0D 58%, #1C0D05 100%);
            color: #FFFFFF;
            box-shadow:
              0 22px 40px -16px rgba(28, 13, 5, 0.48),
              inset 0 1px 0 rgba(255, 255, 255, 0.14);
            display: flex;
            flex-direction: column;
            gap: 10px;
            transition: box-shadow 0.28s ease;
          }
          .card.is-selected {
            box-shadow:
              0 24px 44px -14px rgba(28, 13, 5, 0.56),
              0 0 0 1.5px rgba(200, 153, 107, 0.72),
              inset 0 1px 0 rgba(255, 255, 255, 0.18);
          }

          .title {
            margin: 0;
            font-size: 19px;
            font-weight: 700;
            letter-spacing: -0.025em;
            line-height: 1.18;
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
          }

          .rating-pill {
            align-self: flex-start;
            display: inline-flex;
            align-items: center;
            gap: 5px;
            padding: 4px 10px;
            border-radius: 999px;
            background: rgba(255, 255, 255, 0.14);
            backdrop-filter: blur(8px);
            -webkit-backdrop-filter: blur(8px);
            font-size: 12px;
            font-weight: 600;
            font-variant-numeric: tabular-nums;
          }
          .rating-pill svg {
            width: 11px;
            height: 11px;
            fill: #FFFFFF;
          }

          .meta {
            font-size: 12.5px;
            color: rgba(255, 255, 255, 0.64);
            font-weight: 400;
          }
          .meta strong {
            color: rgba(255, 255, 255, 0.94);
            font-weight: 600;
          }

          .footer {
            margin-top: 6px;
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 12px;
          }
          .price {
            font-size: 18px;
            font-weight: 700;
            letter-spacing: -0.02em;
            font-variant-numeric: tabular-nums;
          }
          .add-btn {
            width: 44px;
            height: 44px;
            border-radius: 50%;
            border: none;
            background: #FFFFFF;
            color: #C8996B;
            cursor: pointer;
            display: grid;
            place-items: center;
            padding: 0;
            box-shadow: 0 8px 18px rgba(0, 0, 0, 0.24);
            transition: transform 0.22s cubic-bezier(0.34, 1.56, 0.64, 1), background-color 0.2s ease, color 0.2s ease;
          }
          .add-btn:hover {
            transform: scale(1.07);
          }
          .add-btn:active {
            transform: scale(0.92);
          }
          .add-btn.is-confirmed {
            background: #C8996B;
            color: #FFFFFF;
            transform: scale(1.05);
          }
          .add-btn svg {
            width: 19px;
            height: 19px;
            fill: none;
            stroke: currentColor;
            stroke-width: 2;
            stroke-linecap: round;
            stroke-linejoin: round;
          }
        </style>

        <div class="wrap" role="button" tabindex="0">
          <input class="file-input" type="file" accept="image/jpeg,image/png,image/webp" hidden />

          <div class="media-slot" data-editable="true" title="Haz clic o arrastra una foto para reemplazar">
            <div class="media-frame" data-fit="circle">
              <img class="product-img" alt="" loading="lazy" />
              <div class="placeholder" aria-hidden="true">
                <svg viewBox="0 0 24 24">
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
                  <polyline points="17 8 12 3 7 8"></polyline>
                  <line x1="12" y1="3" x2="12" y2="15"></line>
                </svg>
                <span>Subir foto</span>
              </div>
              <div class="upload-hint" aria-hidden="true">
                <svg viewBox="0 0 24 24">
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
                  <polyline points="17 8 12 3 7 8"></polyline>
                  <line x1="12" y1="3" x2="12" y2="15"></line>
                </svg>
                <span>Subir foto</span>
              </div>
            </div>
          </div>

          <article class="card">
            <h3 class="title"></h3>
            <span class="rating-pill">
              <svg viewBox="0 0 24 24"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
              <span class="rating-val"></span>
            </span>
            <div class="meta">Volumen <strong class="meta-val"></strong></div>
            <div class="footer">
              <span class="price"></span>
              <button type="button" class="add-btn" aria-label="Añadir rápido">
                <svg class="add-svg" viewBox="0 0 24 24">
                  <line x1="12" y1="5" x2="12" y2="19"></line>
                  <line x1="5" y1="12" x2="19" y2="12"></line>
                </svg>
              </button>
            </div>
          </article>
        </div>
      `;

      this._wrap = this.shadowRoot.querySelector('.wrap');
      this._fileInput = this.shadowRoot.querySelector('.file-input');
      this._mediaSlot = this.shadowRoot.querySelector('.media-slot');
      this._mediaFrame = this.shadowRoot.querySelector('.media-frame');
      this._img = this.shadowRoot.querySelector('.product-img');
      this._placeholder = this.shadowRoot.querySelector('.placeholder');
      this._card = this.shadowRoot.querySelector('.card');
      this._titleEl = this.shadowRoot.querySelector('.title');
      this._ratingEl = this.shadowRoot.querySelector('.rating-val');
      this._metaEl = this.shadowRoot.querySelector('.meta-val');
      this._priceEl = this.shadowRoot.querySelector('.price');
      this._addBtn = this.shadowRoot.querySelector('.add-btn');
      this._addSvg = this.shadowRoot.querySelector('.add-svg');

      this._img.addEventListener('error', () => {
        this._hasError = true;
        this._img.classList.add('is-hidden');
        this._placeholder.classList.add('is-visible');
      });
      this._img.addEventListener('load', () => {
        this._hasError = false;
        this._img.classList.remove('is-hidden');
        this._placeholder.classList.remove('is-visible');
      });

      // Subir foto haciendo clic directamente en la foto del producto
      this._mediaSlot.addEventListener('click', (e) => {
        if (!this.hasAttribute('editable')) return;
        e.stopPropagation();
        this.dispatchEvent(new CustomEvent('card-select', {
          detail: { id: this.getAttribute('item-id') || '', silent: true },
          bubbles: true,
          composed: true
        }));
        this._fileInput.value = '';
        this._fileInput.click();
      });

      this._fileInput.addEventListener('change', (e) => {
        const file = e.target.files && e.target.files[0];
        if (file) this._handleFile(file);
      });

      // Drag & Drop de archivo sobre la foto
      ['dragenter', 'dragover'].forEach((ev) => {
        this._mediaSlot.addEventListener(ev, (e) => {
          if (!this.hasAttribute('editable')) return;
          e.preventDefault();
          e.stopPropagation();
          this._mediaSlot.classList.add('is-dragover');
        });
      });

      ['dragleave', 'drop'].forEach((ev) => {
        this._mediaSlot.addEventListener(ev, (e) => {
          e.preventDefault();
          e.stopPropagation();
          this._mediaSlot.classList.remove('is-dragover');
        });
      });

      this._mediaSlot.addEventListener('drop', (e) => {
        if (!this.hasAttribute('editable')) return;
        const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
        if (file) this._handleFile(file);
      });

      // Selección de la tarjeta
      this._wrap.addEventListener('click', (e) => {
        if (e.target.closest('.add-btn') || e.target.closest('.media-slot')) return;
        this.dispatchEvent(new CustomEvent('card-select', {
          detail: { id: this.getAttribute('item-id') || '' },
          bubbles: true,
          composed: true
        }));
      });

      this._wrap.addEventListener('keydown', (e) => {
        if ((e.key === 'Enter' || e.key === ' ') && e.target === this._wrap) {
          e.preventDefault();
          this.dispatchEvent(new CustomEvent('card-select', {
            detail: { id: this.getAttribute('item-id') || '' },
            bubbles: true,
            composed: true
          }));
        }
      });

      // Botón rápido +
      let confirmTimer = null;
      this._addBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        clearTimeout(confirmTimer);
        this._addBtn.classList.add('is-confirmed');
        this._addSvg.innerHTML = '<polyline points="20 6 9 17 4 12"></polyline>';

        this.dispatchEvent(new CustomEvent('quick-add', {
          detail: { id: this.getAttribute('item-id') || '' },
          bubbles: true,
          composed: true
        }));

        confirmTimer = setTimeout(() => {
          this._addBtn.classList.remove('is-confirmed');
          this._addSvg.innerHTML = '<line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line>';
        }, 720);
      });
    }

    _sync() {
      const src = this.getAttribute('src') || '';
      const fit = this.getAttribute('fit') === 'cutout' ? 'cutout' : 'circle';
      const title = (this.getAttribute('name') || '') || 'Producto';
      const rating = this.getAttribute('rating') || '4.8';
      const meta = this.getAttribute('meta') || '160 ml';
      const price = parseFloat(this.getAttribute('price')) || 0;
      const isEditable = this.hasAttribute('editable');

      this._mediaSlot.setAttribute('data-editable', String(isEditable));
      this._mediaFrame.setAttribute('data-fit', fit);
      this._card.classList.toggle('is-selected', this.hasAttribute('selected'));
      this._titleEl.textContent = title;
      this._ratingEl.textContent = rating;
      this._metaEl.textContent = meta;
      this._priceEl.textContent = `S/ ${price.toFixed(2)}`;

      if (src) {
        if (this._img.getAttribute('src') !== src) {
          this._hasError = false;
          this._img.classList.remove('is-hidden');
          this._placeholder.classList.remove('is-visible');
          this._img.setAttribute('src', src);
        }
        this._img.setAttribute('alt', title);
      } else {
        this._img.classList.add('is-hidden');
        this._placeholder.classList.add('is-visible');
      }
    }
  }

  /* =========================================================================
   * 4. <artisan-curved-hero>
   * Atributos: src, fit="circle|cutout", favorite, editable, alt
   * Eventos: "back-click", "favorite-toggle" ({ active }), "image-upload" ({ file, url })
   * ========================================================================= */
  class ArtisanCurvedHero extends HTMLElement {
    static get observedAttributes() {
      return ['src', 'fit', 'favorite', 'editable', 'alt'];
    }

    constructor() {
      super();
      this.attachShadow({ mode: 'open' });
      this._rendered = false;
    }

    connectedCallback() {
      if (!this._rendered) {
        this._render();
        this._rendered = true;
      }
      this._sync();
    }

    attributeChangedCallback() {
      if (this._rendered) this._sync();
    }

    _handleFile(file) {
      if (!file || !file.type.startsWith('image/')) return;
      const url = URL.createObjectURL(file);
      this.setAttribute('src', url);
      this.dispatchEvent(new CustomEvent('image-upload', {
        detail: { file, url },
        bubbles: true,
        composed: true
      }));
    }

    _render() {
      this.shadowRoot.innerHTML = `
        <style>
          :host {
            display: block;
            width: 100%;
            font-family: ${FONT_STACK};
          }
          .hero {
            position: relative;
            width: 100%;
            height: 278px;
            margin-bottom: 10px;
          }
          .curve-bg {
            position: absolute;
            top: 0;
            left: 0;
            right: 0;
            height: 204px;
            border-radius: 0 0 42px 42px;
            background: linear-gradient(160deg, #684023 0%, #3A1F0D 58%, #1C0D05 100%);
            box-shadow:
              0 16px 32px -14px rgba(28, 13, 5, 0.34),
              inset 0 1px 0 rgba(255, 255, 255, 0.14);
          }
          .topbar {
            position: relative;
            z-index: 4;
            padding: 20px 20px 0;
            display: flex;
            align-items: center;
            justify-content: space-between;
          }
          .circle-btn {
            width: 40px;
            height: 40px;
            border-radius: 50%;
            border: 1px solid rgba(255, 255, 255, 0.32);
            background: rgba(255, 255, 255, 0.12);
            backdrop-filter: blur(10px);
            -webkit-backdrop-filter: blur(10px);
            color: #FFFFFF;
            cursor: pointer;
            display: grid;
            place-items: center;
            padding: 0;
            transition: background-color 0.2s ease, transform 0.18s cubic-bezier(0.34, 1.56, 0.64, 1);
          }
          .circle-btn:hover {
            background: rgba(255, 255, 255, 0.22);
          }
          .circle-btn:active {
            transform: scale(0.92);
          }
          .circle-btn svg {
            width: 18px;
            height: 18px;
            fill: none;
            stroke: currentColor;
            stroke-width: 1.75;
            stroke-linecap: round;
            stroke-linejoin: round;
          }
          .fav-btn.is-active svg {
            fill: #FFFFFF;
            stroke: #FFFFFF;
          }

          /* Imagen protagonista de 216px montada sobre la curva */
          .hero-media {
            position: absolute;
            left: 50%;
            bottom: 0;
            transform: translateX(-50%);
            width: 216px;
            height: 216px;
            z-index: 3;
            cursor: pointer;
            display: grid;
            place-items: center;
          }
          .hero-frame {
            position: relative;
            width: 100%;
            height: 100%;
            display: grid;
            place-items: center;
            transition: border-radius 0.24s ease, box-shadow 0.24s ease;
          }
          .hero-frame[data-fit="circle"] {
            border-radius: 50%;
            overflow: hidden;
            background: #EAE6E1;
            border: 4px solid #FFFFFF;
            box-shadow:
              0 24px 44px -12px rgba(24, 12, 5, 0.34),
              0 8px 18px -6px rgba(24, 12, 5, 0.18);
          }
          .hero-frame[data-fit="circle"] .hero-img {
            width: 100%;
            height: 100%;
            object-fit: cover;
            display: block;
          }
          .hero-frame[data-fit="cutout"] {
            border-radius: 24px;
            overflow: visible;
            background: transparent;
            border: none;
            box-shadow: none;
          }
          .hero-frame[data-fit="cutout"] .hero-img {
            width: 100%;
            height: 100%;
            object-fit: contain;
            display: block;
            filter:
              drop-shadow(0 24px 22px rgba(24, 12, 5, 0.34))
              drop-shadow(0 8px 10px rgba(24, 12, 5, 0.16));
          }
          .hero-img.is-hidden {
            display: none !important;
          }

          .placeholder {
            width: 100%;
            height: 100%;
            border-radius: 50%;
            background: #F3F1EE;
            border: 1.5px dashed #B9AFA5;
            display: none;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            gap: 8px;
            color: #8B8178;
            font-size: 12.5px;
            font-weight: 600;
          }
          .placeholder.is-visible {
            display: flex;
          }
          .placeholder svg {
            width: 24px;
            height: 24px;
            fill: none;
            stroke: currentColor;
            stroke-width: 1.75;
            stroke-linecap: round;
            stroke-linejoin: round;
          }

          .upload-overlay {
            position: absolute;
            inset: 0;
            border-radius: 50%;
            background: rgba(28, 22, 18, 0.46);
            backdrop-filter: blur(4px);
            -webkit-backdrop-filter: blur(4px);
            color: #FFFFFF;
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            gap: 6px;
            font-size: 12px;
            font-weight: 600;
            opacity: 0;
            pointer-events: none;
            transition: opacity 0.2s ease;
          }
          .hero-frame[data-fit="cutout"] .upload-overlay {
            border-radius: 24px;
          }
          .upload-overlay svg {
            width: 20px;
            height: 20px;
            fill: none;
            stroke: currentColor;
            stroke-width: 1.75;
            stroke-linecap: round;
            stroke-linejoin: round;
          }
          .hero-media[data-editable="true"]:hover .upload-overlay,
          .hero-media.is-dragover .upload-overlay {
            opacity: 1;
          }
          .hero-media.is-dragover .hero-frame {
            outline: 2px dashed #C8996B;
            outline-offset: 5px;
          }
        </style>

        <div class="hero">
          <div class="curve-bg"></div>
          <div class="topbar">
            <button type="button" class="circle-btn back-btn" aria-label="Volver">
              <svg viewBox="0 0 24 24">
                <line x1="19" y1="12" x2="5" y2="12"></line>
                <polyline points="12 19 5 12 12 5"></polyline>
              </svg>
            </button>
            <button type="button" class="circle-btn fav-btn" aria-label="Favorito">
              <svg viewBox="0 0 24 24">
                <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path>
              </svg>
            </button>
          </div>

          <input class="file-input" type="file" accept="image/jpeg,image/png,image/webp" hidden />
          <div class="hero-media" data-editable="true" title="Haz clic o arrastra una foto para subir">
            <div class="hero-frame" data-fit="circle">
              <img class="hero-img" alt="" />
              <div class="placeholder" aria-hidden="true">
                <svg viewBox="0 0 24 24">
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
                  <polyline points="17 8 12 3 7 8"></polyline>
                  <line x1="12" y1="3" x2="12" y2="15"></line>
                </svg>
                <span>Subir foto</span>
              </div>
              <div class="upload-overlay" aria-hidden="true">
                <svg viewBox="0 0 24 24">
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
                  <polyline points="17 8 12 3 7 8"></polyline>
                  <line x1="12" y1="3" x2="12" y2="15"></line>
                </svg>
                <span>Cambiar foto</span>
              </div>
            </div>
          </div>
        </div>
      `;

      this._favBtn = this.shadowRoot.querySelector('.fav-btn');
      this._fileInput = this.shadowRoot.querySelector('.file-input');
      this._media = this.shadowRoot.querySelector('.hero-media');
      this._frame = this.shadowRoot.querySelector('.hero-frame');
      this._img = this.shadowRoot.querySelector('.hero-img');
      this._placeholder = this.shadowRoot.querySelector('.placeholder');

      this._img.addEventListener('error', () => {
        this._img.classList.add('is-hidden');
        this._placeholder.classList.add('is-visible');
      });
      this._img.addEventListener('load', () => {
        this._img.classList.remove('is-hidden');
        this._placeholder.classList.remove('is-visible');
      });

      this.shadowRoot.querySelector('.back-btn').addEventListener('click', () => {
        this.dispatchEvent(new CustomEvent('back-click', { bubbles: true, composed: true }));
      });

      this._favBtn.addEventListener('click', () => {
        const next = !this.hasAttribute('favorite');
        if (next) this.setAttribute('favorite', '');
        else this.removeAttribute('favorite');
        this.dispatchEvent(new CustomEvent('favorite-toggle', {
          detail: { active: next },
          bubbles: true,
          composed: true
        }));
      });

      this._media.addEventListener('click', () => {
        if (!this.hasAttribute('editable')) return;
        this._fileInput.value = '';
        this._fileInput.click();
      });

      this._fileInput.addEventListener('change', (e) => {
        const file = e.target.files && e.target.files[0];
        if (file) this._handleFile(file);
      });

      ['dragenter', 'dragover'].forEach((ev) => {
        this._media.addEventListener(ev, (e) => {
          if (!this.hasAttribute('editable')) return;
          e.preventDefault();
          e.stopPropagation();
          this._media.classList.add('is-dragover');
        });
      });

      ['dragleave', 'drop'].forEach((ev) => {
        this._media.addEventListener(ev, (e) => {
          e.preventDefault();
          e.stopPropagation();
          this._media.classList.remove('is-dragover');
        });
      });

      this._media.addEventListener('drop', (e) => {
        if (!this.hasAttribute('editable')) return;
        const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
        if (file) this._handleFile(file);
      });
    }

    _sync() {
      const src = this.getAttribute('src') || '';
      const fit = this.getAttribute('fit') === 'cutout' ? 'cutout' : 'circle';
      const isFav = this.hasAttribute('favorite');
      const isEditable = this.hasAttribute('editable');

      this._favBtn.classList.toggle('is-active', isFav);
      this._favBtn.setAttribute('aria-pressed', String(isFav));
      this._media.setAttribute('data-editable', String(isEditable));
      this._frame.setAttribute('data-fit', fit);

      if (src) {
        if (this._img.getAttribute('src') !== src) {
          this._img.classList.remove('is-hidden');
          this._placeholder.classList.remove('is-visible');
          this._img.setAttribute('src', src);
        }
        this._img.setAttribute('alt', this.getAttribute('alt') || 'Producto');
      } else {
        this._img.classList.add('is-hidden');
        this._placeholder.classList.add('is-visible');
      }
    }
  }

  /* =========================================================================
   * 5. <artisan-variant-stepper>
   * Atributos: sizes="Pequeño:160 ml:0|Mediano:240 ml:3.5|Grande:320 ml:6.5",
   *            selected="Pequeño", qty="1", about="Texto completo...",
   *            meta-label="Volumen"
   * Eventos: "variant-change" ({ size, meta, deltaPrice }), "qty-change" ({ qty })
   * ========================================================================= */
  class ArtisanVariantStepper extends HTMLElement {
    static get observedAttributes() {
      return ['sizes', 'selected', 'qty', 'about', 'meta-label'];
    }

    constructor() {
      super();
      this.attachShadow({ mode: 'open' });
      this._rendered = false;
      this._expanded = false;
    }

    connectedCallback() {
      if (!this._rendered) {
        this._render();
        this._rendered = true;
      }
      this._sync();
    }

    attributeChangedCallback(name) {
      if (!this._rendered) return;
      if (name === 'about') this._expanded = false;
      this._sync();
    }

    _parseSizes(raw) {
      const def = 'Pequeño:160 ml:0|Mediano:240 ml:3.5|Grande:320 ml:6.5';
      return (raw || def).split('|').map((chunk) => {
        const [size = 'Mediano', meta = '240 ml', delta = '0'] = chunk.split(':');
        return { size: size.trim(), meta: meta.trim(), deltaPrice: parseFloat(delta) || 0 };
      });
    }

    _render() {
      this.shadowRoot.innerHTML = `
        <style>
          :host {
            display: block;
            width: 100%;
            font-family: ${FONT_STACK};
          }
          .label {
            margin: 0 0 9px;
            font-size: 13.5px;
            font-weight: 700;
            letter-spacing: -0.015em;
            color: #1C1612;
          }
          .sizes-row {
            display: grid;
            grid-template-columns: repeat(3, 1fr);
            gap: 8px;
          }
          .size-pill {
            border: none;
            background: #F3F1EE;
            color: #1C1612;
            font-family: inherit;
            font-size: 12.5px;
            font-weight: 600;
            height: 38px;
            border-radius: 999px;
            cursor: pointer;
            transition: background-color 0.2s ease, color 0.2s ease, transform 0.14s ease;
          }
          .size-pill:hover:not(.is-active) {
            background: #EAE6E1;
          }
          .size-pill:active {
            transform: scale(0.96);
          }
          .size-pill.is-active {
            background: #C8996B;
            color: #FFFFFF;
          }

          .about-box {
            margin-top: 16px;
          }
          .about-text {
            margin: 0;
            font-size: 12.5px;
            line-height: 1.56;
            color: #8B8178;
          }
          .toggle-more {
            border: none;
            background: transparent;
            padding: 0;
            margin-left: 4px;
            font-family: inherit;
            font-size: 12.5px;
            font-weight: 700;
            color: #1C1612;
            cursor: pointer;
          }

          .bottom-row {
            margin-top: 18px;
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 12px;
          }
          .meta-line {
            font-size: 13.5px;
            color: #8B8178;
          }
          .meta-line strong {
            color: #1C1612;
            font-weight: 700;
            margin-left: 5px;
            font-variant-numeric: tabular-nums;
          }
          .stepper {
            display: inline-flex;
            align-items: center;
            height: 36px;
            padding: 0 5px;
            gap: 4px;
            border-radius: 999px;
            background: #FFFFFF;
            border: 1px solid rgba(28, 22, 18, 0.16);
          }
          .step-btn {
            width: 26px;
            height: 26px;
            border-radius: 50%;
            border: none;
            background: transparent;
            color: #1C1612;
            cursor: pointer;
            display: grid;
            place-items: center;
            padding: 0;
            transition: background-color 0.16s ease;
          }
          .step-btn:hover {
            background: #F3F1EE;
          }
          .step-btn svg {
            width: 13px;
            height: 13px;
            fill: none;
            stroke: currentColor;
            stroke-width: 1.9;
            stroke-linecap: round;
          }
          .qty-val {
            min-width: 24px;
            text-align: center;
            font-size: 13.5px;
            font-weight: 700;
            color: #1C1612;
            font-variant-numeric: tabular-nums;
          }
        </style>

        <div class="label">Tamaño</div>
        <div class="sizes-row" role="radiogroup" aria-label="Tamaño"></div>

        <div class="about-box">
          <div class="label">Acerca de</div>
          <p class="about-text">
            <span class="about-copy"></span>
            <button type="button" class="toggle-more"></button>
          </p>
        </div>

        <div class="bottom-row">
          <div class="meta-line">
            <span class="meta-label">Volumen</span>
            <strong class="meta-val">160 ml</strong>
          </div>
          <div class="stepper" aria-label="Selector de cantidad">
            <button type="button" class="step-btn step-minus" aria-label="Reducir">
              <svg viewBox="0 0 24 24"><line x1="5" y1="12" x2="19" y2="12"></line></svg>
            </button>
            <span class="qty-val">1</span>
            <button type="button" class="step-btn step-plus" aria-label="Aumentar">
              <svg viewBox="0 0 24 24"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
            </button>
          </div>
        </div>
      `;

      this._sizesRow = this.shadowRoot.querySelector('.sizes-row');
      this._aboutCopy = this.shadowRoot.querySelector('.about-copy');
      this._toggleMore = this.shadowRoot.querySelector('.toggle-more');
      this._metaLabel = this.shadowRoot.querySelector('.meta-label');
      this._metaVal = this.shadowRoot.querySelector('.meta-val');
      this._qtyVal = this.shadowRoot.querySelector('.qty-val');

      this._toggleMore.addEventListener('click', () => {
        this._expanded = !this._expanded;
        this._syncAbout();
      });

      const stepQty = (delta) => {
        const current = Math.max(1, parseInt(this.getAttribute('qty') || '1', 10) || 1);
        const next = Math.max(1, Math.min(25, current + delta));
        if (next === current) return;
        this.setAttribute('qty', String(next));
        this.dispatchEvent(new CustomEvent('qty-change', {
          detail: { qty: next },
          bubbles: true,
          composed: true
        }));
      };

      this.shadowRoot.querySelector('.step-minus').addEventListener('click', () => stepQty(-1));
      this.shadowRoot.querySelector('.step-plus').addEventListener('click', () => stepQty(1));
    }

    _syncAbout() {
      const fullText = (this.getAttribute('about') || '').trim();
      const limit = 104;
      if (fullText.length <= limit) {
        this._aboutCopy.textContent = fullText;
        this._toggleMore.style.display = 'none';
        return;
      }
      this._toggleMore.style.display = 'inline';
      if (this._expanded) {
        this._aboutCopy.textContent = fullText;
        this._toggleMore.textContent = 'Ver menos';
      } else {
        this._aboutCopy.textContent = fullText.slice(0, limit).trim() + '...';
        this._toggleMore.textContent = 'Ver más';
      }
    }

    _sync() {
      const sizes = this._parseSizes(this.getAttribute('sizes'));
      const selected = this.getAttribute('selected') || sizes[0].size;
      const activeObj = sizes.find((s) => s.size === selected) || sizes[0];
      const qty = Math.max(1, parseInt(this.getAttribute('qty') || '1', 10) || 1);

      this._metaLabel.textContent = this.getAttribute('meta-label') || 'Volumen';
      this._metaVal.textContent = activeObj.meta;
      this._qtyVal.textContent = String(qty);

      this._sizesRow.innerHTML = '';
      sizes.forEach((item) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `size-pill ${item.size === activeObj.size ? 'is-active' : ''}`;
        btn.textContent = item.size;
        btn.addEventListener('click', () => {
          this.setAttribute('selected', item.size);
          this.dispatchEvent(new CustomEvent('variant-change', {
            detail: { size: item.size, meta: item.meta, deltaPrice: item.deltaPrice },
            bubbles: true,
            composed: true
          }));
        });
        this._sizesRow.appendChild(btn);
      });

      this._syncAbout();
    }
  }

  /* =========================================================================
   * 6. <artisan-checkout-bar>
   * Atributos: count="0", label="Comprar ahora"
   * Eventos: "bag-click", "buy-now"
   * ========================================================================= */
  class ArtisanCheckoutBar extends HTMLElement {
    static get observedAttributes() {
      return ['count', 'label'];
    }

    constructor() {
      super();
      this.attachShadow({ mode: 'open' });
      this._rendered = false;
    }

    connectedCallback() {
      if (!this._rendered) {
        this._render();
        this._rendered = true;
      }
      this._sync();
    }

    attributeChangedCallback() {
      if (this._rendered) this._sync();
    }

    _render() {
      this.shadowRoot.innerHTML = `
        <style>
          :host {
            display: block;
            width: 100%;
            font-family: ${FONT_STACK};
          }
          .row {
            display: flex;
            align-items: center;
            gap: 14px;
            width: 100%;
          }
          .bag-btn {
            position: relative;
            width: 52px;
            height: 52px;
            border-radius: 50%;
            border: 1px solid rgba(28, 22, 18, 0.14);
            background: #FFFFFF;
            color: #1C1612;
            cursor: pointer;
            display: grid;
            place-items: center;
            padding: 0;
            flex-shrink: 0;
            transition: border-color 0.2s ease, transform 0.15s ease;
          }
          .bag-btn:hover {
            border-color: #C8996B;
          }
          .bag-btn:active {
            transform: scale(0.94);
          }
          .bag-btn svg {
            width: 20px;
            height: 20px;
            fill: none;
            stroke: currentColor;
            stroke-width: 1.75;
            stroke-linecap: round;
            stroke-linejoin: round;
          }
          .badge {
            position: absolute;
            top: -2px;
            right: -2px;
            min-width: 18px;
            height: 18px;
            padding: 0 4px;
            border-radius: 999px;
            background: #C8996B;
            color: #FFFFFF;
            font-size: 10px;
            font-weight: 700;
            font-variant-numeric: tabular-nums;
            border: 2px solid #FFFFFF;
            display: none;
            align-items: center;
            justify-content: center;
          }
          .badge.is-visible {
            display: inline-flex;
          }
          .buy-btn {
            flex: 1;
            height: 52px;
            border-radius: 999px;
            border: none;
            background: #C8996B;
            color: #FFFFFF;
            font-family: inherit;
            font-size: 15px;
            font-weight: 600;
            letter-spacing: -0.01em;
            cursor: pointer;
            transition: background-color 0.2s ease, transform 0.15s ease;
          }
          .buy-btn:hover {
            background: #B88656;
          }
          .buy-btn:active {
            transform: scale(0.98);
          }
        </style>
        <div class="row">
          <button type="button" class="bag-btn" aria-label="Abrir bolsa">
            <svg viewBox="0 0 24 24">
              <path d="M6 7h12l1 13a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2L6 7z"></path>
              <path d="M9 7V5a3 3 0 0 1 6 0v2"></path>
            </svg>
            <span class="badge">0</span>
          </button>
          <button type="button" class="buy-btn">Comprar ahora</button>
        </div>
      `;

      this._badge = this.shadowRoot.querySelector('.badge');
      this._buyBtn = this.shadowRoot.querySelector('.buy-btn');

      this.shadowRoot.querySelector('.bag-btn').addEventListener('click', () => {
        this.dispatchEvent(new CustomEvent('bag-click', { bubbles: true, composed: true }));
      });
      this._buyBtn.addEventListener('click', () => {
        this.dispatchEvent(new CustomEvent('buy-now', { bubbles: true, composed: true }));
      });
    }

    _sync() {
      const count = Math.max(0, parseInt(this.getAttribute('count') || '0', 10) || 0);
      this._badge.textContent = String(count);
      this._badge.classList.toggle('is-visible', count > 0);
      this._buyBtn.textContent = this.getAttribute('label') || 'Comprar ahora';
    }
  }

  if (!customElements.get('artisan-search-bar')) customElements.define('artisan-search-bar', ArtisanSearchBar);
  if (!customElements.get('artisan-category-pills')) customElements.define('artisan-category-pills', ArtisanCategoryPills);
  if (!customElements.get('artisan-popout-card')) customElements.define('artisan-popout-card', ArtisanPopoutCard);
  if (!customElements.get('artisan-curved-hero')) customElements.define('artisan-curved-hero', ArtisanCurvedHero);
  if (!customElements.get('artisan-variant-stepper')) customElements.define('artisan-variant-stepper', ArtisanVariantStepper);
  if (!customElements.get('artisan-checkout-bar')) customElements.define('artisan-checkout-bar', ArtisanCheckoutBar);
})();

/* #####################################################################
 * DIVISIÓN ICON FOUNDRY — íconos SVG animados (SVG + CSS puro)
 * <foundry-icon icon="carrier-bird" size="64" accent="#94A3B8" ink="#F3F4F6" duration="1.5">
 * Atributos: icon, size (px), accent, ink, duration (s), label
 * La animación se reproduce al pasar el ratón, al enfocar o al tocar.
 * Evento: "icon-click" -> e.detail = { icon }
 * ##################################################################### */
(() => {
  // Estilos base compartidos por todos los íconos de la fundición
  const BASE_CSS = `
    .stroke { fill: none; stroke: var(--si-ink); stroke-width: 3.2; stroke-linecap: round; stroke-linejoin: round; }
    .stroke-md { stroke: var(--si-ink); stroke-width: 2.6; stroke-linecap: round; stroke-linejoin: round; }
    .stroke-sm { fill: none; stroke: var(--si-ink); stroke-width: 2.2; stroke-linecap: round; stroke-linejoin: round; }
    .accent-stroke-sm { fill: none; stroke: var(--si-accent); stroke-width: 2.4; stroke-linecap: round; stroke-linejoin: round; }
    .fill-soft { fill: var(--si-accent); fill-opacity: 0.16; }
    .fill-mid { fill: var(--si-accent); fill-opacity: 0.24; }
    .fill-deep { fill: var(--si-accent); fill-opacity: 0.34; }
    .paper-fill { fill: #FFFFFF; }
    .accent-fill { fill: var(--si-accent); stroke: none; }
    .ink-fill { fill: var(--si-ink); stroke: none; }
    .white-fill { fill: #FFFFFF; stroke: none; }
    .highlight-curve { fill: none; stroke: #FFFFFF; stroke-width: 2.4; stroke-linecap: round; opacity: 0.65; }
  `;

  // Registro de íconos: cada estilo aporta su CSS propio y su SVG interno.
  // Las reglas animadas usan el prefijo ".play" (se activa en hover/focus/tap).
  const ICONS = {
    /* Estilo 01: carrier-bird — paloma mensajera con carta sellada */
    'carrier-bird': {
      css: `
        .fill-beak { fill: var(--si-accent); fill-opacity: 0.88; }
        .feather-detail { fill: none; stroke: var(--si-ink); stroke-width: 2; stroke-linecap: round; opacity: 0.42; }
        .wind-line { fill: none; stroke: var(--si-accent); stroke-width: 2.3; stroke-linecap: round; opacity: 0.32; }

        .cb-flight     { transform-origin: 50px 52px; }
        .cb-wing-front { transform-origin: 51px 52px; }
        .cb-wing-back  { transform-origin: 48px 48px; }
        .cb-envelope   { transform-origin: 81.5px 40.5px; transform: rotate(-4deg); }

        .play .cb-flight { animation: cb-bob var(--dur) cubic-bezier(0.42, 0, 0.25, 1) forwards; }
        .play .cb-wing-front { animation: cb-flap-front calc(var(--dur) * 0.5) cubic-bezier(0.45, 0.05, 0.35, 0.95) 2; }
        .play .cb-wing-back { animation: cb-flap-back calc(var(--dur) * 0.5) cubic-bezier(0.45, 0.05, 0.35, 0.95) calc(var(--dur) * 0.06) 2; }
        .play .cb-envelope { animation: cb-env-swing var(--dur) ease-in-out forwards; }
        .play .w1 { animation: cb-wind-glide calc(var(--dur) * 0.72) ease-out forwards; }
        .play .w2 { animation: cb-wind-glide calc(var(--dur) * 0.72) ease-out calc(var(--dur) * 0.14) forwards; }
        .play .w3 { animation: cb-wind-glide calc(var(--dur) * 0.72) ease-out calc(var(--dur) * 0.24) forwards; }

        @keyframes cb-bob {
          0%   { transform: translate(0px, 0px) rotate(0deg); }
          25%  { transform: translate(2px, -5.5px) rotate(-3.5deg); }
          50%  { transform: translate(0.5px, 1.5px) rotate(2deg); }
          75%  { transform: translate(2px, -4.5px) rotate(-2.8deg); }
          100% { transform: translate(0px, 0px) rotate(0deg); }
        }
        @keyframes cb-flap-front {
          0%   { transform: rotate(0deg) scaleY(1); }
          35%  { transform: rotate(10deg) scaleY(1.04); }
          70%  { transform: rotate(-42deg) scaleY(0.84); }
          100% { transform: rotate(0deg) scaleY(1); }
        }
        @keyframes cb-flap-back {
          0%   { transform: rotate(0deg) scaleY(1); }
          35%  { transform: rotate(14deg) scaleY(1.02); }
          70%  { transform: rotate(-28deg) scaleY(0.86); }
          100% { transform: rotate(0deg) scaleY(1); }
        }
        @keyframes cb-env-swing {
          0%   { transform: rotate(-4deg); }
          22%  { transform: rotate(11deg); }
          48%  { transform: rotate(-13deg); }
          72%  { transform: rotate(8deg); }
          88%  { transform: rotate(-7deg); }
          100% { transform: rotate(-4deg); }
        }
        @keyframes cb-wind-glide {
          0%   { opacity: 0.25; transform: translateX(4px); }
          45%  { opacity: 0.9;  transform: translateX(-4px); }
          100% { opacity: 0.32; transform: translateX(-11px); }
        }
      `,
      svg: `
        <!-- Estelas sutiles de viento detrás de la cola -->
        <g class="cb-wind">
          <path class="wind-line w1" d="M 6 46 C 11 45.2, 16 45.5, 20 46.4"/>
          <path class="wind-line w2" d="M 4 56 C 9 55.6, 13 55.8, 17 56.2"/>
          <path class="wind-line w3" d="M 8 73 C 14 72.8, 20 71.8, 26 70"/>
        </g>

        <!-- Grupo de vuelo general (elevación boyante + leve cabeceo) -->
        <g class="cb-flight">
          <!-- Ala posterior -->
          <g class="cb-wing-back">
            <path class="fill-deep stroke" d="M 52 48 C 53 36, 49.5 24, 42.5 17.5 C 40.8 16, 38.2 17.4, 38.2 20.5 C 38.2 27, 39.2 35, 42.5 47 Z"/>
            <path class="feather-detail" d="M 44 26 C 45 32, 46 38, 47 44"/>
          </g>

          <!-- Cuerpo, cabeza, pecho y cola en abanico -->
          <g class="cb-body">
            <path class="fill-beak stroke" d="M 72.5 36.2 L 82.8 39.5 L 72.2 42.2 C 72.8 40.2, 72.8 38.2, 72.5 36.2 Z"/>
            <path class="fill-soft stroke" d="M 48 46.5 C 53.2 43.2, 56.2 37, 59.6 33.4 C 62.2 30.6, 66.8 29.8, 70.1 31.8 C 72.4 33.3, 73.3 35.8, 73 38.8 C 72.7 42.2, 70.2 45.2, 69.2 48.6 C 68.3 51.8, 68.4 57.2, 64.2 61.6 C 59 67.2, 48.8 68.8, 37.5 66.6 C 33 65.8, 29.2 64.2, 26.2 62.8 C 22.2 65.8, 17 68.6, 14 67.5 C 12.2 66.8, 13.2 64.2, 16.4 62.4 C 12.8 62.1, 10.2 60.8, 10.8 58.8 C 11.3 57, 14.5 56.8, 18.4 57.2 C 14.8 55.2, 13.2 52.8, 14.6 51.2 C 16.2 49.4, 20.8 51.4, 26.6 53.5 C 33.2 52.5, 41 49.8, 48 46.5 Z"/>
            <path class="highlight-curve" d="M 62.8 50.5 C 62.8 56.8, 57.5 61.5, 49.5 62.6"/>
            <circle class="ink-fill" cx="66.5" cy="36.8" r="2.3"/>
            <circle class="white-fill" cx="67.2" cy="36.0" r="0.8"/>
          </g>

          <!-- Carta sellada suspendida del pico -->
          <g class="cb-envelope">
            <rect class="paper-fill stroke-md" x="72.5" y="41.5" width="22" height="15.5" rx="2.6"/>
            <path class="fill-soft" d="M 74 55.5 L 83.5 49 L 93 55.5 Z"/>
            <path class="stroke-sm" d="M 73.8 43 L 83.5 50.2 L 93.2 43"/>
            <circle class="accent-fill" cx="83.5" cy="50.0" r="2.6"/>
            <circle class="white-fill" cx="82.7" cy="49.2" r="0.65" opacity="0.85"/>
          </g>

          <!-- Ala primaria frontal -->
          <g class="cb-wing-front">
            <path class="fill-mid stroke" d="M 52.5 50.5 C 45.2 38.8, 34.5 28.5, 22 23.8 C 19.6 22.9, 18.8 25.8, 20.6 28.2 C 23.2 31.8, 27 34.2, 29 35.2 C 24.4 35.5, 21.8 37.3, 22.8 39.8 C 24.3 43.2, 28.8 44.4, 31.8 45 C 28.1 46, 26.5 48.1, 28.1 50.2 C 30.8 53.6, 37.8 55, 44.8 54.6 C 48.8 54.4, 51.6 53, 52.5 50.5 Z"/>
            <path class="feather-detail" d="M 30.8 33.8 C 36.2 38.8, 41.5 43.8, 46.8 48.2"/>
            <path class="feather-detail" d="M 33.2 44.2 C 38.2 46.6, 42.5 48.6, 46.8 50.2"/>
            <path class="highlight-curve" d="M 46.5 43.5 C 41.2 36.5, 34 30.2, 26.2 26.8"/>
          </g>
        </g>
      `
    }
  };

  class FoundryIcon extends HTMLElement {
    static get observedAttributes() {
      return ['icon', 'size', 'accent', 'ink', 'duration', 'label'];
    }

    // Permite registrar nuevos estilos desde fuera: FoundryIcon.register('nombre', { css, svg })
    static register(name, def) {
      ICONS[name] = def;
      document.querySelectorAll(`foundry-icon[icon="${name}"]`).forEach((el) => el._render());
    }

    constructor() {
      super();
      this.attachShadow({ mode: 'open' });
      this._playTimer = null;
    }

    connectedCallback() {
      this._render();
    }

    disconnectedCallback() {
      clearTimeout(this._playTimer);
    }

    attributeChangedCallback(name, oldVal, newVal) {
      if (oldVal === newVal || !this.isConnected) return;
      if (name === 'icon') this._render();
      else this._syncVars();
    }

    get _durSec() {
      const d = parseFloat(this.getAttribute('duration'));
      return Number.isFinite(d) && d > 0 ? d : 1.5;
    }

    _syncVars() {
      const size = parseFloat(this.getAttribute('size'));
      this.style.setProperty('--size', `${Number.isFinite(size) && size > 0 ? size : 64}px`);
      this.style.setProperty('--si-accent', this.getAttribute('accent') || '#94A3B8');
      this.style.setProperty('--si-ink', this.getAttribute('ink') || '#F3F4F6');
      this.style.setProperty('--dur', `${this._durSec}s`);
      if (this._svg) {
        this._svg.setAttribute('aria-label', this.getAttribute('label') || this.getAttribute('icon') || 'icono');
      }
    }

    _play() {
      if (!this._svg) return;
      clearTimeout(this._playTimer);
      this._svg.classList.remove('play');
      void this._svg.getBoundingClientRect();
      this._svg.classList.add('play');
      // margen para animaciones con retardo y repeticiones
      this._playTimer = setTimeout(() => this._svg.classList.remove('play'), this._durSec * 1000 + 400);
    }

    _render() {
      const name = this.getAttribute('icon') || 'carrier-bird';
      const def = ICONS[name] || ICONS['carrier-bird'];

      this.shadowRoot.innerHTML = `
        <style>
          :host {
            display: inline-block;
            vertical-align: middle;
            line-height: 0;
            cursor: pointer;
            -webkit-tap-highlight-color: transparent;
            --size: 64px;
            --si-accent: #94A3B8;
            --si-ink: #F3F4F6;
            --dur: 1.5s;
          }
          :host(:focus-visible) { outline: 2px solid var(--si-accent); outline-offset: 4px; border-radius: 12px; }
          svg { display: block; overflow: visible; width: var(--size); height: var(--size); }
          ${BASE_CSS}
          ${def.css}
          @media (prefers-reduced-motion: reduce) {
            .play * { animation: none !important; }
          }
        </style>
        <svg viewBox="0 0 100 100" role="img">${def.svg}</svg>
      `;

      this._svg = this.shadowRoot.querySelector('svg');
      if (!this.hasAttribute('tabindex')) this.tabIndex = 0;
      this._syncVars();

      if (!this._bound) {
        this._bound = true;
        this.addEventListener('mouseenter', () => this._play());
        this.addEventListener('focus', () => this._play());
        this.addEventListener('click', () => {
          this._play();
          this.dispatchEvent(new CustomEvent('icon-click', {
            detail: { icon: this.getAttribute('icon') || 'carrier-bird' },
            bubbles: true,
            composed: true
          }));
        });
        this.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            this.click();
          }
        });
      }
    }
  }

  if (!customElements.get('foundry-icon')) customElements.define('foundry-icon', FoundryIcon);
  window.FoundryIcon = FoundryIcon;
})();
