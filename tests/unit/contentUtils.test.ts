import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  exceedsSyncItemQuota,
  extractAuthorId,
  getSaveErrorMessage,
  injectButtons,
  injectButtonsOnDetailPage,
  refreshUI,
  showToast,
  suppressCards,
  suppressCarouselItems,
  suppressDetailPageImage,
} from '../../src/contentUtils';
import type { BlockedAuthor } from '../../src/types';

const AUTHOR_A: BlockedAuthor = { id: 'B001AAAA00', name: 'Alice Author' };
const AUTHOR_B: BlockedAuthor = { id: 'B002BBBB00', name: 'Bob Books' };
const CO_AUTHOR: BlockedAuthor = { id: 'author:Nick Law', name: 'Nick Law' };

function makeCard(authorId: string, authorName: string): HTMLElement {
  const card = document.createElement('div');
  card.dataset.componentType = 's-search-result';

  const link = document.createElement('a');
  link.href = `https://www.amazon.com/${authorName.replace(' ', '-')}/e/${authorId}/`;
  link.textContent = authorName;

  // Mirrors the real Amazon search result DOM:
  // card > imageSlot > imageContainer[data-cy="image-container"]
  // suppressCards targets imageContainer?.parentElement?.parentElement === card
  const imageSlot = document.createElement('div');
  const imageContainer = document.createElement('div');
  imageContainer.dataset.cy = 'image-container';
  imageSlot.appendChild(imageContainer);
  card.appendChild(imageSlot);
  card.appendChild(link);

  document.body.appendChild(card);
  return card;
}

beforeEach(() => {
  document.body.innerHTML = '';
});

afterEach(() => {
  document.body.innerHTML = '';
  vi.clearAllMocks();
});

// ── Save errors ───────────────────────────────────────────────────────────────

// Bytes used by the storage key plus a one-author list with an empty name.
const QUOTA_OVERHEAD = `blockedAuthors${JSON.stringify([{ id: 'B001AAAA00', name: '' }])}`.length;

function makeListOfSize(bytes: number): BlockedAuthor[] {
  return [{ id: 'B001AAAA00', name: 'x'.repeat(bytes - QUOTA_OVERHEAD) }];
}

describe('exceedsSyncItemQuota', () => {
  it('returns false for a small list', () => {
    expect(exceedsSyncItemQuota([AUTHOR_A, AUTHOR_B])).toBe(false);
  });

  it('allows exactly 8192 bytes', () => {
    expect(exceedsSyncItemQuota(makeListOfSize(8192))).toBe(false);
  });

  it('rejects 8193 bytes', () => {
    expect(exceedsSyncItemQuota(makeListOfSize(8193))).toBe(true);
  });

  it('counts UTF-8 bytes rather than characters', () => {
    const authors = [{ id: 'B001AAAA00', name: '村'.repeat(3000) }];
    expect(JSON.stringify(authors).length).toBeLessThan(8192);
    expect(exceedsSyncItemQuota(authors)).toBe(true);
  });
});

describe('getSaveErrorMessage', () => {
  it('says the list is full when the attempted list is over quota', () => {
    const message = getSaveErrorMessage(AUTHOR_A, makeListOfSize(8193));
    expect(message).toContain("Couldn't block Alice Author");
    expect(message).toContain('block list is full');
  });

  it('gives a generic message when the attempted list fits', () => {
    const message = getSaveErrorMessage(AUTHOR_A, [AUTHOR_A]);
    expect(message).toContain("Couldn't save your change for Alice Author");
    expect(message).not.toContain('full');
  });

  it('gives a generic message when the list could not be read', () => {
    expect(getSaveErrorMessage(AUTHOR_A, null)).toContain("Couldn't save your change for Alice Author");
  });

  it('falls back to "this author" when the name is empty', () => {
    expect(getSaveErrorMessage({ id: 'B001AAAA00', name: '' }, null)).toContain('this author');
  });
});

