import browser from 'webextension-polyfill';
import type { BlockedAuthor, StorageData } from './types';
import { injectButtons, injectStyles, refreshUI, suppressCards } from './contentUtils';

async function toggleBlock(author: BlockedAuthor): Promise<void> {
  const data = ((await browser.storage.sync.get({ blockedAuthors: [] })) as unknown) as StorageData;
  const current = data.blockedAuthors;
  const isBlocked = current.some((a) => a.id === author.id);

  const updated: BlockedAuthor[] = isBlocked
    ? current.filter((a) => a.id !== author.id)
    : [...current, author];

  await browser.storage.sync.set({ blockedAuthors: updated });
}

async function init(): Promise<void> {
  injectStyles();

  const data = ((await browser.storage.sync.get({ blockedAuthors: [] })) as unknown) as StorageData;
  injectButtons(data.blockedAuthors, (author) => void toggleBlock(author));
  suppressCards(data.blockedAuthors);
}

browser.storage.onChanged.addListener((changes, area) => {
  if (area !== 'sync' || !changes['blockedAuthors']) return;
  const newList = (changes['blockedAuthors'].newValue as BlockedAuthor[]) ?? [];
  refreshUI(newList);
});

let debounceTimer: ReturnType<typeof setTimeout> | null = null;

const observer = new MutationObserver(() => {
  if (debounceTimer) clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => {
    void browser.storage.sync.get({ blockedAuthors: [] }).then((data) => {
      const { blockedAuthors } = (data as unknown) as StorageData;
      injectButtons(blockedAuthors, (author) => void toggleBlock(author));
      suppressCards(blockedAuthors);
    });
  }, 300);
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
