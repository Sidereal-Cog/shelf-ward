# Claude Instructions — Shelf Ward

## Project Overview

Shelf Ward is a Manifest V3 browser extension (Chrome + Firefox) that lets users block authors on Amazon. Blocked search results are visually suppressed. On book detail pages (`/dp/` and `/gp/product/`), block buttons appear in the byline and in the "About the Author" section (`#moreAboutTheAuthorCard_feature_div`), the cover image and About the Author photos are grayed out, and books by blocked authors in recommendation carousels (e.g. "Customers who viewed this item also viewed") are also grayed out. On author store pages (`/stores/<name>/author/<id>`), a large block button appears by the Follow button; when the author is blocked, their photo is grayed out and a red overlay with an Unblock banner covers the page. A failed save shows a toast on Amazon pages and an inline error on the options page. Author identity is stored as `{ id, name }` where `id` is either the Amazon author page ID (`B[A-Z0-9]+`) or a name-based key (`author:Name`) for co-authors without a profile page.

## Tech Stack

- **TypeScript** strict mode, no `any`
- **React 19** — functional components + hooks only
- **Vite 8** — multi-entry build (options page, background, content script)
- **Tailwind CSS 4** — utilities only, no custom CSS files (except `src/index.css` for `@theme` tokens)
- **webextension-polyfill** — always use `browser.*`, never `chrome.*` directly
- **Vitest** + React Testing Library

## Key Architecture

```
src/
  background.ts     Minimal service worker — opens options page on icon click
  content.ts        Wires browser storage to DOM utilities; has module-level side effects
  contentUtils.ts   Pure, exported DOM functions — testable without browser mocks
  Options.tsx       Full-page React options UI
  options-main.tsx  Options page entry point
  types.ts          BlockedAuthor { id, name } + StorageData  (id is ASIN or "author:Name")
  index.css         @import "tailwindcss" + @theme SC tokens
```

**Important:** `content.ts` has side effects at module level (`init()`, `attachObserver()`). Tests should import from `contentUtils.ts` directly, not `content.ts`.

**Build note:** `content.ts` and `background.ts` are bundled by esbuild (IIFE format) via a custom Vite plugin — they are not rollup entries. Only `options.html` goes through Vite's rollup pipeline. Add new content/background scripts via the `bundleContentScripts` plugin in `vite.config.ts`.

## Coding Rules

1. **TypeScript** — no `any`; cast browser storage results via `(data as unknown) as StorageData`
2. **React** — functional components, hooks only, always clean up `useEffect` listeners
3. **Browser APIs** — `browser.*` from `webextension-polyfill` everywhere
4. **Tailwind** — utilities only; SC brand colors available as `text-sc-navy`, `bg-sc-blue`, etc.
5. **Comments** — Write code for a human reader. Give every file, exported function and React component a short JSDoc block that says what it does and why, and note any Amazon DOM selectors or page structure it relies on. Add inline comments where the reasoning isn't obvious from the code: regexes (with an example input), DOM traversal, timing and debounce values, browser quirks. Skip comments that only restate the code. When you change code, update its comments.
6. **Extension context invalidated** — In Chrome MV3, `browser.storage` calls inside callbacks (setTimeout, MutationObserver, event listeners) can throw *synchronously* when the extension is reloaded, before any Promise is returned. A `.catch()` alone won't catch this. Always pair with an outer `try/catch` that disconnects the observer or otherwise cleans up:
   ```typescript
   try {
     void browser.storage.sync.get(...).then(...).catch(() => observer.disconnect());
   } catch {
     observer.disconnect();
   }
   ```

## Build & Dev Commands

```bash
npm run dev              # Chrome watch mode
npm run dev:firefox      # Firefox watch mode
npm run build            # Both Chrome + Firefox (production)
npm run build:chrome     # Chrome only → dist/chrome/
npm run build:firefox    # Firefox only → dist/firefox/
npm run package          # Build both and zip to releases/
npm run test             # Vitest watch mode
npm run test:run         # Single run
npm run lint             # ESLint
```

## Loading the Extension

**Chrome:** `chrome://extensions` → Developer mode → Load unpacked → `dist/chrome/`
**Firefox:** `about:debugging` → Load Temporary Add-on → `dist/firefox/manifest.json`

## Types

```typescript
BlockedAuthor { id: string; name: string }
// id is either a bare ASIN ("B001AAAA00") or a name key ("author:Full Name")

StorageData { blockedAuthors: BlockedAuthor[] }
// stored under the key "blockedAuthors" in browser.storage.sync
```

## contentUtils.ts — Exported API