describe('showToast', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.runOnlyPendingTimers();
    vi.useRealTimers();
  });

  it('shows the message as an alert', () => {
    showToast('Something failed');
    const toast = document.getElementById('sw-toast');
    expect(toast).toHaveAttribute('role', 'alert');
    expect(toast).toHaveTextContent('Something failed');
  });

  it('does not parse markup in the message', () => {
    showToast('<img src="x"> failed');
    const toast = document.getElementById('sw-toast');
    expect(toast?.querySelector('img')).toBeNull();
    expect(toast?.textContent).toBe('<img src="x"> failed');
  });

  it('is removed after 6 seconds', () => {
    showToast('Something failed');
    vi.advanceTimersByTime(5999);
    expect(document.getElementById('sw-toast')).not.toBeNull();
    vi.advanceTimersByTime(1);
    expect(document.getElementById('sw-toast')).toBeNull();
  });

  it('replaces an existing toast and restarts its timer', () => {
    showToast('First');
    vi.advanceTimersByTime(4000);
    showToast('Second');
    expect(document.querySelectorAll('.sw-toast')).toHaveLength(1);
    vi.advanceTimersByTime(4000);
    expect(document.getElementById('sw-toast')).toHaveTextContent('Second');
    vi.advanceTimersByTime(2000);
    expect(document.getElementById('sw-toast')).toBeNull();
  });
});

// ── extractAuthorId ───────────────────────────────────────────────────────────

describe('extractAuthorId', () => {
  it('extracts the author ID from an Amazon author URL', () => {
    expect(extractAuthorId('https://www.amazon.com/Alice-Author/e/B001AAAA00/')).toBe('B001AAAA00');
  });

  it('is case-insensitive for the /e/ segment', () => {
    expect(extractAuthorId('https://www.amazon.com/author/E/B001AAAA00')).toBe('B001AAAA00');
  });

  it('extracts an author name from a field-author URL', () => {
    expect(extractAuthorId('https://www.amazon.com/s?field-author=Alice')).toBe('author:Alice');
  });

  it('decodes plus-encoded spaces in field-author URLs', () => {
    expect(extractAuthorId('/s?field-author=Nick+Law')).toBe('author:Nick Law');
  });

  it('returns null for an unrelated URL', () => {
    expect(extractAuthorId('https://www.amazon.com/dp/B01234567')).toBeNull();
  });
});

function makeByline(...authors: Array<{ id: string; name: string }>): HTMLElement {
  const byline = document.createElement('div');
  byline.id = 'bylineInfo';
  authors.forEach(({ id, name }) => {
    const span = document.createElement('span');
    span.className = 'author';
    const link = document.createElement('a');
    link.href = `https://www.amazon.com/${name.replace(' ', '-')}/e/${id}/ref=dp_byline_sr_ebooks_1`;
    link.textContent = name;
    span.appendChild(link);
    byline.appendChild(span);
  });
  document.body.appendChild(byline);
  return byline;
}

function makeFieldAuthorByline(...authors: Array<{ fieldAuthor: string; name: string }>): HTMLElement {
  const byline = document.createElement('div');
  byline.id = 'bylineInfo';
  authors.forEach(({ fieldAuthor, name }) => {
    const span = document.createElement('span');
    span.className = 'author';
    const link = document.createElement('a');
    link.href = `/s?field-author=${fieldAuthor.replace(' ', '+')}`;
    link.textContent = name;
    span.appendChild(link);
    byline.appendChild(span);
  });
  document.body.appendChild(byline);
  return byline;
}

// ── suppressCards ─────────────────────────────────────────────────────────────

describe('suppressCards', () => {
  it('adds sw-blocked class to a card whose author is blocked', () => {
    const card = makeCard(AUTHOR_A.id, AUTHOR_A.name);
    suppressCards([AUTHOR_A]);
    expect(card).toHaveClass('sw-blocked');
  });

  it('does not add sw-blocked to a card whose author is not blocked', () => {
    const card = makeCard(AUTHOR_A.id, AUTHOR_A.name);
    suppressCards([AUTHOR_B]);
    expect(card).not.toHaveClass('sw-blocked');
  });

  it('removes sw-blocked when author is no longer in the blocked list', () => {
    const card = makeCard(AUTHOR_A.id, AUTHOR_A.name);
    suppressCards([AUTHOR_A]);
    expect(card).toHaveClass('sw-blocked');

    suppressCards([]);
    expect(card).not.toHaveClass('sw-blocked');
  });

  it('handles multiple cards correctly', () => {
    const cardA = makeCard(AUTHOR_A.id, AUTHOR_A.name);
    const cardB = makeCard(AUTHOR_B.id, AUTHOR_B.name);

    suppressCards([AUTHOR_A]);

    expect(cardA).toHaveClass('sw-blocked');
    expect(cardB).not.toHaveClass('sw-blocked');
  });
});

