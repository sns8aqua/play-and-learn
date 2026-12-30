#!/usr/bin/env node
// Security gate: fails (exit 1) on leaked secrets, tracked env files, risky APIs,
// third-party URLs in source, missing CSP in the build, or vulnerable prod dependencies.
// Usage: npm run security   (run `npm run build` first to also check dist/)
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, extname } from 'node:path';

const failures = [];
const fail = (msg) => failures.push(msg);

const SECRET_PATTERNS = [
  ['AWS access key', /\bAKIA[0-9A-Z]{16}\b/],
  ['Private key block', /-----BEGIN (?:RSA |EC |OPENSSH |DSA |PGP )?PRIVATE KEY-----/],
  ['GitHub token', /\bgh[pousr]_[A-Za-z0-9]{30,}\b/],
  ['Slack token', /\bxox[abprs]-[A-Za-z0-9-]{10,}\b/],
  ['Google API key', /\bAIza[0-9A-Za-z_-]{35}\b/],
  ['Anthropic/OpenAI-style key', /\bsk-(?:ant-)?[A-Za-z0-9_-]{20,}\b/],
  ['JWT', /\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/],
  [
    'Hard-coded credential assignment',
    /\b(?:api[_-]?key|secret|passwd|password|access[_-]?token|auth[_-]?token)\b\s*[:=]\s*['"][^'"\s]{8,}['"]/i,
  ],
];

const FORBIDDEN_TRACKED = [
  /(^|\/)\.env(\..*)?$/,
  /\.(pem|p12|pfx|key|keystore)$/i,
  /(^|\/)credentials/i,
  /(^|\/)secrets?\//i,
];

const RISKY_SOURCE = [
  ['dangerouslySetInnerHTML', /dangerouslySetInnerHTML/],
  ['innerHTML / outerHTML assignment', /\.(?:inner|outer)HTML\s*=/],
  ['eval()', /\beval\s*\(/],
  ['new Function()', /\bnew Function\s*\(/],
  ['document.write', /document\.write\s*\(/],
  ['string-form setTimeout/setInterval', /\bset(?:Timeout|Interval)\s*\(\s*['"`]/],
  ['unrestricted window.open', /window\.open\s*\((?![^)]*noopener)/],
  [
    'network call (app is client-only/offline)',
    /\b(?:fetch|XMLHttpRequest|WebSocket|EventSource|sendBeacon)\b\s*[(.]/,
  ],
];

const isTest = (f) => /\.test\.tsx?$/.test(f) || f.startsWith('tests/');
const isText = (f) =>
  /\.(?:ts|tsx|js|mjs|cjs|json|md|html|css|svg|yml|yaml|csv|webmanifest)$/.test(f);
const SELF = 'scripts/security-check.mjs';

const tracked = execFileSync('git', ['ls-files', '-co', '--exclude-standard'], { encoding: 'utf8' })
  .split('\n')
  .filter(Boolean)
  .filter((f) => existsSync(f));

// 1. Forbidden files (never commit env/key material)
for (const f of tracked)
  if (FORBIDDEN_TRACKED.some((re) => re.test(f))) fail(`Forbidden file in repo: ${f}`);

// 2. Secrets + risky code + env usage + external URLs in source
for (const f of tracked) {
  if (f === SELF || f === 'package-lock.json' || !isText(f) || statSync(f).size > 2_000_000)
    continue;
  const text = readFileSync(f, 'utf8');
  const lines = text.split('\n');
  lines.forEach((line, i) => {
    for (const [name, re] of SECRET_PATTERNS) {
      if (re.test(line)) fail(`${f}:${i + 1} possible secret (${name})`);
    }
  });
  if (/^src\//.test(f) && !isTest(f)) {
    lines.forEach((line, i) => {
      for (const [name, re] of RISKY_SOURCE)
        if (re.test(line)) fail(`${f}:${i + 1} risky API: ${name}`);
      if (/process\.env/.test(line))
        fail(`${f}:${i + 1} process.env must not be used in client code`);
      const env = line.match(/import\.meta\.env\.([A-Z_]+)/);
      if (env && !['MODE', 'DEV', 'PROD', 'BASE_URL'].includes(env[1])) {
        fail(
          `${f}:${i + 1} import.meta.env.${env[1]} would be bundled into public JS; only MODE/DEV/PROD/BASE_URL allowed`,
        );
      }
      if (/https?:\/\/(?!www\.w3\.org\/)/.test(line) && !/^\s*(\/\/|\*|\/\*)/.test(line)) {
        fail(`${f}:${i + 1} third-party URL in source (no external requests allowed)`);
      }
    });
  }
}

// 3. Built output: no secrets, CSP present, no external origins
function walk(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)],
  );
}
if (existsSync('dist')) {
  const files = walk('dist');
  for (const f of files) {
    if (/\.map$/.test(f)) fail(`Source map shipped in build: ${f}`);
    if (!['.js', '.html', '.css', '.json', '.webmanifest'].includes(extname(f))) continue;
    const text = readFileSync(f, 'utf8');
    for (const [name, re] of SECRET_PATTERNS)
      if (re.test(text)) fail(`${f} possible secret (${name})`);
  }
  const html = existsSync('dist/index.html') ? readFileSync('dist/index.html', 'utf8') : '';
  if (!/Content-Security-Policy/.test(html))
    fail('dist/index.html is missing the Content-Security-Policy meta tag');
  if (/<script(?![^>]*\bsrc=)[^>]*>/.test(html))
    fail('dist/index.html contains an inline script (breaks CSP)');
} else {
  console.warn('note: dist/ not found, skipping build checks (run `npm run build` first).');
}

// 4. Dependency vulnerabilities (production deps)
try {
  execFileSync('npm', ['audit', '--omit=dev', '--audit-level=moderate'], { stdio: 'pipe' });
} catch (e) {
  const out = String(e.stdout ?? '');
  if (/vulnerabilit/.test(out)) fail(`npm audit reported vulnerabilities:\n${out.trim()}`);
  else console.warn('note: npm audit could not run (offline?); skipped.');
}

if (failures.length) {
  console.error(
    `\nSecurity check FAILED (${failures.length}):\n` + failures.map((f) => ` - ${f}`).join('\n'),
  );
  process.exit(1);
}
console.log('Security check passed.');
