// Genera los íconos de Rango: pestaña (favicon), Google, iPhone (apple-touch), Android (192/512 y maskable).
// Uso: node scripts/make-icons.mjs
import fs from "node:fs";
import sharp from "sharp";

const BELL = (fill = "#FBF6EE", shine = "#E8572A") => `<circle cx="60" cy="27" r="8" fill="${fill}"/><path d="M12 90a48 48 0 0 1 96 0z" fill="${fill}"/><path d="M26.2 77.7A36 36 0 0 1 44.8 57.4" stroke="${shine}" stroke-width="7" fill="none" stroke-linecap="round"/><rect x="4" y="94" width="112" height="12" rx="6" fill="#1C1714"/>`;
// cuadrado naranja lleno (sin esquinas: iOS y Android las recortan solos); scale = cuánto ocupa la campana
const square = (scale) => {
  const s = 120 * scale, off = (120 - s) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect width="120" height="120" fill="#E8572A"/><g transform="translate(${off} ${off - 2}) scale(${scale})">${BELL()}</g></svg>`;
};
const rounded = fs.readFileSync("src/app/icon.svg");

const out = [
  ["public/icons/rango-192.png", square(0.7), 192],
  ["public/icons/rango-512.png", square(0.7), 512],
  // maskable: zona segura del 80%, la campana más chica
  ["public/icons/rango-maskable-512.png", square(0.56), 512],
  ["src/app/apple-icon.png", square(0.68), 180],
  ["public/icons/rango-48.png", rounded, 48],
];
for (const [file, svg, size] of out) {
  await sharp(Buffer.from(svg)).resize(size, size).png().toFile(file);
  console.log("ok", file);
}

// favicon.ico (16, 32 y 48 dentro de un mismo archivo, PNG embebidos)
const sizes = [16, 32, 48];
const pngs = await Promise.all(sizes.map((s) => sharp(rounded).resize(s, s).png().toBuffer()));
const header = Buffer.alloc(6); header.writeUInt16LE(0, 0); header.writeUInt16LE(1, 2); header.writeUInt16LE(sizes.length, 4);
let offset = 6 + 16 * sizes.length;
const dir = Buffer.concat(sizes.map((s, i) => {
  const e = Buffer.alloc(16);
  e.writeUInt8(s, 0); e.writeUInt8(s, 1); e.writeUInt8(0, 2); e.writeUInt8(0, 3);
  e.writeUInt16LE(1, 4); e.writeUInt16LE(32, 6); e.writeUInt32LE(pngs[i].length, 8); e.writeUInt32LE(offset, 12);
  offset += pngs[i].length;
  return e;
}));
fs.writeFileSync("src/app/favicon.ico", Buffer.concat([header, dir, ...pngs]));
console.log("ok src/app/favicon.ico");
