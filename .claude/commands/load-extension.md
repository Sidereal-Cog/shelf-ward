---
description: Instructions for loading the extension in a browser
---

## Chrome / Brave

1. Build: `npm run build:chrome`
2. Go to `chrome://extensions`
3. Enable **Developer mode** (top-right toggle)
4. Click **Load unpacked** → select `dist/chrome/`
5. The Shelf Ward icon appears in the toolbar

To reload after changes: click the reload icon on the extension card in `chrome://extensions`.

## Firefox

1. Build: `npm run build:firefox`
2. Go to `about:debugging#/runtime/this-firefox`
3. Click **Load Temporary Add-on**
4. Select `dist/firefox/manifest.json`

To reload after changes: click **Reload** in `about:debugging`.
