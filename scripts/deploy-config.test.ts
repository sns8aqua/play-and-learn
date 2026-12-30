import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Keeps vercel.json and netlify.toml consistent with SECURITY.md ("Deployment").
const SECURITY_HEADERS: Record<string, string> = {
  'Content-Security-Policy': "frame-ancestors 'none'",
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'Strict-Transport-Security': 'max-age=63072000; includeSubDomains',
};
const IMMUTABLE = 'public, max-age=31536000, immutable';

interface VercelConfig {
  rewrites: { source: string; destination: string }[];
  headers: { source: string; headers: { key: string; value: string }[] }[];
}
const vercel = JSON.parse(readFileSync('vercel.json', 'utf8')) as VercelConfig;
const netlify = readFileSync('netlify.toml', 'utf8');
const security = readFileSync('SECURITY.md', 'utf8');

describe('SECURITY.md is the source of truth for hosting headers', () => {
  it.each(Object.entries(SECURITY_HEADERS))('lists %s', (key, value) => {
    expect(security).toContain(`${key}: ${value}`);
  });
});

describe('vercel.json', () => {
  const rule = vercel.rewrites[0]!;
  const re = new RegExp(`^${rule.source}$`);
  it('rewrites app routes to the SPA shell but not files or assets', () => {
    expect(rule.destination).toBe('/index.html');
    for (const p of ['/', '/leaderboard', '/settings', '/play/trivia-battle']) {
      expect(re.test(p), p).toBe(true);
    }
    for (const p of ['/assets/index-abc.js', '/sw.js', '/manifest.webmanifest', '/robots.txt']) {
      expect(re.test(p), p).toBe(false);
    }
  });
  it('sends every security header on all paths', () => {
    const all = vercel.headers.find((h) => h.source === '/(.*)')!;
    for (const [key, value] of Object.entries(SECURITY_HEADERS)) {
      expect(all.headers).toContainEqual({ key, value });
    }
  });
  it('caches hashed assets forever and never caches the shell or sw.js', () => {
    const cache = (source: string) =>
      vercel.headers
        .find((h) => h.source === source)
        ?.headers.find((h) => h.key === 'Cache-Control')?.value;
    expect(cache('/assets/(.*)')).toBe(IMMUTABLE);
    const shell = cache('/((?!assets/).*)')!;
    expect(shell).toContain('max-age=0');
    expect(shell).toContain('must-revalidate');
    // The shell rule must cover sw.js and index.html, and must not match assets.
    const shellRe = /^\/((?!assets\/).*)$/;
    expect(shellRe.test('/sw.js')).toBe(true);
    expect(shellRe.test('/index.html')).toBe(true);
    expect(shellRe.test('/assets/index-abc.js')).toBe(false);
  });
});

describe('netlify.toml', () => {
  it('publishes dist with an SPA fallback rewrite (status 200)', () => {
    expect(netlify).toMatch(/publish = "dist"/);
    expect(netlify).toMatch(
      /\[\[redirects\]\]\s+from = "\/\*"\s+to = "\/index\.html"\s+status = 200/,
    );
    expect(netlify).not.toMatch(/force = true/);
  });
  it.each(Object.entries(SECURITY_HEADERS))('sends %s', (key, value) => {
    expect(netlify).toContain(`${key} = "${value}"`);
  });
  it('caches hashed assets forever and never caches sw.js or the shell', () => {
    expect(netlify).toMatch(
      new RegExp(`for = "/assets/\\*"\\s+\\[headers.values\\]\\s+Cache-Control = "${IMMUTABLE}"`),
    );
    expect(netlify).toMatch(/for = "\/sw\.js"\s+\[headers\.values\]\s+Cache-Control = "no-cache/);
    expect(netlify).toMatch(
      /for = "\/\*"[\s\S]*Cache-Control = "public, max-age=0, must-revalidate"/,
    );
  });
});
