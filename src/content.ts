/**
 * Content script entry point, injected into Amazon pages.
 *
 * Connects browser storage to the DOM helpers in `contentUtils.ts`. The page
 * is updated in response to three triggers:
 * 1. `init()` when the script first loads.
 * 2. `storage.onChanged` when the blocked list changes (from this tab, another
 *    tab, or the options page).
 * 3. A MutationObserver, because Amazon loads search results, carousels and
 *    store content dynamically after the initial page load.
 *
 * This module has side effects at the top level (it starts `init()` and the
 * observer when imported), so tests import from `contentUtils.ts` instead.
 */
import browser from 'webextension-polyfill';
import type { BlockedAuthor, StorageData } from './types';
import { getSaveErrorMessage, injectButtons, injectButtonsOnDetailPage, injectButtonOnAuthorStorePage, injectAuthorStoreOverlay, injectStyles, refreshUI, showToast, suppressAboutAuthorImages, suppressAuthorStoreImages, suppressCards, suppressCarouselItems, suppressDetailPageImage } from './contentUtils';

// ── Page detection ────────────────────────────────────────────────────────────

/** True on a book detail page, e.g. `/dp/B0ABC12345` or `/gp/product/B0ABC12345`. */
function isDetailPage(): boolean {
  return /\/(dp|gp\/product)\/[A-Z0-9]+/i.test(location.pathname);
}

/** True on an author store page, e.g. `/stores/Jane-Doe/author/B00ABC1234`. */
function isAuthorStorePage(): boolean {
  return /\/stores\/[^/]+\/author\/[A-Z0-9]+/i.test(location.pathname);
}

/**
 * Checks whether this content script is still connected to the extension.
 * After the extension is reloaded or updated, old content scripts keep running
 * on open pages, but `browser.runtime.id` becomes undefined (or throws).
 */
function isContextValid(): boolean {
  try {
    return Boolean(browser.runtime?.id);
  } catch {
    return false;
  }
}

// ── Storage writes ────────────────────────────────────────────────────────────

/**
 * Blocks the author if they aren't blocked, or unblocks them if they are, and
 * saves the result to `storage.sync`. The page then updates through the
 * `storage.onChanged` listener below, not here.
 *
 * On failure, shows a toast explaining what went wrong (unless the extension
 * was reloaded, in which case there's nothing useful to tell the user).
 */
async function toggleBlock(author: BlockedAuthor): Promise<void> {
  // Declared outside the try so the catch block can check whether the
  // attempted list was too large for storage.
  let updated: BlockedAuthor[] | null = null;
  try {
    const data = ((await browser.storage.sync.get({ blockedAuthors: [] })) as unknown) as StorageData;
    const current = data.blockedAuthors;
    const isBlocked = current.some((a) => a.id === author.id);

    updated = isBlocked
      ? current.filter((a) => a.id !== author.id)
      : [...current, author];

    await browser.storage.sync.set({ blockedAuthors: updated });
  } catch (error) {
    // Extension was reloaded; ignore stale button clicks.
    if (!isContextValid()) return;
    console.error('Shelf Ward: failed to save blocked authors', error);
    showToast(getSaveErrorMessage(author, updated));
  }
}

// ── Initial render ────────────────────────────────────────────────────────────

/**
 * Injects styles, loads the blocked list, and runs the buttons and suppression
 * that fit the current page type: detail page, author store page, or (by
 * default) search results.
 */
async function init(): Promise<void> {
  injectStyles();

  const data = ((await browser.storage.sync.get({ blockedAuthors: [] })) as unknown) as StorageData;
  if (isDetailPage()) {
    injectButtonsOnDetailPage(data.blockedAuthors, (author) => void toggleBlock(author));
    suppressDetailPageImage(data.blockedAuthors);
    suppressAboutAuthorImages(data.blockedAuthors);
    suppressCarouselItems(data.blockedAuthors);
  } else if (isAuthorStorePage()) {
    injectButtonOnAuthorStorePage(data.blockedAuthors, (author) => void toggleBlock(author));
    suppressAuthorStoreImages(data.blockedAuthors);
    injectAuthorStoreOverlay(data.blockedAuthors, (author) => void toggleBlock(author));
  } else {
    injectButtons(data.blockedAuthors, (author) => void toggleBlock(author));
    suppressCards(data.blockedAuthors);
  }
}

// ── Live updates ──────────────────────────────────────────────────────────────

// Re-sync the page whenever the blocked list changes. The new list arrives in
// the change event, so there's no need to read storage again.
browser.storage.onChanged.addListener((changes, area) => {
  if (area !== 'sync' || !changes['blockedAuthors']) return;
  const newList = (changes['blockedAuthors'].newValue as BlockedAuthor[]) ?? [];
  // refreshUI updates every button and search result; the rest is page-specific.
  refreshUI(newList);
  if (isDetailPage()) {
    suppressDetailPageImage(newList);
    suppressAboutAuthorImages(newList);
    suppressCarouselItems(newList);
  } else if (isAuthorStorePage()) {
    suppressAuthorStoreImages(newList);
    injectAuthorStoreOverlay(newList, (author) => void toggleBlock(author));
  }
});

// ── DOM observer ──────────────────────────────────────────────────────────────

let debounceTimer: ReturnType<typeof setTimeout> | null = null;

// Amazon adds content in bursts of many small mutations (infinite scroll,
// lazy-loaded carousels). Debouncing by 50 ms collapses each burst into a
// single pass instead of re-scanning the page for every mutation.
const observer = new MutationObserver(() => {
  if (debounceTimer) clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => {
    // If the extension was reloaded, browser.storage can throw synchronously
    // here (caught by the outer try) or reject (caught by .catch). Either way
    // this script is orphaned, so stop observing. See CLAUDE.md Coding Rule 6.
    try {
      void browser.storage.sync.get({ blockedAuthors: [] }).then((data) => {
        const { blockedAuthors } = (data as unknown) as StorageData;
        if (isDetailPage()) {
          injectButtonsOnDetailPage(blockedAuthors, (author) => void toggleBlock(author));
          suppressDetailPageImage(blockedAuthors);
          suppressAboutAuthorImages(blockedAuthors);
          suppressCarouselItems(blockedAuthors);
        } else if (isAuthorStorePage()) {
          injectButtonOnAuthorStorePage(blockedAuthors, (author) => void toggleBlock(author));
          suppressAuthorStoreImages(blockedAuthors);
          injectAuthorStoreOverlay(blockedAuthors, (author) => void toggleBlock(author));
        } else {
          injectButtons(blockedAuthors, (author) => void toggleBlock(author));
          suppressCards(blockedAuthors);
        }
      }).catch(() => {
        observer.disconnect();
      });
    } catch {
      observer.disconnect();
    }
  }, 50);
});

/**
 * Starts the MutationObserver on the narrowest useful container: the search
 * results area when it exists, otherwise the whole body (detail and store
 * pages).
 */
function attachObserver(): void {
  const target =
    document.getElementById('search') ??
    document.querySelector('[data-component-type="s-search-results"]') ??
    document.body;
  observer.observe(target, { childList: true, subtree: true });
}

void init();

// The observer needs document.body, which may not exist yet if the script
// runs before the page has finished parsing.
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', attachObserver);
} else {
  attachObserver();
}