// ── injectButtons ─────────────────────────────────────────────────────────────

describe('injectButtons', () => {
  it('injects a Block button after each author link', () => {
    makeCard(AUTHOR_A.id, AUTHOR_A.name);
    const onToggle = vi.fn();
    injectButtons([], onToggle);

    const btn = document.querySelector('.sw-block-btn') as HTMLButtonElement;
    expect(btn).not.toBeNull();
    expect(btn.textContent).toBe('Block');
    expect(btn.dataset.blocked).toBe('false');
  });

  it('injects a Blocked button for an already-blocked author', () => {
    makeCard(AUTHOR_A.id, AUTHOR_A.name);
    injectButtons([AUTHOR_A], vi.fn());

    const btn = document.querySelector('.sw-block-btn') as HTMLButtonElement;
    expect(btn.textContent).toBe('Blocked');
    expect(btn.dataset.blocked).toBe('true');
  });

  it('does not inject a second button on re-call', () => {
    makeCard(AUTHOR_A.id, AUTHOR_A.name);
    injectButtons([], vi.fn());
    injectButtons([], vi.fn());

    const buttons = document.querySelectorAll('.sw-block-btn');
    expect(buttons).toHaveLength(1);
  });

  it('calls onToggle when the button is clicked', () => {
    makeCard(AUTHOR_A.id, AUTHOR_A.name);
    const onToggle = vi.fn();
    injectButtons([], onToggle);

    const btn = document.querySelector('.sw-block-btn') as HTMLButtonElement;
    btn.click();

    expect(onToggle).toHaveBeenCalledWith(AUTHOR_A);
  });
});

// ── injectButtonsOnDetailPage ─────────────────────────────────────────────────

