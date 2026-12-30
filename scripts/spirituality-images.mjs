// Helper for the spirituality artwork in src/assets/spirituality/<gods|festivals>/<id>.webp
//
//   node scripts/spirituality-images.mjs status            what is done, what is missing
//   node scripts/spirituality-images.mjs next [n]          prompts for the next n missing images
//   node scripts/spirituality-images.mjs prompt <id>       the prompt for one id
//   node scripts/spirituality-images.mjs add <id> <file>   convert one download and file it
//   node scripts/spirituality-images.mjs ingest <dir>      convert a folder of <id>.png files
//
// Generate the images yourself (for example in ChatGPT) using the prompts from
// `prompt`/`next`, then let `add`/`ingest` do the resize, WebP encode, naming and placement.
// Encoding needs one of cwebp, magick/convert or sips on PATH; the script probes for them.
import { execFileSync } from 'node:child_process';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const KINDS = ['gods', 'festivals'];
const EXTS = ['.webp', '.jpg', '.jpeg', '.png']; // must stay in step with src/learn/spirituality/images.ts
const MAX_W = 1600;
const MAX_H = 1200;
// 72 keeps these busy temple illustrations near the ~150 KB budget below without giving up
// resolution; 80 landed them at 200-440 KB, which would blow the precache budget at 52 files.
const QUALITY = 72;
// Images are precached by the service worker (webp is in vite.config.ts globPatterns), so each
// file is offline bundle weight. Phase 8 budgets ~150 KB each (52 files ≈ 8 MB); warn past 220.
const TARGET_KB = 150;
const BIG_KB = 220;

const STYLE = {
  gods: 'A beautiful, respectful, natural-looking devotional portrait in the style of rich South Indian temple art blended with soft photorealism. Warm golden light, detailed traditional jewellery and clothing, serene expression, clean uncluttered background, 4:3 landscape, no text, no watermark.',
  festivals:
    'A vivid, natural, photorealistic documentary-style photograph with authentic Indian people, clothing and setting, golden-hour light, joyful and respectful mood, shallow depth of field, 4:3 landscape, no text, no watermark.',
};

const items = (kind) =>
  JSON.parse(readFileSync(join(ROOT, `learn-content/spirituality/${kind}.json`), 'utf8')).items;

const entriesIn = (dir) =>
  existsSync(dir) ? readdirSync(dir).filter((f) => !f.startsWith('.')) : [];

/**
 * Which of `entries` is the image for `id`, as the app would see it.
 *
 * Deliberately matches real directory entries rather than probing with existsSync: macOS is
 * case-insensitive, so `GANESHA.PNG` answers to `ganesha.png` on disk, while the glob in
 * src/learn/spirituality/images.ts is case-sensitive and never sees it. Such a file is
 * reported as `miscased` instead of being counted as done, because the app shows the
 * placeholder for it.
 */
export function matchForId(entries, id) {
  const wanted = EXTS.map((ext) => id + ext);
  const exact = entries.find((f) => wanted.includes(f));
  return {
    exact,
    miscased: exact ? undefined : entries.find((f) => wanted.includes(f.toLowerCase())),
  };
}

/** Every subject, with its id, kind, prompt and the image file it already has. */
function catalogue() {
  return KINDS.flatMap((kind) => {
    const dir = join(ROOT, 'src/assets/spirituality', kind);
    const entries = entriesIn(dir);
    return items(kind).map((item) => {
      const { exact, miscased } = matchForId(entries, item.id);
      return {
        ...item,
        kind,
        dir,
        file: exact ? join(dir, exact) : undefined,
        miscased: miscased ? join(dir, miscased) : undefined,
        prompt: `${item.visual}. ${STYLE[kind]}`,
      };
    });
  });
}

// --- image dimensions, without pulling in a dependency ----------------------

function dimensions(file) {
  let b;
  try {
    b = readFileSync(file);
  } catch {
    return null;
  }
  // PNG
  if (b.length > 24 && b.toString('latin1', 1, 4) === 'PNG')
    return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
  // WebP
  if (
    b.length > 30 &&
    b.toString('latin1', 0, 4) === 'RIFF' &&
    b.toString('latin1', 8, 12) === 'WEBP'
  ) {
    const tag = b.toString('latin1', 12, 16);
    if (tag === 'VP8 ') return { w: b.readUInt16LE(26) & 0x3fff, h: b.readUInt16LE(28) & 0x3fff };
    if (tag === 'VP8L') {
      const n = b.readUInt32LE(21);
      return { w: (n & 0x3fff) + 1, h: ((n >> 14) & 0x3fff) + 1 };
    }
    if (tag === 'VP8X')
      return {
        w: (b.readUIntLE(24, 3) & 0xffffff) + 1,
        h: (b.readUIntLE(27, 3) & 0xffffff) + 1,
      };
  }
  // JPEG: walk the marker segments to the frame header
  if (b.length > 4 && b[0] === 0xff && b[1] === 0xd8) {
    for (let i = 2; i + 9 < b.length;) {
      if (b[i] !== 0xff) {
        i++;
        continue;
      }
      const marker = b[i + 1];
      if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
        i += 2;
        continue;
      }
      const len = b.readUInt16BE(i + 2);
      const isFrame = marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker);
      if (isFrame) return { h: b.readUInt16BE(i + 5), w: b.readUInt16BE(i + 7) };
      i += 2 + len;
    }
  }
  return null;
}

