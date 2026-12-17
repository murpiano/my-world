<h1>My World</h1>

<p><img src="docs/screenshot.png" width="100%" alt="A night globe with a travel album and a journey timeline"></p>

---

My World keeps your travel photos and trips on an interactive globe in your browser, on a computer or phone. Explore the sample journey or create a personal archive stored on your device.

[![CI](https://github.com/murpiano/my-world/actions/workflows/ci.yml/badge.svg)](https://github.com/murpiano/my-world/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/murpiano/my-world?color=informational)](https://github.com/murpiano/my-world/releases/tag/v1.0.0)
[![License: MIT](https://img.shields.io/badge/license-MIT-informational)](LICENSE)

[Demo](https://murpiano.github.io/my-world/)

[What you can do](#what-you-can-do)&emsp;[Install](#install)&emsp;[Requirements](#requirements)&emsp;[Rough edges](#rough-edges)

## What you can do

Drag the globe, zoom in, and select a city to see its photographs. Press Play to fly through the journeys, or choose a year or range on the timeline. Open your own archive with a name and home city, then add trips, albums, captions and photographs. Images are resized to a maximum long side of 1600 pixels and stored as JPEG. Download a backup including your uploaded photographs, and restore it in another browser. Switch between English and Russian in Settings; touch controls work in portrait and landscape layouts.

## Screenshots

<p><img src="docs/screenshot-landscape.png" width="100%" alt="Compact landscape layout with the album and timeline in separate areas"></p>

## How it works

### A globe that unrolls

The canvas projection in `src/geo/projection.ts` blends a globe into a flat map. Quaternion rotation follows dragging without a pole lock. Map geometry and demonstration photographs are bundled with the site; no map-tile service is needed.

### One animation clock

`src/engine/engine.ts` owns the frame loop; `src/tour/director.ts` calculates the flights and tour transitions. React receives state changes rather than rendering every frame. Forms and the photo viewer pause the world clock.

### A local archive

`src/data/local-repository.ts` stores archive metadata in localStorage and photographs in IndexedDB. Backups include both. Restore stages new photographs before replacing the archive, so a failed write preserves the previous collection. The published site deliberately runs without cloud accounts; the optional Supabase implementation remains documented in [supabase/](supabase/README.md) for separate deployments.

## Install

### For users

[Demo](https://murpiano.github.io/my-world/)

Open the site in a browser; no installation or registration is required. Press Play to explore, or choose **Menu → Open my archive**, enter your name and select your home city. The first personal archive starts with a copy of the demo.

Changes stay in this browser. Use **Menu → Archive settings → Download backup** before clearing site data or moving to another device. **Back to demo** preserves your archive; opening your archive again returns to the saved collection. Reload the page to receive a published update.

### For developers

Requires Node.js 22.12 or newer and npm.

```bash
git clone https://github.com/murpiano/my-world.git
cd my-world
npm ci
npm run build
npm run preview
```

The build is written to `dist/`; the preview opens at `http://127.0.0.1:3001`. Use `npm run dev` for development. A fresh checkout uses local storage without configuration. For GitHub Pages builds set `VITE_BASE=/my-world/`. Set both Supabase values in `.env.local` only for an intentional backend deployment; see [.env.example](.env.example). The public deployment explicitly leaves them empty.

## System access

| What it touches | Why |
|---|---|
| Browser localStorage | Saves the local profile, archive metadata, language and playback settings. |
| Browser IndexedDB | Keeps photographs selected by the user. |
| Selected files and browser downloads | Imports photographs or backups; exports a backup on request. |
| Site network requests | Loads the app, bundled maps, photos, fonts and city search data. |
| External links | Opens the author profile, contact or source pages when selected. |

The published local mode does not upload your archive or photographs.

## Requirements

A current browser with JavaScript, Canvas and IndexedDB enabled. Internet access is needed to load the site; offline installation is not provided. Allow site storage to save a personal archive. Chromium is covered by automated browser tests; real-device Safari and Firefox verification is not claimed.

## Settings

| What | Where |
|---|---|
| Language and playback speed | Settings button on the globe; `my-world:settings` in localStorage. |
| Local profile and archive | `my-world:user` and `my-world:archive` in localStorage. |
| Uploaded photographs | `photos` object store in the `my-world` IndexedDB database. |
| Portable backup | JSON file downloaded through Archive settings. |

## Testing

```bash
npm run check
npm run build
npx playwright install chromium
npm run e2e:local
npm audit --audit-level=high
```

Local browser tests cover archive creation, photo persistence, backup restoration, mobile layouts and the author signature. Unit tests isolate backend configuration from local environment files. CI checks the app, local browser scenarios and dependency advisories. The optional sharing suite additionally uses a local Supabase in Docker: `npm run db:start`, `npm run e2e`, then `npm run db:stop`.

## Rough edges

- One local archive per browser profile and site address; there is no cloud synchronization in the published site.
- Clearing site data removes the local archive. Keep backups and original photographs; imported photos are resized and recompressed.
- Simultaneous editing in multiple tabs is not supported. Use one editing tab at a time.
- Demonstration place names, trip names and album titles remain in their original language.
- This is a portfolio project with a fixed feature set. Future maintenance focuses on defects and dependencies.

---

<a href="https://github.com/murpiano"><img src="resources/murpiano-signature.gif" alt="Authored by murpiano" height="95"></a>
