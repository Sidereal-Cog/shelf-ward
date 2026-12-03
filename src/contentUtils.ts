/**
 * DOM helpers for the Shelf Ward content script.
 *
 * Everything in this file works purely on the page DOM and never touches
 * `browser.*` APIs. That keeps it testable in Vitest without extension mocks:
 * tests import from here, not from `content.ts` (which has side effects).
 *
 * Most functions depend on Amazon's page markup (IDs, data attributes and
 * class names). When Amazon changes its HTML, the selectors documented on each
 * function are the first place to look.
 */
import type { BlockedAuthor } from './types';

// ── Styles ────────────────────────────────────────────────────────────────────

/**
 * CSS injected into Amazon pages. All classes are prefixed `sw-` (Shelf Ward)
 * so they never collide with Amazon's own styles.
 */
export const STYLES = `
  /* Inline Block / Blocked / Unblock button shown next to author names. */
  .sw-block-btn {
    display: inline-block;
    margin-left: 8px;
    padding: 4px 8px;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
    font-size: 12px;
    font-weight: 500;
    line-height: 1.4;
    color: #166aca;
    background: #ffffff;
    border: 1px solid #166aca;
    border-radius: 6px;
    cursor: pointer;
    vertical-align: middle;
    white-space: nowrap;
    transition: all 150ms ease;
    position: relative;
    top: -1px;
  }
  .sw-block-btn:hover {
    background: #ecf3fb;
  }
  /* Blocked state is red; hovering previews the "Unblock" action in blue. */
  .sw-block-btn[data-blocked="true"] {
    background: #b91c1c;
    border-color: #b91c1c;
    color: #ffffff;
  }
  .sw-block-btn[data-blocked="true"]:hover {
    background: #ecf3fb;
    border-color: #166aca;
    color: #166aca;
  }
  .sw-block-btn:focus-visible,
  .sw-author-overlay-btn:focus-visible {
    outline: 2px solid #166aca;
    outline-offset: 2px;
  }
  /* Larger button variant placed under the Follow button on author store pages. */
  .sw-block-btn-authpg-lg {
    font-size: 14px;
    padding: 8px 16px;
    top: 0;
    margin-left: 0;
    margin-bottom: 16px;
    order: 1;
  }
  /* Red tint over an entire author store page when that author is blocked.
     Click-through is allowed everywhere except the banner itself. */
  .sw-author-overlay {
    position: absolute;
    inset: 0;
    background: rgba(239, 68, 68, 0.3);
    pointer-events: none;
    z-index: 250;
  }
  /* Sticky banner at the top of the overlay with the Unblock button. */
  .sw-author-overlay-banner {
    position: sticky;
    top: 0;
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 8px 16px;
    background: #fef0f0;
    border: 1px solid #b91c1c;
    color: #b91c1c;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
    font-size: 14px;
    font-weight: 500;
    pointer-events: auto;
  }
  .sw-author-overlay-btn {
    padding: 4px 16px;
    font-size: 12px;
    font-weight: 500;
    color: #166aca;
    background: #ffffff;
    border: 1px solid #166aca;
    border-radius: 6px;
    cursor: pointer;
    transition: background 150ms ease;
  }
  .sw-author-overlay-btn:hover {
    background: #ecf3fb;
  }
  /* Suppression style for anything by a blocked author: faded out,
     desaturated by ::before, and struck through by ::after. */
  .sw-blocked {
    opacity: 0.3 !important;
    transition: opacity 200ms ease;
    position: relative;
  }
  /* Grayscale layer: backdrop-filter desaturates whatever is underneath. */
  .sw-blocked::before {
    content: '';
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    backdrop-filter: grayscale(100%);
    transition: backdrop-filter 200ms ease;
    pointer-events: none;
    z-index: 5;
  }
  /* Red diagonal line: a hard-stopped gradient band across the middle. */
  .sw-blocked::after {
    content: '';
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    background: linear-gradient(
      to bottom right,
      transparent 47%,
      #ef4444 47%,
      #ef4444 53%,
      transparent 53%
    );
    pointer-events: none;
    z-index: 10;
  }
  /* Hovering partially restores the item so users can still see what it is. */
  .sw-blocked:hover {
    opacity: 0.5 !important;
  }
  .sw-blocked:hover::before {
    backdrop-filter: grayscale(60%);
  }
  /* Save-error toast. Max z-index keeps it above Amazon's own popovers. */
  .sw-toast {
    position: fixed;
    bottom: 24px;
    left: 50%;
    transform: translateX(-50%);
    box-sizing: border-box;
    width: max-content;
    max-width: min(420px, calc(100vw - 32px));
    padding: 12px 16px;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
    font-size: 14px;
    font-weight: 500;
    line-height: 1.4;
    color: #c0c8d8;
    background: #1a1f3a;
    border-left: 4px solid #f87171;
    border-radius: 6px;
    box-shadow: 0 10px 25px rgba(26, 31, 58, 0.20);
    overflow-wrap: anywhere;
    z-index: 2147483647;
  }
`;