describe('injectButtonsOnDetailPage', () => {
  it('injects a Block button for an unblocked author in the byline', () => {
    makeByline(AUTHOR_A);
    injectButtonsOnDetailPage([], vi.fn());

    const btn = document.querySelector('.sw-block-btn') as HTMLButtonElement;
    expect(btn).not.toBeNull();
    expect(btn.textContent).toBe('Block');
    expect(btn.dataset.blocked).toBe('false');
  });

  it('injects a Blocked button for an already-blocked author', () => {
    makeByline(AUTHOR_A);
    injectButtonsOnDetailPage([AUTHOR_A], vi.fn());

    const btn = document.querySelector('.sw-block-btn') as HTMLButtonElement;
    expect(btn.textContent).toBe('Blocked');
    expect(btn.dataset.blocked).toBe('true');
  });

  it('does not inject a second button on re-call', () => {
    makeByline(AUTHOR_A);
    injectButtonsOnDetailPage([], vi.fn());
    injectButtonsOnDetailPage([], vi.fn());

    expect(document.querySelectorAll('.sw-block-btn')).toHaveLength(1);
  });

  it('injects buttons for every author when there are multiple', () => {
    makeByline(AUTHOR_A, AUTHOR_B);
    injectButtonsOnDetailPage([AUTHOR_A], vi.fn());

    const buttons = document.querySelectorAll<HTMLButtonElement>('.sw-block-btn');
    expect(buttons).toHaveLength(2);
    expect(buttons[0].dataset.blocked).toBe('true');
    expect(buttons[1].dataset.blocked).toBe('false');
  });

  it('does nothing when #bylineInfo is absent', () => {
    injectButtonsOnDetailPage([], vi.fn());
    expect(document.querySelector('.sw-block-btn')).toBeNull();
  });

  it('calls onToggle with the correct author when clicked', () => {
    makeByline(AUTHOR_A);
    const onToggle = vi.fn();
    injectButtonsOnDetailPage([], onToggle);

    const btn = document.querySelector('.sw-block-btn') as HTMLButtonElement;
    btn.click();

    expect(onToggle).toHaveBeenCalledWith(AUTHOR_A);
  });

  it('injects a button for a co-author with a field-author link', () => {
    makeFieldAuthorByline({ fieldAuthor: 'Nick Law', name: 'Nick Law' });
    injectButtonsOnDetailPage([CO_AUTHOR], vi.fn());

    const btn = document.querySelector('.sw-block-btn') as HTMLButtonElement;
    expect(btn).not.toBeNull();
    expect(btn.dataset.blocked).toBe('true');
  });

  it('injects a Block button for an unblocked author in the About the Author card', () => {
    makeAboutAuthorCard(AUTHOR_A);
    injectButtonsOnDetailPage([], vi.fn());

    const btn = document.querySelector('.sw-block-btn') as HTMLButtonElement;
    expect(btn).not.toBeNull();
    expect(btn.textContent).toBe('Block');
    expect(btn.dataset.blocked).toBe('false');
  });

  it('injects a Blocked button for an already-blocked author in the About the Author card', () => {
    makeAboutAuthorCard(AUTHOR_A);
    injectButtonsOnDetailPage([AUTHOR_A], vi.fn());

    const btn = document.querySelector('.sw-block-btn') as HTMLButtonElement;
    expect(btn.textContent).toBe('Blocked');
    expect(btn.dataset.blocked).toBe('true');
  });

  it('does not inject a duplicate button in the About the Author card on re-call', () => {
    makeAboutAuthorCard(AUTHOR_A);
    injectButtonsOnDetailPage([], vi.fn());
    injectButtonsOnDetailPage([], vi.fn());

    expect(document.querySelectorAll('.sw-block-btn')).toHaveLength(1);
  });

  it('injects buttons in both byline and About the Author card when both are present', () => {
    makeByline(AUTHOR_A);
    makeAboutAuthorCard(AUTHOR_A);
    injectButtonsOnDetailPage([AUTHOR_A], vi.fn());

    const buttons = document.querySelectorAll<HTMLButtonElement>('.sw-block-btn');
    expect(buttons).toHaveLength(2);
    expect(buttons[0].dataset.blocked).toBe('true');
    expect(buttons[1].dataset.blocked).toBe('true');
  });
});

function makeAboutAuthorCard(...authors: Array<{ id: string; name: string }>): HTMLElement {
  const card = document.createElement('div');
  card.id = 'moreAboutTheAuthorCard_feature_div';
  authors.forEach(({ id, name }) => {
    const link = document.createElement('a');
    link.href = `https://www.amazon.com/${name.replace(' ', '-')}/e/${id}/`;
    link.textContent = name;
    card.appendChild(link);
  });
  document.body.appendChild(card);
  return card;
}

// ── suppressDetailPageImage ───────────────────────────────────────────────────

describe('suppressDetailPageImage', () => {
  function makeImage(): HTMLElement {
    const img = document.createElement('div');
    img.id = 'imgTagWrapperId';
    document.body.appendChild(img);
    return img;
  }

  it('applies sw-blocked to the image when a byline author is blocked', () => {
    makeByline(AUTHOR_A);
    const img = makeImage();
    suppressDetailPageImage([AUTHOR_A]);
    expect(img).toHaveClass('sw-blocked');
  });

  it('removes sw-blocked when the author is unblocked', () => {
    makeByline(AUTHOR_A);
    const img = makeImage();
    suppressDetailPageImage([AUTHOR_A]);
    suppressDetailPageImage([]);
    expect(img).not.toHaveClass('sw-blocked');
  });

  it('does nothing when no image element is present', () => {
    makeByline(AUTHOR_A);
    suppressDetailPageImage([AUTHOR_A]);
    expect(document.getElementById('imgTagWrapperId')).toBeNull();
  });

  it('applies sw-blocked when a co-author with a field-author link is blocked', () => {
    makeFieldAuthorByline({ fieldAuthor: 'Nick Law', name: 'Nick Law' });
    const img = makeImage();
    suppressDetailPageImage([CO_AUTHOR]);
    expect(img).toHaveClass('sw-blocked');
  });
});

