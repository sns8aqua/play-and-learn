# Security

Play & Learn is a **client-only PWA**: no backend, no accounts, no network calls, no analytics. Family data (profiles, settings, history) lives only in the browser's `localStorage` on the device. That small surface is the main defence, and the rules below keep it small.

## Rules (enforced by `npm run security`)

1. **No secrets in the repo or the bundle.** No API keys, tokens, passwords, private keys or `.env` files, ever. Everything shipped to the browser is public, so a secret in client code is a leaked secret.
2. **No env vars in client code.** `process.env` is forbidden in `src/`. Only `import.meta.env.MODE/DEV/PROD/BASE_URL` may be read (`VITE_*` variables are inlined into public JS).
3. **No network access.** `fetch`, `XMLHttpRequest`, `WebSocket`, `EventSource` and `sendBeacon` are forbidden in `src/`. No third-party URLs in source; fonts, flags and icons are bundled locally.
4. **No code injection sinks.** No `dangerouslySetInnerHTML`, `innerHTML=`, `eval`, `new Function`, `document.write`, string-form timers. Render text through React only.
5. **Untrusted input is validated.** Backup import (`src/core/backup.ts`) and persisted storage (`src/core/storage.ts`) parse JSON and validate every field with type guards (`src/core/validate.ts`) before anything is applied. Corrupt data is quarantined, never trusted. Any new input path (files, URL params, storage) must do the same.
6. **Strict CSP in production builds.** `vite.config.ts` injects a Content-Security-Policy meta tag (`default-src 'self'`, no inline scripts, `object-src 'none'`, `connect-src 'self'`) and `referrer: no-referrer`. The build must contain no inline `<script>` and no source maps.
7. **No sensitive data in profiles.** Names and avatars only. Do not add fields for real addresses, birthdays, photos, or anything identifying a child beyond a nickname.
8. **Dependencies stay clean.** `npm audit --omit=dev` must report nothing at moderate or above. Dependencies are pinned via `package-lock.json`; add new ones sparingly and review them.
9. **Git safety.** `.env*` is git-ignored. Never push, reset or force from automation (see `CLAUDE.md`).

## Checks

```bash
npm run build      # produces dist/ (CSP injected)
npm run security   # secret scan, forbidden files, risky APIs, env/network rules, CSP, source maps, npm audit
```

`scripts/security-check.mjs` scans every tracked and untracked-but-not-ignored file, plus `dist/`. It exits non-zero on any violation. Run it, together with lint, typecheck and tests, **before every commit and before every release**.

## Deployment (Phase 7)

A `<meta>` CSP cannot set `frame-ancestors`. When hosting, also send these HTTP headers:

```
Content-Security-Policy: frame-ancestors 'none'
X-Content-Type-Options: nosniff
Referrer-Policy: no-referrer
Permissions-Policy: camera=(), microphone=(), geolocation=()
Strict-Transport-Security: max-age=63072000; includeSubDomains
```

Serve over HTTPS only (required for the service worker anyway).

## Backups and privacy

Exported backup files contain all profiles and history in plain JSON. Tell users to store them privately. Importing a file replaces local data only after full validation.

## Reporting a problem

This is a private family project. If you find a vulnerability or an accidentally committed secret, open a private note to the maintainer. If a secret was ever committed, **rotate it first**, then remove it from history.
