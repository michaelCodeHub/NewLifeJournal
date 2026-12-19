#!/usr/bin/env node
/**
 * One-time trim of the baby illustrations (docs/specs/WEEK_HERO_BABY_AND_SIZE.md §6.1).
 *
 * In assets/pregnancy-growth-weeks/week-NN.webp the baby fills only about half of
 * the 512² canvas, so it looks small in the week hero. This crops each file to its
 * visible content plus 8% padding, keeps it square and centred, and writes it back
 * as WebP: 512² at the highest quality (90 down to 50) that keeps it ≤ 25,000 bytes;
 * then alpha quality 60; then 448², 416² or 384². Run it once, check
 * every week by eye, commit the results.
 * Never scale the art at runtime instead.
 *
 *   T=~/sharp-tool   # any folder outside the project that survives a restart (not /tmp)
 *   npm install --prefix $T sharp@0.34                                # once
 *   NODE_PATH=$T/node_modules node scripts/trimBabyArt.js             # dry run: current fill
 *   NODE_PATH=$T/node_modules node scripts/trimBabyArt.js --write     # rewrites the files
 *
 * Needs `sharp`, kept out of the project's dependencies: it's only for this one-off.
 */
const fs = require('fs');
const path = require('path');

let sharp;
try {
  sharp = require('sharp');
} catch {
  console.error('This script needs sharp; see the usage at the top of this file.');
  process.exit(1);
}

const DIR = path.join(__dirname, '..', 'assets', 'pregnancy-growth-weeks');
const SIZE = 512;
const PADDING = 0.08;
const MAX_BYTES = 25000; // R14: 25 KB as Finder and QA count it (decimal), not 25 KiB
// Pixels fainter than this don't count as content: some files have a near-transparent haze
// at the edges (weeks 12, 25) that would otherwise stop them being trimmed.
const ALPHA_CUTOFF = 32;
const write = process.argv.includes('--write');

/** Bounding box of pixels with alpha above ALPHA_CUTOFF. */
async function contentBox(file) {
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  let minX = info.width, minY = info.height, maxX = -1, maxY = -1;
  for (let y = 0; y < info.height; y++) {
    for (let x = 0; x < info.width; x++) {
      if (data[(y * info.width + x) * 4 + 3] > ALPHA_CUTOFF) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  return { info, minX, minY, maxX, maxY };
}

async function main() {
  const files = fs.readdirSync(DIR).filter((f) => /^week-\d\d\.webp$/.test(f)).sort();
  for (const f of files) {
    const file = path.join(DIR, f);
    const { info, minX, minY, maxX, maxY } = await contentBox(file);
    if (maxX < 0) {
      console.warn(`${f}: empty, skipped`);
      continue;
    }
    const w = maxX - minX + 1;
    const h = maxY - minY + 1;
    const fill = Math.max(w / info.width, h / info.height);
    // Square crop around the content's centre, with padding; may extend past the edges (filled transparent).
    const side = Math.ceil(Math.max(w, h) * (1 + 2 * PADDING));
    const cx = minX + w / 2;
    const cy = minY + h / 2;
    const left = Math.round(cx - side / 2);
    const top = Math.round(cy - side / 2);
    const line = `${f}: content ${w}×${h}, fills ${(fill * 100).toFixed(0)}% → crop ${side}² at (${left}, ${top})`;
    if (!write) {
      console.log(line);
      continue;
    }
    const extend = {
      top: Math.max(0, -top),
      left: Math.max(0, -left),
      bottom: Math.max(0, top + side - info.height),
      right: Math.max(0, left + side - info.width),
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    };
    // Pad first (sharp would crop before padding in one pipeline), then crop and scale back to 512².
    const padded = await sharp(file).ensureAlpha().extend(extend).png().toBuffer();
    const square = await sharp(padded)
      .extract({ left: left + extend.left, top: top + extend.top, width: side, height: side })
      .png()
      .toBuffer();
    // Highest quality that fits R14's 25 KB: alpha quality 80, then 60 (the silhouette edge
    // costs the most bytes), then 448², 416² or 384² (the hero's art box is 134 pt, about 403 px at 3×).
    const originalBytes = fs.statSync(file).size;
    const budget = MAX_BYTES;
    let out;
    let quality;
    let px;
    let alphaQuality;
    search: for (px of [SIZE, 448, 416, 384]) {
      const resized = await sharp(square).resize(px, px).png().toBuffer();
      // Alpha (the silhouette edge) costs the most bytes; try 80 first, then 60, before shrinking.
      for (alphaQuality of [80, 60]) {
        for (quality = 90; quality >= 50; quality -= 5) {
          out = await sharp(resized).webp({ quality, alphaQuality, effort: 6 }).toBuffer();
          if (out.length <= budget) break search;
        }
      }
    }
    quality = Math.max(quality, 50);
    fs.writeFileSync(file, out);
    console.log(`${line} → ${(out.length / 1000).toFixed(1)} KB (was ${(originalBytes / 1000).toFixed(1)}), ${px}², quality ${quality}/${alphaQuality}${out.length > budget ? '  (OVER BUDGET)' : ''}`);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
