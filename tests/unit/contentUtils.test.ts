import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  extractAuthorId,
  injectButtons,
  refreshUI,
  suppressCards,
} from '../../src/contentUtils';
import type { BlockedAuthor } from '../../src/types';

const AUTHOR_A: BlockedAuthor = { id: 'B001AAAA00', name: 'Alice Author' };
const AUTHOR_B: BlockedAuthor = { id: 'B002BBBB00', name: 'Bob Books' };

function makeCard(authorId: string, authorName: string): HTMLElement {
  const card = document.createElement('div');
  card.dataset.componentType = 's-search-result';

  const link = document.createElement('a');
  link.href = `https://www.amazon.com/${authorName.replace(' ', '-')}/e/${authorId}/`;
  link.textContent = authorName;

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

// ── extractAuthorId ───────────────────────────────────────────────────────────

describe('extractAuthorId', () => {
  it('extracts the author ID from an Amazon author URL', () => {
    expect(extractAuthorId('https://www.amazon.com/Alice-Author/e/B001AAAA00/')).toBe('B001AAAA00');
  });

  it('is case-insensitive for the /e/ segment', () => {
    expect(extractAuthorId('https://www.amazon.com/author/E/B001AAAA00')).toBe('B001AAAA00');
  });

  it('returns null for a URL without an author ID', () => {
    expect(extractAuthorId('https://www.amazon.com/s?field-author=Alice')).toBeNull();
  });

  it('returns null for an unrelated URL', () => {
    expect(extractAuthorId('https://www.amazon.com/dp/B01234567')).toBeNull();
  });
});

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
