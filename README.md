# Shelf Ward

A browser extension that lets you block authors on Amazon and gray out their search results.

## How it works

On Amazon search results pages, each author link gets a **Block** button. Click it to suppress that author's results. Blocked results are grayed out and desaturated. Hover a blocked button to reveal **Unblock**.

On book detail pages, Block buttons appear next to the author's name in the byline and in the "About the Author" section. The book cover image is also grayed out when the author is blocked. Books by blocked authors in recommendation carousels (e.g. "Customers who viewed this item also viewed") are grayed out as well.

On author store pages, a large Block button appears by the Follow button. When the author is blocked, their photo is grayed out and a red overlay with an **Unblock** banner covers the page.

Blocked authors are stored in `browser.storage.sync` so the list persists across sessions and devices. If a change can't be saved, a message explains what to do.

Click the toolbar icon to open the options page and manage your blocked list.

## Tech stack

- **TypeScript** + **React 19**
- **Vite 8** (multi-entry build: options page, background service worker, content script)
- **Tailwind CSS 4** with Sidereal Cog design tokens
- **webextension-polyfill** for Chrome/Firefox API compatibility
- **Vitest** + **React Testing Library** for unit tests
- Manifest V3 — separate manifests for Chrome and Firefox

## Development

```bash
npm install

# Chrome (watch mode)
npm run dev

# Firefox (watch mode)
npm run dev:firefox
```

## Building

```bash
# Both Chrome and Firefox
npm run build

# Chrome only → dist/chrome/
npm run build:chrome

# Firefox only → dist/firefox/
npm run build:firefox
```

## Testing

```bash
npm test           # interactive watch mode
npm run test:run   # single run
```

## Loading the extension

**Chrome / Brave:**
1. Go to `chrome://extensions`
2. Enable **Developer mode**
3. Click **Load unpacked** → select `dist/chrome/`
4. After a rebuild, click the reload icon on the extension card in `chrome://extensions`

**Firefox:**
1. Go to `about:debugging#/runtime/this-firefox`
2. Click **Load Temporary Add-on** → select `dist/firefox/manifest.json`
3. After a rebuild, click **Reload** in `about:debugging`

## Project structure

```
src/
  background.ts      Service worker — opens options page on icon click
  content.ts         Amazon page injection — wires storage to DOM utilities
  contentUtils.ts    Pure DOM functions (testable): inject buttons, suppress results/images/carousels
  Options.tsx        Options page React component
  options-main.tsx   Options page entry point
  types.ts           Shared types: BlockedAuthor, StorageData
  index.css          Tailwind base + SC design tokens

tests/
  setup.ts           Vitest setup with webextension-polyfill mocks
  unit/              Unit tests for content script utilities
```

## License

The source code is licensed under the [MIT License](LICENSE).

Sidereal Cog brand assets, including the Sidereal Cog and Shelf Ward names, logos, and icons, are not covered by the MIT License. See [NOTICE](NOTICE).

---

A [Sidereal Cog](https://siderealcog.com) project.
