// Draws the app icons (favicon, home-screen icons) from one SVG and renders the PNGs with
// Playwright's Chromium. Run with: npm run icons
// The kanji outline is 覚 from M PLUS Rounded 1c Medium (SIL Open Font License).
import { mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const root = join(dirname(fileURLToPath(import.meta.url)), "..");

// Glyph outline in font units (1000 per em, y pointing up).
const BOUNDS = { x0: 65, x1: 952.25, y0: -93.1, y1: 828.3 };
const KAKU = "M119 460Q96 460 80.5 476.0Q65 492 65 514V651Q65 674 82.0 690.5Q99 707 122 707H205Q208 707 209.5 710.0Q211 713 209 716Q206 721 189 751Q179 768 185.0 787.5Q191 807 210 814Q230 822 251.0 815.0Q272 808 283 789Q302 757 323 716Q327 707 335 707H441Q444 707 445.5 709.5Q447 712 446.0 714.0Q445 716 421 761Q411 778 417.5 797.5Q424 817 443 824Q463 832 483.5 825.0Q504 818 515 799Q534 765 558 715Q561 707 571 707H665Q674 707 679 716Q699 749 723 793Q734 812 753.5 821.0Q773 830 794 824Q813 819 820.5 800.5Q828 782 819.0 765.0Q810 748 790 714Q789 712 790.5 709.5Q792 707 795 707H878Q901 707 918.0 690.5Q935 674 935 651V514Q935 492 919.5 476.0Q904 460 881 460Q853 460 836 485Q834 486 832 483V184Q832 161 815.5 144.5Q799 128 776 128H676Q667 128 667 119V38Q667 15 672.5 10.0Q678 5 705 4Q731 2 745.0 2.0Q759 2 787 4Q814 5 824.5 10.5Q835 16 841.0 36.5Q847 57 850 106Q852 127 867.5 140.5Q883 154 904 152Q926 150 940.0 133.5Q954 117 952 95Q947 29 941.0 -3.5Q935 -36 914.5 -55.5Q894 -75 870.0 -78.5Q846 -82 790 -84Q781 -84 763.0 -84.5Q745 -85 735 -85Q700 -85 682 -84Q601 -81 580.5 -68.0Q560 -55 560 -10V119Q560 128 551 128H451Q443 128 441 120Q395 -44 138 -92Q117 -96 99.0 -85.5Q81 -75 73 -55Q66 -38 75.5 -21.5Q85 -5 103 -2Q201 15 253.5 44.0Q306 73 324 119Q325 122 323.0 125.0Q321 128 318 128H275H224Q201 128 184.5 144.5Q168 161 168 184V483Q168 485 166.5 485.5Q165 486 164 485Q147 460 119 460ZM725 216V252Q725 260 716 260H284Q275 260 275 252V216Q275 208 284 208H716Q725 208 725 216ZM725 336V372Q725 380 716 380H284Q275 380 275 372V336Q275 328 284 328H716Q725 328 725 336ZM725 456V492Q725 500 716 500H284Q275 500 275 492V456Q275 448 284 448H716Q725 448 725 456ZM181 622Q173 622 173 614V550Q173 548 174.0 548.0Q175 548 176 549Q192 575 224 575H776Q808 575 824 549Q825 548 826.5 548.0Q828 548 828 550V614Q828 622 819 622Z";

/**
 * @param {object} o
 * @param {boolean} o.round   rounded tile with transparent corners (favicon, Android "any" icons)
 * @param {number} o.scale    content size, 1 = full (maskable icons need room around the edge)
 */
function svg({ round, scale }) {
  const s = 290 / (BOUNDS.y1 - BOUNDS.y0); // glyph: 290px tall on a 512px icon
  const tx = 256 - ((BOUNDS.x0 + BOUNDS.x1) / 2) * s;
  const ty = 272 + ((BOUNDS.y0 + BOUNDS.y1) / 2) * s;
  const glyph = `translate(${tx.toFixed(1)} ${ty.toFixed(1)}) scale(${s} ${-s})`;
  const content = `translate(256 256) scale(${scale}) translate(-256 -256)`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <defs>
    <radialGradient id="bg" cx="50%" cy="30%" r="80%">
      <stop offset="0" stop-color="#1f4034"/>
      <stop offset="0.6" stop-color="#11241e"/>
      <stop offset="1" stop-color="#0b1512"/>
    </radialGradient>
    <linearGradient id="ink" x1="0.15" y1="0" x2="0.85" y2="1">
      <stop offset="0" stop-color="#f6ffb0"/>
      <stop offset="0.45" stop-color="#d7f75b"/>
      <stop offset="1" stop-color="#5ee6b0"/>
    </linearGradient>
    <radialGradient id="halo">
      <stop offset="0" stop-color="#f3ff9a" stop-opacity="0.95"/>
      <stop offset="0.35" stop-color="#d7f75b" stop-opacity="0.55"/>
      <stop offset="1" stop-color="#d7f75b" stop-opacity="0"/>
    </radialGradient>
    <filter id="blur" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="9"/></filter>
    <clipPath id="tile"><rect width="512" height="512" rx="${round ? 112 : 0}"/></clipPath>
  </defs>
  <g clip-path="url(#tile)">
    <rect width="512" height="512" fill="url(#bg)"/>
    <g fill="#e9ffc0">
      <circle cx="92" cy="104" r="3.2" opacity="0.5"/>
      <circle cx="150" cy="62" r="2.2" opacity="0.35"/>
      <circle cx="446" cy="404" r="3.8" opacity="0.35"/>
      <circle cx="70" cy="420" r="2.6" opacity="0.4"/>
      <circle cx="420" cy="470" r="2" opacity="0.3"/>
    </g>
    <g transform="${content}">
      <path d="${KAKU}" transform="${glyph}" fill="#d7f75b" opacity="0.4" filter="url(#blur)"/>
      <path d="${KAKU}" transform="${glyph}" fill="url(#ink)"/>
      <circle cx="404" cy="116" r="46" fill="url(#halo)"/>
      <circle cx="404" cy="116" r="10" fill="#fdffe6"/>
    </g>
  </g>
</svg>
`;
}

const out = (p) => {
  const f = join(root, "public", p);
  mkdirSync(dirname(f), { recursive: true });
  return f;
};

const variants = [
  { file: "icons/apple-touch-icon.png", size: 180, round: false, scale: 0.94 },
  { file: "icons/icon-192.png", size: 192, round: true, scale: 1 },
  { file: "icons/icon-512.png", size: 512, round: true, scale: 1 },
  { file: "icons/icon-maskable-512.png", size: 512, round: false, scale: 0.78 },
];

writeFileSync(out("favicon.svg"), svg({ round: true, scale: 1 }));

const browser = await chromium.launch();
const page = await browser.newPage();
for (const v of variants) {
  await page.setViewportSize({ width: v.size, height: v.size });
  const markup = svg(v).replace("<svg ", `<svg width="${v.size}" height="${v.size}" `);
  await page.setContent(`<html><body style="margin:0;background:transparent">${markup}</body></html>`);
  await page.screenshot({ path: out(v.file), omitBackground: true, clip: { x: 0, y: 0, width: v.size, height: v.size } });
  console.log("wrote", v.file);
}
await browser.close();
console.log("wrote favicon.svg");
