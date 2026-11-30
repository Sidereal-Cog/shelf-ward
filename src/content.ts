import browser from 'webextension-polyfill';
import type { BlockedAuthor, StorageData } from './types';
import { getSaveErrorMessage, injectButtons, injectButtonsOnDetailPage, injectButtonOnAuthorStorePage, injectAuthorStoreOverlay, injectStyles, refreshUI, showToast, suppressAboutAuthorImages, suppressAuthorStoreImages, suppressCards, suppressCarouselItems, suppressDetailPageImage } from './contentUtils';

function isDetailPage(): boolean {
  return /\/(dp|gp\/product)\/[A-Z0-9]+/i.test(location.pathname);
}

function isAuthorStorePage(): boolean {
  return /\/stores\/[^/]+\/author\/[A-Z0-9]+/i.test(location.pathname);
}

function isContextValid(): boolean {
  try {
    return Boolean(browser.runtime?.id);
  } catch {
    return false;
  }
}

async function toggleBlock(author: BlockedAuthor): Promise<void> {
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

browser.storage.onChanged.addListener((changes, area) => {
  if (area !== 'sync' || !changes['blockedAuthors']) return;
  const newList = (changes['blockedAuthors'].newValue as BlockedAuthor[]) ?? [];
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

let debounceTimer: ReturnType<typeof setTimeout> | null = null;

const observer = new MutationObserver(() => {
  if (debounceTimer) clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => {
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

function attachObserver(): void {
  const target =
    document.getElementById('search') ??
    document.querySelector('[data-component-type="s-search-results"]') ??
    document.body;
  observer.observe(target, { childList: true, subtree: true });
}

void init();

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', attachObserver);
} else {
  attachObserver();
}