export const ratioNote = ({ w, h }) => {
  const r = w / h;
  if (Math.abs(r - 4 / 3) < 0.04) return null;
  if (r < 1) return 'portrait, not 4:3 landscape';
  return `${r.toFixed(2)}:1, not 4:3`;
};

// --- encoder ----------------------------------------------------------------

const has = (bin) => {
  try {
    execFileSync('/bin/sh', ['-c', `command -v "$1"`, 'sh', bin], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
};

/** Resize to fit inside MAX_W x MAX_H (aspect kept, never upscaled) and encode to WebP. */
function encoders(src, out, w, h) {
  const scale = Math.min(MAX_W / w, MAX_H / h, 1);
  const tw = Math.max(1, Math.round(w * scale));
  const th = Math.max(1, Math.round(h * scale));
  return [
    {
      bin: 'cwebp',
      args: ['-quiet', '-q', String(QUALITY), '-resize', String(tw), String(th), src, '-o', out],
    },
    { bin: 'magick', args: [src, '-resize', `${tw}x${th}`, '-quality', String(QUALITY), out] },
    { bin: 'convert', args: [src, '-resize', `${tw}x${th}`, '-quality', String(QUALITY), out] },
    {
      bin: 'sips',
      args: [
        '-s',
        'format',
        'webp',
        '-s',
        'formatOptions',
        String(QUALITY),
        '-Z',
        String(Math.max(tw, th)),
        src,
        '--out',
        out,
      ],
    },
  ];
}

let cachedEncoder;
/** First encoder on PATH that can actually produce a WebP here (sips support varies). */
function pickEncoder() {
  if (cachedEncoder !== undefined) return cachedEncoder;
  const probeDir = mkdtempSync(join(tmpdir(), 'spirit-probe-'));
  // A 1x1 PNG to test each candidate against.
  const png = join(probeDir, 'probe.png');
  writeFileSync(
    png,
    Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
      'base64',
    ),
  );
  cachedEncoder = null;
  for (const cand of encoders(png, join(probeDir, 'probe.webp'), 1, 1)) {
    if (!has(cand.bin)) continue;
    try {
      execFileSync(cand.bin, cand.args, { stdio: 'ignore' });
      if (existsSync(join(probeDir, 'probe.webp'))) {
        cachedEncoder = cand.bin;
        break;
      }
    } catch {
      /* try the next one */
    }
    rmSync(join(probeDir, 'probe.webp'), { force: true });
  }
  rmSync(probeDir, { recursive: true, force: true });
  return cachedEncoder;
}

function convert(src, out, dims) {
  const bin = pickEncoder();
  if (!bin) {
    console.error(
      'No WebP encoder found. Install one of:\n' +
        '  brew install webp        (gives cwebp, recommended)\n' +
        '  brew install imagemagick (gives magick)\n' +
        'Or drop .png/.jpg files in directly, which the app also accepts.',
    );
    process.exit(1);
  }
  const cand = encoders(src, out, dims.w, dims.h).find((c) => c.bin === bin);
  execFileSync(cand.bin, cand.args, { stdio: 'ignore' });
}

// --- commands ---------------------------------------------------------------

function status() {
  const all = catalogue();
  for (const kind of KINDS) {
    const group = all.filter((i) => i.kind === kind);
    const done = group.filter((i) => i.file);
    console.log(`\n${kind}  ${done.length}/${group.length}`);
    for (const i of group.filter((x) => !x.file)) {
      if (i.miscased)
        console.log(
          `  rename   ${i.id} — ${basename(i.miscased)} is there, but the app only matches lowercase: ${i.id}${extname(i.miscased).toLowerCase()}`,
        );
      else console.log(`  missing  ${i.id}`);
    }
    for (const i of done) {
      const notes = [];
      const d = dimensions(i.file);
      const kb = Math.round(statSync(i.file).size / 1024);
      if (d) {
        const r = ratioNote(d);
        if (r) notes.push(r);
        if (d.w < 800) notes.push(`only ${d.w}px wide`);
      } else notes.push('unreadable image');
      if (kb > BIG_KB) notes.push(`${kb} KB, over the ~${TARGET_KB} KB precache budget`);
      if (notes.length) console.log(`  check    ${i.id} — ${notes.join('; ')}`);
    }
  }
  // Files sitting in the folders that no id claims.
  const ids = new Set(all.map((i) => `${i.kind}/${i.id}`));
  for (const kind of KINDS) {
    const dir = join(ROOT, 'src/assets/spirituality', kind);
    if (!existsSync(dir)) continue;
    for (const f of readdirSync(dir)) {
      if (f.startsWith('.')) continue;
      const stem = basename(f, extname(f));
      if (!ids.has(`${kind}/${stem}`) || !EXTS.includes(extname(f).toLowerCase()))
        console.log(`\nunclaimed  ${kind}/${f} — no content id matches this name`);
    }
  }
  const done = all.filter((i) => i.file).length;
  console.log(`\n${done}/${all.length} images in place.`);
}

function promptFor(args) {
  const id = args[0];
  const found = catalogue().find((i) => i.id === id);
  if (!found) {
    console.error(`Unknown id "${id}". Run status to see them all.`);
    process.exit(1);
  }
  console.log(`Subject: ${found.prompt}`);
}

function next(args) {
  const n = Number(args[0] ?? 1);
  const missing = catalogue().filter((i) => !i.file);
  if (!missing.length) return console.log('Nothing missing, all 52 are in place.');
  for (const i of missing.slice(0, n)) {
    console.log(`\n--- ${i.kind}/${i.id} ---\nSubject: ${i.prompt}`);
  }
  console.log(
    `\n${missing.length} still missing. Save each as ${missing[0].kind}/<id>.webp, or use:`,
  );
  console.log(`  node scripts/spirituality-images.mjs add ${missing[0].id} ~/Downloads/<file>.png`);
}

function add(args) {
  const force = args.includes('--force');
  const [id, src] = args.filter((a) => a !== '--force');
  if (!id || !src) {
    console.error('Usage: add <id> <file> [--force]');
    process.exit(1);
  }
  const entry = catalogue().find((i) => i.id === id);
  if (!entry) {
    console.error(`Unknown id "${id}". Run status to see them all.`);
    process.exit(1);
  }
  const from = resolve(src);
  if (!existsSync(from)) {
    console.error(`No such file: ${from}`);
    process.exit(1);
  }
  const dims = dimensions(from);
  if (!dims) {
    console.error(`${from} is not a readable png/jpeg/webp.`);
    process.exit(1);
  }
  const out = join(entry.dir, `${id}.webp`);
  const existing = entry.file ?? entry.miscased;
  if (existing && !force) {
    console.error(`${basename(existing)} already exists. Pass --force to replace it.`);
    process.exit(1);
  }
  mkdirSync(entry.dir, { recursive: true });
  // Encode to a temp file first, so that a source already living in the assets folder is
  // not removed before it has been read.
  const stage = mkdtempSync(join(tmpdir(), 'spirit-add-'));
  const staged = join(stage, `${id}.webp`);
  try {
    convert(from, staged, dims);
    // Clear any *other* file for this id (a .png, or a miscased one), so the glob cannot
    // pick up two images for the same subject. `out` itself is overwritten in place.
    for (const f of entriesIn(entry.dir)) {
      const other = join(entry.dir, f);
      if (other === out) continue;
      if (!EXTS.includes(extname(f).toLowerCase())) continue;
      if (basename(f, extname(f)).toLowerCase() !== id) continue;
      try {
        rmSync(other);
      } catch {
        console.log(
          `  note: could not remove the old ${f} — delete it by hand, or the app may use it instead.`,
        );
      }
    }
    copyFileSync(staged, out);
  } finally {
    rmSync(stage, { recursive: true, force: true });
  }
  const kb = Math.round(statSync(out).size / 1024);
  const d = dimensions(out) ?? dims;
  const note = ratioNote(dims);
  console.log(`${entry.kind}/${id}.webp  ${d.w}x${d.h}  ${kb} KB`);
  if (note)
    console.log(
      `  note: source was ${note} — the app crops to 4:3 in the card, so check it looks right.`,
    );
  if (dims.w < MAX_W) console.log(`  note: source was only ${dims.w}px wide, no upscaling done.`);
  if (kb > BIG_KB)
    console.log(
      `  note: over the ~${TARGET_KB} KB precache budget — these are bundled for offline use.`,
    );
}

function ingest(args) {
  const force = args.includes('--force');
  const dir = resolve(args.filter((a) => a !== '--force')[0] ?? '.');
  if (!existsSync(dir)) {
    console.error(`No such directory: ${dir}`);
    process.exit(1);
  }
  let added = 0;
  const skipped = [];
  for (const f of readdirSync(dir)) {
    if (f.startsWith('.') || !EXTS.includes(extname(f).toLowerCase())) continue;
    const id = basename(f, extname(f))
      .toLowerCase()
      .replace(/[\s_]+/g, '-');
    // Re-read each time: an earlier file in this same run may have filled the slot.
    const entry = catalogue().find((i) => i.id === id);
    if (!entry) {
      skipped.push(`${f} — name does not match any id`);
      continue;
    }
    if ((entry.file || entry.miscased) && !force) {
      skipped.push(`${f} — ${id} already has an image, use --force`);
      continue;
    }
    add([id, join(dir, f), ...(force ? ['--force'] : [])]);
    added++;
  }
  console.log(`\nAdded ${added}.`);
  for (const s of skipped) console.log(`  skipped ${s}`);
}

// Only act when run as a command; importing (for the tests) must not do anything.
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [cmd = 'status', ...rest] = process.argv.slice(2);
  const commands = { status, next, prompt: promptFor, add, ingest };
  if (!commands[cmd]) {
    console.error(`Unknown command "${cmd}". Try: ${Object.keys(commands).join(', ')}`);
    process.exit(1);
  }
  commands[cmd](rest);
}
