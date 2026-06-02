import type { BlockedAuthor } from './types';

// ── Styles ────────────────────────────────────────────────────────────────────

export const STYLES = `
  .sw-block-btn {
    display: inline-block;
    margin-left: 6px;
    padding: 2px 8px;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
    font-size: 11px;
    font-weight: 500;
    line-height: 1.4;
    color: #6a7489;
    background: transparent;
    border: 1px solid #c0c8d8;
    border-radius: 9999px;
    cursor: pointer;
    vertical-align: middle;
    white-space: nowrap;
    transition: all 150ms ease;
    position: relative;
    top: -1px;
  }
  .sw-block-btn:hover {
    border-color: #4a9eff;
    color: #4a9eff;
  }
  .sw-block-btn[data-blocked="true"] {
    background: #ef4444;
    border-color: #ef4444;
    color: #ffffff;
  }
  .sw-block-btn[data-blocked="true"]:hover {
    background: #1a1f3a;
    border-color: #1a1f3a;
    color: #ffffff;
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
      #ff0000 47%,
      #ff0000 53%,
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
    card.classList.toggle('sw-blocked', isBlocked);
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
