import type { BlockedAuthor } from './types';

// ── Styles ────────────────────────────────────────────────────────────────────

export const STYLES = `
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
  .sw-block-btn-authpg-lg {
    font-size: 14px;
    padding: 8px 16px;
    top: 0;
    margin-left: 0;
    margin-bottom: 16px;
    order: 1;
  }
  .sw-author-overlay {
    position: absolute;
    inset: 0;
    background: rgba(239, 68, 68, 0.3);
    pointer-events: none;
    z-index: 250;
  }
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
  .sw-blocked {
    opacity: 0.3 !important;
    transition: opacity 200ms ease;
    position: relative;
  }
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
  .sw-blocked:hover {
    opacity: 0.5 !important;
  }
  .sw-blocked:hover::before {
    backdrop-filter: grayscale(60%);
  }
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

export function injectStyles(): void {
  if (document.getElementById('sw-styles')) return;
  const style = document.createElement('style');
  style.id = 'sw-styles';
  style.textContent = STYLES;
  document.head.appendChild(style);
}

// ── Author ID extraction ──────────────────────────────────────────────────────

export function extractAuthorId(href: string): string | null {
  const profileMatch = /\/e\/(B[A-Z0-9]+)/i.exec(href);
  if (profileMatch) return profileMatch[1];

  const fieldAuthorMatch = /[?&]field-author=([^&#]+)/.exec(href);
  if (fieldAuthorMatch) return `author:${decodeURIComponent(fieldAuthorMatch[1].replace(/\+/g, ' '))}`;

  return null;
}

// ── Blocked ID helpers ────────────────────────────────────────────────────────

export function getBlockedIds(blockedAuthors: BlockedAuthor[]): Set<string> {
  return new Set(blockedAuthors.map((a) => a.id));
}

// ── Save errors ───────────────────────────────────────────────────────────────

const SYNC_ITEM_QUOTA_BYTES = 8192;
const TOAST_DURATION_MS = 6000;

// Measured by size because Chrome and Firefox word their quota errors differently.
export function exceedsSyncItemQuota(authors: BlockedAuthor[]): boolean {
  const item = `blockedAuthors${JSON.stringify(authors)}`;
  return new TextEncoder().encode(item).length > SYNC_ITEM_QUOTA_BYTES;
}

export function getSaveErrorMessage(author: BlockedAuthor, attempted: BlockedAuthor[] | null): string {
  const name = author.name || 'this author';
  if (attempted && exceedsSyncItemQuota(attempted)) {
    return `Couldn't block ${name}: your block list is full. Click the Shelf Ward icon to unblock some authors.`;
  }
  return `Couldn't save your change for ${name}. Please try again in a minute.`;
}

let toastTimer: ReturnType<typeof setTimeout> | null = null;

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
    e.preventDefault();
    e.stopPropagation();
    onToggle(author);
  });

  return btn;
}

// ── DOM manipulation ──────────────────────────────────────────────────────────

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

export function suppressCards(blockedAuthors: BlockedAuthor[]): void {
  const blockedIds = getBlockedIds(blockedAuthors);
  const cards = document.querySelectorAll('[data-component-type="s-search-result"]');

  cards.forEach((card) => {
    const authorLinks = card.querySelectorAll<HTMLAnchorElement>('a[href*="/e/B"], a[href*="field-author="]');
    const isBlocked = Array.from(authorLinks).some((link) => {
      const id = extractAuthorId(link.href);
      return id !== null && blockedIds.has(id);
    });
    const target = card.querySelector<HTMLElement>('[data-cy="image-container"]')?.parentElement?.parentElement;
    target?.classList.toggle('sw-blocked', isBlocked);
  });
}

export function suppressCarouselItems(blockedAuthors: BlockedAuthor[]): void {
  const blockedIds = getBlockedIds(blockedAuthors);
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
        const target = img.parentElement?.parentElement ?? img.parentElement ?? ancestor;
        target.classList.toggle('sw-blocked', isBlocked);
        return;
      }
      ancestor = ancestor.parentElement;
    }
  });
}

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

export function injectButtonOnAuthorStorePage(
  blockedAuthors: BlockedAuthor[],
  onToggle: (author: BlockedAuthor) => void,
): void {
  const match = /\/stores\/[^/]+\/author\/([A-Z0-9]+)/i.exec(location.pathname);
  if (!match) return;

  const authorId = match[1];
  if (document.querySelector(`.sw-block-btn[data-author-id="${authorId}"]`)) return;

  const nameEl = document.querySelector<HTMLElement>('h1');
  const authorName = nameEl?.innerText.trim() ?? document.title.split(/[|\-–]/)[0].trim();

  const author: BlockedAuthor = { id: authorId, name: authorName };
  const blockedIds = getBlockedIds(blockedAuthors);
  const btn = createBlockButton(author, blockedIds.has(authorId), onToggle);
  btn.classList.add('sw-block-btn-authpg-lg');

  const followContainer = document.querySelector<HTMLElement>('[class*="_author-header-card_style_follow"]');
  if (followContainer) {
    followContainer.insertAdjacentElement('afterend', btn);
  }
}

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