/**
 * Adds the Shelf Ward stylesheet to the page. Safe to call repeatedly: the
 * `#sw-styles` id check means the `<style>` tag is only inserted once.
 */
export function injectStyles(): void {
  if (document.getElementById('sw-styles')) return;
  const style = document.createElement('style');
  style.id = 'sw-styles';
  style.textContent = STYLES;
  document.head.appendChild(style);
}

// ── Author ID extraction ──────────────────────────────────────────────────────

/**
 * Pulls a stable author identifier out of an Amazon link.
 *
 * Amazon links to authors in two ways:
 * - Author profile pages: `/Jane-Doe/e/B00ABC1234` → `"B00ABC1234"`
 * - Search-by-author links (used for co-authors without a profile):
 *   `/s?field-author=Jane+Doe` → `"author:Jane Doe"`
 *
 * @param href - A full or relative link URL.
 * @returns The author ID, or `null` if the link isn't an author link.
 */
export function extractAuthorId(href: string): string | null {
  // Profile IDs always start with "B" followed by uppercase letters/digits.
  const profileMatch = /\/e\/(B[A-Z0-9]+)/i.exec(href);
  if (profileMatch) return profileMatch[1];

  // Query strings encode spaces as "+", which decodeURIComponent doesn't handle.
  const fieldAuthorMatch = /[?&]field-author=([^&#]+)/.exec(href);
  if (fieldAuthorMatch) return `author:${decodeURIComponent(fieldAuthorMatch[1].replace(/\+/g, ' '))}`;

  return null;
}

// ── Blocked ID helpers ────────────────────────────────────────────────────────

/**
 * Converts the blocked list into a Set of IDs so each link on the page can be
 * checked with a constant-time lookup instead of scanning the whole list.
 */
export function getBlockedIds(blockedAuthors: BlockedAuthor[]): Set<string> {
  return new Set(blockedAuthors.map((a) => a.id));
}

// ── Save errors ───────────────────────────────────────────────────────────────

/** Per-item limit for `storage.sync` (Chrome's `QUOTA_BYTES_PER_ITEM`). */
const SYNC_ITEM_QUOTA_BYTES = 8192;
const TOAST_DURATION_MS = 6000;

/**
 * Checks whether saving this list would exceed the `storage.sync` per-item
 * limit. The browser measures an item as its key plus its JSON-encoded value,
 * in UTF-8 bytes, so this does the same.
 *
 * Measured by size because Chrome and Firefox word their quota errors differently.
 */
export function exceedsSyncItemQuota(authors: BlockedAuthor[]): boolean {
  const item = `blockedAuthors${JSON.stringify(authors)}`;
  return new TextEncoder().encode(item).length > SYNC_ITEM_QUOTA_BYTES;
}

/**
 * Builds the user-facing message for a failed block/unblock.
 *
 * @param author - The author the user clicked on.
 * @param attempted - The list we tried to save, or `null` if the failure
 *   happened before it was built. Used to tell "list is full" apart from a
 *   transient error.
 */
export function getSaveErrorMessage(author: BlockedAuthor, attempted: BlockedAuthor[] | null): string {
  const name = author.name || 'this author';
  if (attempted && exceedsSyncItemQuota(attempted)) {
    return `Couldn't block ${name}: your block list is full. Click the Shelf Ward icon to unblock some authors.`;
  }
  return `Couldn't save your change for ${name}. Please try again in a minute.`;
}

// Tracks the pending auto-dismiss so a new toast can cancel the old timer.
let toastTimer: ReturnType<typeof setTimeout> | null = null;

/**
 * Shows a toast at the bottom of the page for a few seconds. Only one toast is
 * shown at a time: a new message replaces the previous one and restarts the
 * timer. `role="alert"` makes screen readers announce it.
 */
export function showToast(message: string): void {
  document.getElementById('sw-toast')?.remove();
  if (toastTimer) clearTimeout(toastTimer);

  const toast = document.createElement('div');
  toast.id = 'sw-toast';
  toast.className = 'sw-toast';
  toast.setAttribute('role', 'alert');
  toast.textContent = message;
  document.body.appendChild(toast);

  toastTimer = setTimeout(() => toast.remove(), TOAST_DURATION_MS);
}

// ── Block button ──────────────────────────────────────────────────────────────

/**
 * Creates a Block button for one author.
 *
 * Labels: "Block" when not blocked, "Blocked" when blocked, and "Unblock"
 * while hovering a blocked button. `data-author-id` and `data-blocked` let
 * `refreshUI` find and update every button for an author later.
 *
 * @param onToggle - Called with the author when the button is clicked. The
 *   caller handles storage; the button's state updates via `refreshUI`.
 */
export function createBlockButton(
  author: BlockedAuthor,
  isBlocked: boolean,
  onToggle: (author: BlockedAuthor) => void,
): HTMLButtonElement {
  const btn = document.createElement('button');
  btn.className = 'sw-block-btn';
  btn.dataset.authorId = author.id;
  btn.dataset.blocked = String(isBlocked);
  btn.textContent = isBlocked ? 'Blocked' : 'Block';

  btn.addEventListener('mouseenter', () => {
    if (btn.dataset.blocked === 'true') btn.textContent = 'Unblock';
  });
  btn.addEventListener('mouseleave', () => {
    if (btn.dataset.blocked === 'true') btn.textContent = 'Blocked';
  });
  btn.addEventListener('click', (e) => {
    // The button often sits inside an Amazon link or clickable card; stop the
    // click from navigating away or triggering Amazon's own handlers.
    e.preventDefault();
    e.stopPropagation();
    onToggle(author);
  });

  return btn;
}

// ── DOM manipulation ──────────────────────────────────────────────────────────

/**
 * Adds a Block button after every author link in search results.
 *
 * Targets cards matching `[data-component-type="s-search-result"]`. Each link
 * is marked with `data-sw-processed` so repeated calls (from the
 * MutationObserver) never add a second button to the same link.
 */
export function injectButtons(
  blockedAuthors: BlockedAuthor[],
  onToggle: (author: BlockedAuthor) => void,
): void {
  const blockedIds = getBlockedIds(blockedAuthors);
  const cards = document.querySelectorAll('[data-component-type="s-search-result"]');

  cards.forEach((card) => {
    const authorLinks = card.querySelectorAll<HTMLAnchorElement>('a[href*="/e/B"], a[href*="field-author="]');

    authorLinks.forEach((link) => {
      if (link.dataset.swProcessed) return;
      link.dataset.swProcessed = 'true';

      const authorId = extractAuthorId(link.href);
      if (!authorId) return;

      const author: BlockedAuthor = {
        id: authorId,
        name: link.innerText.trim(),
      };

      const btn = createBlockButton(author, blockedIds.has(authorId), onToggle);
      link.insertAdjacentElement('afterend', btn);
    });
  });
}

/**
 * Adds Block buttons to author links on a book detail page (`/dp/` or
 * `/gp/product/`).
 *
 * Looks in three places: the byline under the title (`#bylineInfo`), older
 * byline layouts (`.author`), and the "About the Author" card
 * (`#moreAboutTheAuthorCard_feature_div`). Uses the same `data-sw-processed`
 * marker as `injectButtons` to avoid duplicates.
 */
export function injectButtonsOnDetailPage(
  blockedAuthors: BlockedAuthor[],
  onToggle: (author: BlockedAuthor) => void,
): void {
  const blockedIds = getBlockedIds(blockedAuthors);
  const authorLinks = document.querySelectorAll<HTMLAnchorElement>(
    '#bylineInfo a[href*="/e/B"], #bylineInfo a[href*="field-author="], ' +
      '.author a[href*="/e/B"], .author a[href*="field-author="], ' +
      '#moreAboutTheAuthorCard_feature_div a[href*="/e/B"], ' +
      '#moreAboutTheAuthorCard_feature_div a[href*="field-author="]',
  );

  authorLinks.forEach((link) => {
    if (link.dataset.swProcessed) return;
    link.dataset.swProcessed = 'true';

    const authorId = extractAuthorId(link.href);
    if (!authorId) return;

    const author: BlockedAuthor = { id: authorId, name: link.innerText.trim() };
    const btn = createBlockButton(author, blockedIds.has(authorId), onToggle);
    link.insertAdjacentElement('afterend', btn);
  });
}

/**
 * Grays out search results where any listed author is blocked, and restores
 * them when unblocked. Toggling (rather than only adding) the class keeps this
 * correct when it runs again after the list changes.
 */
export function suppressCards(blockedAuthors: BlockedAuthor[]): void {
  const blockedIds = getBlockedIds(blockedAuthors);
  const cards = document.querySelectorAll('[data-component-type="s-search-result"]');

  cards.forEach((card) => {
    const authorLinks = card.querySelectorAll<HTMLAnchorElement>('a[href*="/e/B"], a[href*="field-author="]');
    // A card is blocked if ANY of its authors (including co-authors) is blocked.
    const isBlocked = Array.from(authorLinks).some((link) => {
      const id = extractAuthorId(link.href);
      return id !== null && blockedIds.has(id);
    });
    // Two levels above the image container is the wrapper holding the cover
    // and title. Suppressing that (not the whole card) keeps the Block button
    // readable and clickable so the user can unblock.
    const target = card.querySelector<HTMLElement>('[data-cy="image-container"]')?.parentElement?.parentElement;
    target?.classList.toggle('sw-blocked', isBlocked);
  });
}

/**
 * Grays out books by blocked authors in recommendation carousels on detail
 * pages (e.g. "Customers who viewed this item also viewed").
 *
 * Each carousel tile is an `<li>`, so we find every author link, climb to its
 * `<li>`, and check all authors in that tile. Links in the main product area
 * (byline and About the Author) are skipped because they belong to the book
 * being viewed, not to a carousel.
 */
export function suppressCarouselItems(blockedAuthors: BlockedAuthor[]): void {
  const blockedIds = getBlockedIds(blockedAuthors);
  // A tile with several author links would otherwise be evaluated once per link.
  const processed = new Set<HTMLElement>();

  document.querySelectorAll<HTMLAnchorElement>('a[href*="/e/B"], a[href*="field-author="]').forEach((link) => {
    if (link.closest('#bylineInfo, .author, #moreAboutTheAuthorCard_feature_div')) return;

    const item = link.closest<HTMLElement>('li');
    if (!item || processed.has(item)) return;
    processed.add(item);

    const allLinks = item.querySelectorAll<HTMLAnchorElement>('a[href*="/e/B"], a[href*="field-author="]');
    const isBlocked = Array.from(allLinks).some((l) => {
      const id = extractAuthorId(l.href);
      return id !== null && blockedIds.has(id);
    });
    item.classList.toggle('sw-blocked', isBlocked);
  });
}

/**
 * Grays out author photos in the "About the Author" card
 * (`#moreAboutTheAuthorCard_feature_div`) for blocked authors.
 *
 * The card can list several authors, and the photo isn't a fixed distance from
 * the author's link. So for each link we walk up the tree until we reach an
 * ancestor that contains an `<img>`; that's the nearest photo for that author.
 */
export function suppressAboutAuthorImages(blockedAuthors: BlockedAuthor[]): void {
  const blockedIds = getBlockedIds(blockedAuthors);
  const section = document.getElementById('moreAboutTheAuthorCard_feature_div');
  if (!section) return;

  section.querySelectorAll<HTMLAnchorElement>('a[href*="/e/B"], a[href*="field-author="]').forEach((link) => {
    const authorId = extractAuthorId(link.href);
    if (!authorId) return;
    const isBlocked = blockedIds.has(authorId);

    let ancestor: Element | null = link.parentElement;
    while (ancestor && ancestor !== section) {
      const img = ancestor.querySelector('img');
      if (img) {
        // Prefer the image's grandparent (its framed container) so the overlay
        // covers the whole photo, falling back to closer elements if missing.
        const target = img.parentElement?.parentElement ?? img.parentElement ?? ancestor;
        target.classList.toggle('sw-blocked', isBlocked);
        return;
      }
      ancestor = ancestor.parentElement;
    }
  });
}

/**
 * Grays out the main cover image on a detail page when any byline author is
 * blocked. Uses the image wrapper (`#imgTagWrapperId`) when present, and
 * falls back to the image itself (`#landingImage`) on layouts without one.
 */
export function suppressDetailPageImage(blockedAuthors: BlockedAuthor[]): void {
  const blockedIds = getBlockedIds(blockedAuthors);
  const authorLinks = document.querySelectorAll<HTMLAnchorElement>(
    '#bylineInfo a[href*="/e/B"], #bylineInfo a[href*="field-author="], .author a[href*="/e/B"], .author a[href*="field-author="]',
  );
  const isBlocked = Array.from(authorLinks).some((link) => {
    const id = extractAuthorId(link.href);
    return id !== null && blockedIds.has(id);
  });
  const image = document.getElementById('imgTagWrapperId') ?? document.getElementById('landingImage');
  if (image) image.classList.toggle('sw-blocked', isBlocked);
}

/**
 * Adds a large Block button under the Follow button on an author store page
 * (`/stores/<name>/author/<ID>`).
 *
 * The author ID comes from the URL. The name comes from the page's `<h1>`,
 * falling back to the first segment of the document title
 * (e.g. "Jane Doe | Amazon.com" → "Jane Doe").
 */
export function injectButtonOnAuthorStorePage(
  blockedAuthors: BlockedAuthor[],
  onToggle: (author: BlockedAuthor) => void,
): void {
  // e.g. /stores/Jane-Doe/author/B00ABC1234 → "B00ABC1234"
  const match = /\/stores\/[^/]+\/author\/([A-Z0-9]+)/i.exec(location.pathname);
  if (!match) return;

  const authorId = match[1];
  // Only one button per page, even though the observer calls this repeatedly.
  if (document.querySelector(`.sw-block-btn[data-author-id="${authorId}"]`)) return;

  const nameEl = document.querySelector<HTMLElement>('h1');
  const authorName = nameEl?.innerText.trim() ?? document.title.split(/[|\-–]/)[0].trim();

  const author: BlockedAuthor = { id: authorId, name: authorName };
  const blockedIds = getBlockedIds(blockedAuthors);
  const btn = createBlockButton(author, blockedIds.has(authorId), onToggle);
  btn.classList.add('sw-block-btn-authpg-lg');

  // Amazon's store pages use CSS modules with hashed suffixes
  // (e.g. "_author-header-card_style_follow__a1b2c"), so match on the prefix.
  const followContainer = document.querySelector<HTMLElement>('[class*="_author-header-card_style_follow"]');
  if (followContainer) {
    followContainer.insertAdjacentElement('afterend', btn);
  }
}

/**
 * Grays out the author photo section on an author store page when that
 * author is blocked. Uses prefix matching on Amazon's hashed class names
 * (see `injectButtonOnAuthorStorePage`).
 */
export function suppressAuthorStoreImages(blockedAuthors: BlockedAuthor[]): void {
  const match = /\/stores\/[^/]+\/author\/([A-Z0-9]+)/i.exec(location.pathname);
  if (!match) return;

  const isBlocked = getBlockedIds(blockedAuthors).has(match[1]);

  const asImg = document.querySelector<HTMLElement>('img[class*="_author-header-card_style_authorImage"]')
  const target = asImg?.closest<HTMLElement>('[class*="_author-header-card_style_authorImageSection"]')
  if(target) {
    target.classList.toggle('sw-blocked', isBlocked);
  }
};

/**
 * Covers a blocked author's store page with a red overlay and a sticky
 * "This author is blocked" banner containing an Unblock button.
 *
 * Adds the overlay once (guarded by the `#sw-author-overlay` id) and removes
 * it as soon as the author is no longer blocked, so it's safe to call on every
 * storage change and DOM mutation.
 */
export function injectAuthorStoreOverlay(
  blockedAuthors: BlockedAuthor[],
  onToggle: (author: BlockedAuthor) => void,
): void {
  const match = /\/stores\/[^/]+\/author\/([A-Z0-9]+)/i.exec(location.pathname);
  if (!match) return;

  const authorId = match[1];
  const nameEl = document.querySelector<HTMLElement>('h1');
  const authorName = nameEl?.innerText.trim() ?? document.title.split(/[|\-–]/)[0].trim();
  const author: BlockedAuthor = { id: authorId, name: authorName };
  const isBlocked = getBlockedIds(blockedAuthors).has(authorId);

  if (!isBlocked) {
    document.getElementById('sw-author-overlay')?.remove();
    return;
  }

  const storesPage = document.querySelector<HTMLElement>('div.stores-page');
  if (!storesPage || document.getElementById('sw-author-overlay')) return;

  // The overlay is absolutely positioned with inset: 0, so its parent needs to
  // be a positioned element or the overlay would cover the whole viewport.
  if (getComputedStyle(storesPage).position === 'static') {
    storesPage.style.position = 'relative';
  }

  const banner = document.createElement('div');
  banner.className = 'sw-author-overlay-banner';

  const label = document.createElement('span');
  label.textContent = 'This author is blocked.';

  const unblockBtn = document.createElement('button');
  unblockBtn.className = 'sw-author-overlay-btn';
  unblockBtn.textContent = 'Unblock';
  unblockBtn.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    onToggle(author);
  });

  banner.appendChild(label);
  banner.appendChild(unblockBtn);

  const overlay = document.createElement('div');
  overlay.id = 'sw-author-overlay';
  overlay.className = 'sw-author-overlay';
  overlay.appendChild(banner);

  storesPage.appendChild(overlay);
}

/**
 * Brings every Block button on the page back in sync with the stored list
 * and re-runs search result suppression. Called when storage changes (e.g.
 * after a click here, or an unblock from the options page or another tab).
 *
 * Detail page and author store suppression is page-specific, so
 * `content.ts` calls those functions itself after this.
 */
export function refreshUI(blockedAuthors: BlockedAuthor[]): void {
  const blockedIds = getBlockedIds(blockedAuthors);

  document.querySelectorAll<HTMLButtonElement>('.sw-block-btn').forEach((btn) => {
    const authorId = btn.dataset.authorId ?? '';
    const isBlocked = blockedIds.has(authorId);
    btn.dataset.blocked = String(isBlocked);
    btn.textContent = isBlocked ? 'Blocked' : 'Block';
  });

  suppressCards(blockedAuthors);
}
