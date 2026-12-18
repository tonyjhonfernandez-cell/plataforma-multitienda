// Copia las tipografías (licencia OFL, paquetes @fontsource) a assets/fonts y genera assets/fonts/fonts.css.
// Así la web no depende de Google Fonts. El navegador solo descarga las que usa cada página.
const fs = require('fs');
const path = require('path');

const FONTS = [
  ['inter', 'Inter', [[400, 'normal'], [500, 'normal'], [600, 'normal'], [700, 'normal']]],
  ['plus-jakarta-sans', 'Plus Jakarta Sans', [[600, 'normal'], [700, 'normal'], [800, 'normal']]],
  ['fraunces', 'Fraunces', [[600, 'normal'], [700, 'normal'], [700, 'italic']]],
  ['bodoni-moda', 'Bodoni Moda', [[500, 'normal'], [600, 'normal'], [400, 'italic']]],
  ['eb-garamond', 'EB Garamond', [[400, 'normal'], [500, 'normal'], [400, 'italic']]],
  ['cormorant', 'Cormorant', [[500, 'normal'], [600, 'normal'], [700, 'normal'], [500, 'italic']]],
  ['roboto-slab', 'Roboto Slab', [[600, 'normal'], [700, 'normal']]],
  ['pt-sans', 'PT Sans', [[400, 'normal'], [700, 'normal']]],
  ['playfair-display', 'Playfair Display', [[600, 'normal'], [600, 'italic']]],
  ['montserrat', 'Montserrat', [[400, 'normal'], [600, 'normal'], [800, 'normal']]],
  ['dancing-script', 'Dancing Script', [[700, 'normal']]],
  ['jost', 'Jost', [[400, 'normal'], [500, 'normal'], [600, 'normal']]],
  ['nunito', 'Nunito', [[600, 'normal'], [700, 'normal'], [800, 'normal'], [900, 'normal']]],
  ['space-grotesk', 'Space Grotesk', [[400, 'normal'], [500, 'normal'], [700, 'normal']]],
  ['space-mono', 'Space Mono', [[400, 'normal'], [700, 'normal']]]
];
// latin-ext incluye ñ, tildes y otros signos del español que no están en "latin" básico
const SUBSETS = [
  ['latin', 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD'],
  ['latin-ext', 'U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF']
];

const out = path.join(__dirname, '..', 'assets', 'fonts');
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });
let css = '/* Archivo generado por scripts/gen-fonts.js — no editar a mano. Tipografías con licencia SIL OFL. */\n';
for (const [pkg, family, variants] of FONTS) {
  const dir = path.join(__dirname, '..', 'node_modules', '@fontsource', pkg, 'files');
  for (const [weight, style] of variants) {
    for (const [subset, range] of SUBSETS) {
      const file = `${pkg}-${subset}-${weight}-${style}.woff2`;
      if (!fs.existsSync(path.join(dir, file))) continue;
      fs.copyFileSync(path.join(dir, file), path.join(out, file));
      css += `@font-face{font-family:'${family}';font-style:${style};font-weight:${weight};font-display:swap;src:url(/assets/fonts/${file}) format('woff2');unicode-range:${range}}\n`;
    }
  }
}
fs.writeFileSync(path.join(out, 'fonts.css'), css);
fs.copyFileSync(path.join(__dirname, '..', 'node_modules', '@fontsource', 'inter', 'LICENSE'), path.join(out, 'LICENSE-OFL.txt'));
console.log(`assets/fonts: ${fs.readdirSync(out).length} archivos`);
