// Fictional portfolio images composed locally with sharp: gradients, shapes and text. No downloads, no AI.
import sharp from 'sharp';

const RATIOS = { '1:1': [1200, 1200], '4:5': [1080, 1350], '16:9': [1600, 900] };
// Garden Editorial palette from src/styles/tokens.css, rotated per image.
const PALETTES = [
  ['#2E3128', '#667255', '#C7D0BE'], ['#4F5A41', '#A9B39C', '#F7F5EF'], ['#7A6854', '#B8AD9F', '#EEE9E0'],
  ['#2E3128', '#8D977E', '#E9EDE3'], ['#667255', '#C7D0BE', '#FFFFFF'], ['#4F5A41', '#7A6854', '#EEE9E0'],
];
const escape = text => text.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

function svg(width, height, [dark, mid, light], title, subtitle, seed) {
  const r = n => ((seed * 9301 + n * 49297) % 233280) / 233280;
  const circles = Array.from({ length: 7 }, (_, i) => `<circle cx="${Math.round(r(i) * width)}" cy="${Math.round(r(i + 9) * height)}" r="${Math.round(60 + r(i + 3) * Math.min(width, height) / 3)}" fill="${i % 2 ? light : mid}" opacity="${(0.12 + r(i + 5) * 0.25).toFixed(2)}"/>`).join('');
  const size = Math.round(Math.min(width, height) / 12);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${dark}"/><stop offset=".6" stop-color="${mid}"/><stop offset="1" stop-color="${light}"/></linearGradient>
<radialGradient id="v" cx=".3" cy=".25" r=".9"><stop offset="0" stop-color="${light}" stop-opacity=".35"/><stop offset="1" stop-color="${dark}" stop-opacity="0"/></radialGradient></defs>
<rect width="100%" height="100%" fill="url(#g)"/><rect width="100%" height="100%" fill="url(#v)"/>${circles}
<rect x="${Math.round(width * 0.07)}" y="${Math.round(height * 0.7)}" width="${Math.round(width * 0.86)}" height="2" fill="${light}" opacity=".7"/>
<text x="${Math.round(width * 0.07)}" y="${Math.round(height * 0.66)}" font-family="Georgia, serif" font-size="${size}" fill="#FFFFFF">${escape(title)}</text>
<text x="${Math.round(width * 0.07)}" y="${Math.round(height * 0.7 + size)}" font-family="Helvetica, Arial, sans-serif" font-size="${Math.round(size / 2.2)}" fill="#FFFFFF" opacity=".9">${escape(subtitle)}</text>
</svg>`;
}

/** Same output as src/lib/workspace/images.ts optimizeImage: 1600px webp q82 and 640px thumb q75. */
export async function generate(title, subtitle, index, ratio = Object.keys(RATIOS)[index % 3]) {
  const [width, height] = RATIOS[ratio];
  const png = await sharp(Buffer.from(svg(width, height, PALETTES[index % PALETTES.length], title, subtitle, index + title.length))).png().toBuffer();
  const image = sharp(png);
  const [original, thumbnail] = await Promise.all([
    image.clone().resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true }).webp({ quality: 82 }).toBuffer(),
    image.clone().resize({ width: 640, height: 640, fit: 'inside', withoutEnlargement: true }).webp({ quality: 75 }).toBuffer(),
  ]);
  return { original, thumbnail, ratio };
}
