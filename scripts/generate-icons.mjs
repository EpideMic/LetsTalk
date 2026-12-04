/**
 * Generates the PWA icons (PNG) and favicon (SVG) without external
 * dependencies: shapes are rasterised with signed-distance functions and
 * 4x4 supersampling, then encoded as PNG with node:zlib.
 *
 * Usage: npm run icons
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const OUT = new URL('../public/icons/', import.meta.url);
mkdirSync(OUT, { recursive: true });

const PRIMARY = [0x34, 0x5c, 0x50];
const SAGE = [0x9d, 0xbb, 0xa2];
const CREAM = [0xf7, 0xf5, 0xf0];

// --- geometry (in a 96x96 design space, same as src/components/Logo.tsx) ---
function sdRoundRect(px, py, x, y, w, h, r) {
  const cx = x + w / 2;
  const cy = y + h / 2;
  const qx = Math.abs(px - cx) - (w / 2 - r);
  const qy = Math.abs(py - cy) - (h / 2 - r);
  const ox = Math.max(qx, 0);
  const oy = Math.max(qy, 0);
  return Math.hypot(ox, oy) + Math.min(Math.max(qx, qy), 0) - r;
}

function insideTriangle(px, py, [ax, ay], [bx, by], [cx, cy]) {
  const d1 = (px - bx) * (ay - by) - (ax - bx) * (py - by);
  const d2 = (px - cx) * (by - cy) - (bx - cx) * (py - cy);
  const d3 = (px - ax) * (cy - ay) - (cx - ax) * (py - ay);
  const neg = d1 < 0 || d2 < 0 || d3 < 0;
  const pos = d1 > 0 || d2 > 0 || d3 > 0;
  return !(neg && pos);
}

/** Returns the colour of the logo at a design-space point, or null for background. */
function logoColor(x, y) {
  const dots = [50, 60, 70].some((cx) => Math.hypot(x - cx, y - 54) <= 3.5);
  const front =
    sdRoundRect(x, y, 34, 34, 52, 40, 12) <= 0 ||
    insideTriangle(x, y, [74, 73], [78, 86], [62, 73]);
  if (front) return dots ? CREAM : PRIMARY;
  const back =
    sdRoundRect(x, y, 10, 20, 52, 40, 12) <= 0 ||
    insideTriangle(x, y, [22, 59], [18, 74], [34, 59]);
  if (back) return SAGE;
  return null;
}

/**
 * Renders an icon.
 * @param size      output pixel size
 * @param bg        background colour or null for transparent
 * @param radius    background corner radius as fraction of size (0 = square)
 * @param logoScale fraction of the icon occupied by the 96-unit logo box
 * @param onDark    if true, the logo's primary parts are drawn in cream
 */
function render(size, { bg, radius, logoScale, onDark }) {
  const SS = 4;
  const data = Buffer.alloc(size * size * 4);
  const logoPx = size * logoScale;
  const offset = (size - logoPx) / 2;
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const x = px + (sx + 0.5) / SS;
          const y = py + (sy + 0.5) / SS;
          let color = null;
          if (bg && sdRoundRect(x, y, 0, 0, size, size, radius * size) <= 0) color = bg;
          const lx = ((x - offset) / logoPx) * 96;
          const ly = ((y - offset) / logoPx) * 96;
          let lc = logoColor(lx, ly);
          if (lc && onDark) lc = lc === PRIMARY ? CREAM : lc === CREAM ? PRIMARY : lc;
          if (lc && (bg ? color : true)) color = lc;
          if (color) {
            r += color[0];
            g += color[1];
            b += color[2];
            a += 255;
          }
        }
      }
      const n = SS * SS;
      const i = (py * size + px) * 4;
      const coverage = a / 255;
      data[i] = coverage ? Math.round(r / coverage) : 0;
      data[i + 1] = coverage ? Math.round(g / coverage) : 0;
      data[i + 2] = coverage ? Math.round(b / coverage) : 0;
      data[i + 3] = Math.round(a / n);
    }
  }
  return encodePng(size, size, data);
}

// --- PNG encoding ---
const CRC_TABLE = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(buf) {
  let c = 0xffffffff;
  for (const byte of buf) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, payload) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(payload.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), payload]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

function encodePng(width, height, rgba) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8; // bit depth
  header[9] = 6; // RGBA
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (width * 4 + 1)] = 0;
    rgba.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const regular = { bg: CREAM, radius: 0.22, logoScale: 0.78, onDark: false };
// Maskable icons need their content inside the central 80% safe zone and a full-bleed background.
const maskable = { bg: PRIMARY, radius: 0, logoScale: 0.6, onDark: true };
const apple = { bg: CREAM, radius: 0, logoScale: 0.74, onDark: false };

writeFileSync(new URL('icon-192.png', OUT), render(192, regular));
writeFileSync(new URL('icon-512.png', OUT), render(512, regular));
writeFileSync(new URL('icon-maskable-512.png', OUT), render(512, maskable));
writeFileSync(new URL('apple-touch-icon.png', OUT), render(180, apple));

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">
  <rect width="96" height="96" rx="21" fill="#F7F5F0"/>
  <g transform="translate(10.6 10.6) scale(0.78)">
    <rect x="10" y="20" width="52" height="40" rx="12" fill="#9DBBA2"/>
    <path d="M22 59l-4 15 16-15z" fill="#9DBBA2"/>
    <rect x="34" y="34" width="52" height="40" rx="12" fill="#345C50"/>
    <path d="M74 73l4 13-16-13z" fill="#345C50"/>
    <circle cx="50" cy="54" r="3.5" fill="#F7F5F0"/>
    <circle cx="60" cy="54" r="3.5" fill="#F7F5F0"/>
    <circle cx="70" cy="54" r="3.5" fill="#F7F5F0"/>
  </g>
</svg>
`;
writeFileSync(new URL('favicon.svg', OUT), svg);
console.log('Icons written to public/icons/');
