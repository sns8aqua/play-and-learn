/**
 * Renders public/icon.svg into the PNG icons the PWA manifest needs, using Playwright's Chromium.
 * Run once after editing icon.svg: `node scripts/generate-icons.mjs`.
 */
import { readFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const svg = readFileSync('public/icon.svg', 'utf8');
// Maskable icons need the artwork inside the central safe zone, so shrink it onto a full-bleed background.
const maskableSvg = svg
  .replace(
    /<rect [^>]*\/>/,
    '<rect width="512" height="512" fill="#4f46e5"/><g transform="translate(51 51) scale(0.8)"><rect width="512" height="512" rx="112" fill="#4f46e5"/>',
  )
  .replace('</svg>', '</g></svg>');

const jobs = [
  ['public/pwa-192.png', 192, svg],
  ['public/pwa-512.png', 512, svg],
  ['public/pwa-maskable-512.png', 512, maskableSvg],
  ['public/apple-touch-icon.png', 180, svg],
];
const browser = await chromium.launch();
for (const [file, size, markup] of jobs) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  await page.setContent(
    `<style>html,body{margin:0;background:transparent}svg{width:${size}px;height:${size}px;display:block}</style>${markup}`,
  );
  await page.screenshot({ path: file, omitBackground: true });
  await page.close();
  console.log('wrote', file);
}
await browser.close();