// ── suppressCarouselItems ─────────────────────────────────────────────────────

describe('suppressCarouselItems', () => {
  function makeCarouselItem(author: BlockedAuthor): HTMLElement {
    const li = document.createElement('li');
    li.className = 'a-carousel-item';
    const a = document.createElement('a');
    a.href = `https://www.amazon.com/Some-Book/e/${author.id}/`;
    a.textContent = author.name;
    li.appendChild(a);
    document.body.appendChild(li);
    return li;
  }

  function makeFieldAuthorCarouselItem(fieldAuthor: string, name: string): HTMLElement {
    const li = document.createElement('li');
    li.className = 'a-carousel-item';
    const a = document.createElement('a');
    a.href = `https://www.amazon.com/s?field-author=${encodeURIComponent(fieldAuthor)}`;
    a.textContent = name;
    li.appendChild(a);
    document.body.appendChild(li);
    return li;
  }

  it('applies sw-blocked to the carousel item when its author is blocked', () => {
    const item = makeCarouselItem(AUTHOR_A);
    suppressCarouselItems([AUTHOR_A]);
    expect(item).toHaveClass('sw-blocked');
  });

  it('removes sw-blocked when the author is unblocked', () => {
    const item = makeCarouselItem(AUTHOR_A);
    suppressCarouselItems([AUTHOR_A]);
    suppressCarouselItems([]);
    expect(item).not.toHaveClass('sw-blocked');
  });

  it('suppresses only the blocked item when multiple items are present', () => {
    const itemA = makeCarouselItem(AUTHOR_A);
    const itemB = makeCarouselItem(AUTHOR_B);
    suppressCarouselItems([AUTHOR_A]);
    expect(itemA).toHaveClass('sw-blocked');
    expect(itemB).not.toHaveClass('sw-blocked');
  });

  it('applies sw-blocked for a co-author with a field-author link', () => {
    const item = makeFieldAuthorCarouselItem('Nick Law', 'Nick Law');
    suppressCarouselItems([CO_AUTHOR]);
    expect(item).toHaveClass('sw-blocked');
  });

  it('does not suppress li elements inside the product byline area', () => {
    const byline = document.createElement('div');
    byline.id = 'bylineInfo';
    const li = document.createElement('li');
    const a = document.createElement('a');
    a.href = `https://www.amazon.com/Some-Book/e/${AUTHOR_A.id}/`;
    a.textContent = AUTHOR_A.name;
    li.appendChild(a);
    byline.appendChild(li);
    document.body.appendChild(byline);
    suppressCarouselItems([AUTHOR_A]);
    expect(li).not.toHaveClass('sw-blocked');
  });
});

// ── refreshUI ─────────────────────────────────────────────────────────────────

describe('refreshUI', () => {
  it('updates button state from Block to Blocked', () => {
    makeCard(AUTHOR_A.id, AUTHOR_A.name);
    injectButtons([], vi.fn());

    refreshUI([AUTHOR_A]);

    const btn = document.querySelector('.sw-block-btn') as HTMLButtonElement;
    expect(btn.dataset.blocked).toBe('true');
    expect(btn.textContent).toBe('Blocked');
  });

  it('updates button state from Blocked to Block', () => {
    makeCard(AUTHOR_A.id, AUTHOR_A.name);
    injectButtons([AUTHOR_A], vi.fn());

    refreshUI([]);

    const btn = document.querySelector('.sw-block-btn') as HTMLButtonElement;
    expect(btn.dataset.blocked).toBe('false');
    expect(btn.textContent).toBe('Block');
  });

  it('also updates card suppression', () => {
    const card = makeCard(AUTHOR_A.id, AUTHOR_A.name);
    injectButtons([], vi.fn());

    refreshUI([AUTHOR_A]);
    expect(card).toHaveClass('sw-blocked');

    refreshUI([]);
    expect(card).not.toHaveClass('sw-blocked');
  });
});
