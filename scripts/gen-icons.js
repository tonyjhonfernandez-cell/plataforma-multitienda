// Genera src/icons.js con solo los íconos de Lucide usados en index.html y assets/app.js.
const fs = require('fs');
const lucide = require('lucide');

// Íconos que se arman dinámicamente en app.js (no aparecen literales como data-lucide="...")
const EXTRA = ['alert-circle', 'check', 'info', 'image', 'images', 'link', 'message-circle', 'palette', 'smartphone', 'zap', 'store', 'package', 'handshake'];

const sources = ['index.html', 'assets/app.js', 'assets/plantillas.js', 'assets/koko.js', 'assets/carta.js'].map((f) => fs.readFileSync(f, 'utf8')).join('\n');
const names = new Set(EXTRA);
for (const m of sources.matchAll(/data-lucide="([a-z0-9-]+)"/g)) names.add(m[1]);

const pascal = (n) => n.replace(/(^|-)([a-z0-9])/g, (_, __, c) => c.toUpperCase());
const sorted = [...names].sort();
const missing = sorted.filter((n) => !lucide[pascal(n)]);
if (missing.length) {
  console.error('Íconos que no existen en Lucide:', missing.join(', '));
  process.exit(1);
}

const out = `// Archivo generado por scripts/gen-icons.js — no editar a mano.
import { createIcons, ${sorted.map(pascal).join(', ')} } from 'lucide';
const icons = { ${sorted.map(pascal).join(', ')} };
window.lucide = { createIcons: () => createIcons({ icons }) };
`;
fs.writeFileSync('src/icons.js', out);
console.log(`src/icons.js: ${sorted.length} íconos`);
