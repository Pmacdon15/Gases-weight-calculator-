# Working on this repo

This repo holds two versions of the same gas cylinder load calculator:

- **The website** (Next.js, in `app/`, `components/`, `lib/`). It saves trucks, the load, kg/lbs and cylinder weights in the browser's localStorage under `gas-load:v1`.
- **The Android home screen widget** for the Claude app (`widget/widget.js` and `widget/widget.json`). It runs inside the Claude app, not in Next.js, and is excluded from the TypeScript build and lint.

## Keep both in sync

Any change to how loads work must be made in **both** places in the same PR:

| What | Website | Widget |
| --- | --- | --- |
| Gases, colors, letters | `lib/data.ts` `GASES` | `widget/widget.js` `GASES` |
| Gas grouping for totals | `lib/data.ts` `GROUP`, `TOTALS` | `widget/widget.js` `GROUP`, `TOTALS` |
| Cylinder sizes, weights, which gases | `lib/data.ts` `ITEMS` | `widget/widget.js` `ITEMS` |
| Starting trucks | `lib/data.ts` `TRUCKS` | `widget/widget.js` `TRUCKS` |

When the widget is changed, publish the new version to the widget's artifact in the Claude app, then commit the same `widget.js` and `widget.json` here. When the website changes the rules above, update the widget and republish it too.

The website is a PWA: `app/manifest.ts`, icons in `public/icons/`, and an offline service worker in `public/sw.js` (registered in production only by `components/RegisterServiceWorker.tsx`). If you change what the service worker caches, bump `VERSION` in `sw.js`.

Features only the website has: editing saved trucks with a full form, editing cylinder weights, and undo after clearing the load.
