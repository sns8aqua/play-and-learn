// PWA audit for dist/ (run after `npm run build`): precache covers every shipped file,
// the manifest is installable, and the icons exist at the sizes the manifest claims.
import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs';
import { join, relative } from 'node:path';

const dist = 'dist';
const problems = [];
const fail = (m) => problems.push(m);

function walk(dir) {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

if (!existsSync(join(dist, 'sw.js'))) {
  console.error('dist/sw.js missing: run `npm run build` first.');
  process.exit(1);
}

// 1. Precache coverage. Workbox lists entries as {url:"...",revision:...} inside sw.js.
const sw = readFileSync(join(dist, 'sw.js'), 'utf8');
const precached = new Set([...sw.matchAll(/url:"([^"]+)"/g)].map((m) => m[1]));
const NOT_PRECACHED = /^(sw\.js|workbox-[\w-]+\.js)$/;
const files = walk(dist).map((f) => relative(dist, f).split('\\').join('/'));
for (const f of files) {
  if (NOT_PRECACHED.test(f)) continue;
  if (!precached.has(f)) fail(`not precached: ${f}`);
}
for (const url of precached) {
  if (!files.includes(url)) fail(`precache entry has no file: ${url}`);
}
const chunks = files.filter((f) => f.startsWith('assets/') && f.endsWith('.js'));
if (chunks.length < 10) fail(`expected many lazy chunks (games, synth), found ${chunks.length}`);
if (!sw.includes('index.html')) fail('index.html is not precached (offline navigation)');
if (!/NavigationRoute|createHandlerBoundToURL/.test(sw)) fail('no SPA navigation fallback');

// 2. Manifest.
const manifest = JSON.parse(readFileSync(join(dist, 'manifest.webmanifest'), 'utf8'));
for (const key of [
  'name',
  'short_name',
  'start_url',
  'display',
  'theme_color',
  'background_color',
]) {
  if (!manifest[key]) fail(`manifest.${key} missing`);
}
if (manifest.display !== 'standalone') fail('manifest.display should be standalone');
const icons = manifest.icons ?? [];
const has = (size, purpose) =>
  icons.some(
    (i) => i.sizes === size && (purpose ? i.purpose === purpose : i.purpose !== 'maskable'),
  );
if (!has('192x192')) fail('no 192x192 icon');
if (!has('512x512')) fail('no 512x512 icon');
if (!has('512x512', 'maskable')) fail('no 512x512 maskable icon');

// 3. Icon files exist and their real pixel size matches the manifest (PNG header: width/height at byte 16).
for (const icon of [...icons, { src: 'apple-touch-icon.png', sizes: '180x180' }]) {
  const file = join(dist, icon.src.replace(/^\//, ''));
  if (!existsSync(file)) {
    fail(`icon missing: ${icon.src}`);
    continue;
  }
  const buf = readFileSync(file);
  const [w, h] = [buf.readUInt32BE(16), buf.readUInt32BE(20)];
  if (`${w}x${h}` !== icon.sizes) fail(`${icon.src} is ${w}x${h}, manifest says ${icon.sizes}`);
}

// 4. index.html links the manifest and sets the theme colour.
const html = readFileSync(join(dist, 'index.html'), 'utf8');
if (!/rel="manifest"/.test(html)) fail('index.html does not link the manifest');
if (!/name="theme-color"/.test(html)) fail('index.html has no theme-color');

if (problems.length) {
  console.error(`PWA audit failed:\n - ${problems.join('\n - ')}`);
  process.exit(1);
}
console.log(
  `PWA audit OK: ${precached.size} precached files, ${chunks.length} JS chunks, ${icons.length} manifest icons.`,
);