| Function | Signature | Purpose |
|----------|-----------|---------|
| `injectStyles` | `() → void` | Injects the `STYLES` CSS into the page (idempotent) |
| `extractAuthorId` | `(href: string) → string \| null` | Parses `/e/BASIN` → `"BASIN"` or `field-author=X` → `"author:X"` from a URL |
| `getBlockedIds` | `(authors: BlockedAuthor[]) → Set<string>` | Returns a Set of blocked author IDs for fast lookup |
| `exceedsSyncItemQuota` | `(authors: BlockedAuthor[]) → boolean` | Whether the list is over the 8,192-byte sync item limit |
| `getSaveErrorMessage` | `(author, attempted: BlockedAuthor[] \| null) → string` | Message for a failed save; says the list is full when `attempted` is over quota |
| `showToast` | `(message: string) → void` | Shows a `role="alert"` toast for 6 seconds, replacing any existing one |
| `createBlockButton` | `(author, isBlocked, onToggle) → HTMLButtonElement` | Creates a styled Block/Blocked/Unblock button |
| `injectButtons` | `(blocked, onToggle) → void` | Inserts block buttons on search result cards (`[data-component-type="s-search-result"]`) |
| `injectButtonsOnDetailPage` | `(blocked, onToggle) → void` | Inserts block buttons in `#bylineInfo`, `.author`, and `#moreAboutTheAuthorCard_feature_div` |
| `suppressCards` | `(blocked) → void` | Toggles `.sw-blocked` on the grandparent of `[data-cy="image-container"]` in each search result card |
| `suppressCarouselItems` | `(blocked) → void` | Toggles `.sw-blocked` on carousel `<li>` items outside the main product area |
| `suppressAboutAuthorImages` | `(blocked) → void` | Toggles `.sw-blocked` around author photos in `#moreAboutTheAuthorCard_feature_div` |
| `suppressDetailPageImage` | `(blocked) → void` | Toggles `.sw-blocked` on `#imgTagWrapperId`, falling back to `#landingImage` |
| `injectButtonOnAuthorStorePage` | `(blocked, onToggle) → void` | Inserts a large block button after the Follow container on author store pages |
| `suppressAuthorStoreImages` | `(blocked) → void` | Toggles `.sw-blocked` on the author photo section of author store pages |
| `injectAuthorStoreOverlay` | `(blocked, onToggle) → void` | Adds or removes the blocked overlay and Unblock banner on `div.stores-page` |
| `refreshUI` | `(blocked) → void` | Re-syncs all button states and re-runs `suppressCards` (called on storage change) |

**CSS classes injected into the page:**
- `.sw-block-btn` — the inline block/unblock button; `data-blocked="true"` when active
- `.sw-block-btn-authpg-lg` — larger button variant for author store pages
- `.sw-blocked` — applied to suppressed elements; `opacity: 0.3`, grayscale via `::before` `backdrop-filter`, red diagonal line via `::after`
- `.sw-author-overlay` (with `-banner` and `-btn`) — red overlay and Unblock banner on blocked author store pages
- `.sw-toast` — save error message at the bottom of the page

## Key Files for Common Tasks

| Task | File |
|------|------|
| Change how authors are detected | `src/contentUtils.ts` — `extractAuthorId()` handles both `/e/B[ID]` and `field-author=` URLs |
| Change search result buttons | `src/contentUtils.ts` — `injectButtons()` |
| Change detail page buttons | `src/contentUtils.ts` — `injectButtonsOnDetailPage()` |
| Change detail page image suppression | `src/contentUtils.ts` — `suppressDetailPageImage()` |
| Change About the Author image suppression | `src/contentUtils.ts` — `suppressAboutAuthorImages()` |
| Change author store pages | `src/contentUtils.ts` — `injectButtonOnAuthorStorePage()`, `suppressAuthorStoreImages()`, `injectAuthorStoreOverlay()` |
| Change save error messages or toasts | `src/contentUtils.ts` — `getSaveErrorMessage()`, `showToast()`; called from `toggleBlock()` in `src/content.ts` |
| Change carousel suppression | `src/contentUtils.ts` — `suppressCarouselItems()` |
| Change button appearance | `src/contentUtils.ts` — `STYLES` constant |
| Change suppression style | `src/contentUtils.ts` — `.sw-blocked` in `STYLES` |
| Change options page UI | `src/Options.tsx` |
| Change what's stored | `src/types.ts` → `BlockedAuthor` |
| Change build output | `vite.config.ts` |
| Change manifest permissions | `manifest-chrome.json` + `manifest-firefox.json` |

## Release Process Rules

**Do NOT create a release unless the user explicitly asks for one.**

During a release (`/cog:prepare-release` or any version-bump workflow), **only perform the steps prescribed by the `cog:browser-extension-release` skill and `.claude/RELEASE.md`**. Do NOT make any additional code changes, bug fixes, or test updates without explicit user permission first — even if failing tests are discovered mid-process. Stop, report the issue, and wait for direction.
