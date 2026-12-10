---
name: pwa-and-release
description: >-
  Use this skill ONLY when the user explicitly asks to bump app version,
  modify VitePWA manifest or Workbox caching settings, or prepare and verify
  a production build or release for shiny-dex-tracker.
---

# PWA Configuration & Production Release Checklist

> **Guardrail**: Do not modify `src/config/version.ts` or `vite.config.ts` unless the user explicitly requests it.

## Key Files
- `src/config/version.ts` — Exports `APP_VERSION` (injected from `package.json` via Vite `define` as `__APP_VERSION__`) and `BUILD_DATE`.
- `vite.config.ts` — Configures `VitePWA`, path alias (`@`), global SCSS `additionalData`, and local `server` settings.
- `public/launcherIcon/` — PWA icons (`192-192.png`, `512-512.png`).

## VitePWA Configuration Notes (`vite.config.ts`)
- **`registerType: 'autoUpdate'`**: Service worker auto-updates when a new build deploys; `devOptions.enabled` is `false` during local dev.
- **Manifest**: `display: 'standalone'`, icons `192x192` and `512x512` (including `any maskable`).
- **Workbox Precache**: `globPatterns: ['**/*.{js,css,html,json,png,jpg,webp,svg,ico}']` precaches app shell, assets, `raw-pokemon-data.json` and the `public/data/` detail files for offline use.
- **Workbox Runtime Cache**:
  - `urlPattern: /^https:\/\/raw\.githubusercontent\.com\/PokeAPI\/sprites\/.*/i`
  - `handler: 'CacheFirst'`
  - `cacheName: 'pokemon-sprites'`, `maxEntries: 3000`, `maxAgeSeconds: 60 * 60 * 24 * 365`, `statuses: [0, 200]`.
- **Dev `server` block**: `vite.config.ts` currently has a `server: { host: '0.0.0.0', port: 5173 }` block marked `// DELETE on production`. Confirm with the user before changing or removing it.

## Release & Production Verification Steps

1. **Bump version** (only if requested): update `version` in `package.json` (and keep `package-lock.json` in sync) as the single source of truth for `APP_VERSION`, and update `BUILD_DATE` in `src/config/version.ts`.
2. **Run full automated checks**:
   ```bash
   npm run type-check
   npm run test:unit -- --run
   npm run lint
   npm run format:check
   ```
3. **Build production bundle**:
   ```bash
   npm run build
   ```
   Confirm `dist/` contains the generated service worker (`sw.js`), `manifest.webmanifest`, and `raw-pokemon-data.json`.
4. **Verify production bundle in a real browser**:
   - Start `npm run preview` and open the preview URL in a real browser at mobile viewport (`390x844`).
   - Confirm the app boots cleanly, loads `raw-pokemon-data.json`, registers the PWA manifest/service worker without console errors, and persists caught data across reload.
   - Stop `npm run preview` when finished.
