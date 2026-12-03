// Genera las imagenes PNG que no pueden ser SVG (Open Graph y apple-touch-icon).
// Uso: pnpm images
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const pub = new URL('../public/', import.meta.url);

// Open Graph: WhatsApp, Facebook y X no aceptan SVG.
const og = await readFile(new URL('og-image.svg', pub));
await sharp(og).png().toFile(fileURLToPath(new URL('og-image.png', pub)));

// apple-touch-icon: iOS no admite transparencia, asi que se dibuja sobre fondo solido.
const favicon = (await readFile(new URL('favicon.svg', pub), 'utf8'))
  .replace(/<svg[^>]*>/, '')
  .replace('</svg>', '');
const touchIcon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
  <rect width="100" height="100" fill="#0f172a"/>
  <g transform="translate(10 10) scale(0.8)">${favicon}</g>
</svg>`;
await sharp(Buffer.from(touchIcon)).resize(180, 180).png()
  .toFile(fileURLToPath(new URL('apple-touch-icon.png', pub)));

console.log('og-image.png y apple-touch-icon.png generados en public/');
