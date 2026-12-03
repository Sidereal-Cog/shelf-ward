/**
 * Options page UI: shows the blocked authors and lets the user unblock them.
 * Opened by clicking the Shelf Ward toolbar icon (see `background.ts`).
 */
import { useEffect, useState } from 'react';
import browser from 'webextension-polyfill';
import { X } from 'lucide-react';
import type { BlockedAuthor, StorageData } from './types';

/**
 * Full-page list of blocked authors with an unblock (X) button for each.
 *
 * Stays in sync with `storage.sync`: if the user blocks or unblocks someone on
 * Amazon while this page is open, the list updates without a reload.
 */
export function Options() {
  const [authors, setAuthors] = useState<BlockedAuthor[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Load the list once, then listen for changes from other tabs. The cleanup
  // removes the listener when the component unmounts.
  useEffect(() => {
    void browser.storage.sync
      .get({ blockedAuthors: [] })
      .then((data) => setAuthors(((data as unknown) as StorageData).blockedAuthors));

    const listener = (changes: Record<string, browser.Storage.StorageChange>) => {
      if (changes['blockedAuthors']) {
        setAuthors((changes['blockedAuthors'].newValue as BlockedAuthor[]) ?? []);
      }
    };
    browser.storage.onChanged.addListener(listener);
    return () => browser.storage.onChanged.removeListener(listener);
  }, []);

  /**
   * Removes one author from the blocked list and saves it.
   *
   * `isSaving` disables every unblock button while a save is in progress, so
   * two quick clicks can't each save a list built from the same stale copy.
   * On failure, the list is left as-is and an inline error is shown.
   */
  async function removeAuthor({ id, name }: BlockedAuthor): Promise<void> {
    setIsSaving(true);
    setError(null);
    try {
      await browser.storage.sync.set({ blockedAuthors: authors.filter((a) => a.id !== id) });
      setAuthors((current) => current.filter((a) => a.id !== id));
    } catch (err) {
      console.error('Shelf Ward: failed to save blocked authors', err);
      setError(`Couldn't unblock ${name || 'this author'}. Please try again in a minute.`);
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col">
      {/* Header */}
      <header className="bg-sc-navy px-6 py-4 flex items-center gap-3 shadow-md">
        <span className="bg-sc-white rounded-md p-1">
          <img src="assets/icon-32-noback.png" alt="" className="block w-8 h-8" />
        </span>
        <h1 className="text-xl font-semibold tracking-[0.01em] text-sc-silver m-0">Shelf Ward</h1>
      </header>

      {/* Body */}
      <main className="flex-1 flex justify-center px-4 py-8">
        <div className="w-full max-w-xl">
          <h2 className="text-base font-semibold text-sc-text-primary mb-1">
            Blocked Authors
          </h2>
          <p className="text-sm text-sc-text-secondary mb-5">
            Books from these authors are grayed out on Amazon.
          </p>

          {/* Error from the last failed unblock */}
          {error && (
            <p
              role="alert"
              className="text-sm text-sc-error-text bg-sc-error/8 border border-sc-error-text rounded-md px-4 py-3 mb-4"
            >
              {error}
            </p>
          )}

          {/* Empty state, or the list of blocked authors */}
          {authors.length === 0 ? (
            <div className="text-center py-12 text-sc-text-secondary">
              <p className="text-sm">No blocked authors yet.</p>
              <p className="text-xs text-sc-text-secondary mt-2">
                Browse Amazon books and use the Block button next to any author's name.
              </p>
            </div>
          ) : (
            <ul className="space-y-2">
              {authors.map((author) => (
                <li
                  key={author.id}
                  className="flex items-center justify-between gap-3 bg-white border border-sc-silver/40 rounded-lg px-4 py-3 shadow-sm hover:border-sc-blue/60 transition-colors"
                >
                  <span className="text-sm font-medium text-sc-text-primary truncate">
                    {author.name}
                  </span>
                  <button
                    onClick={() => void removeAuthor(author)}
                    disabled={isSaving}
                    aria-label={`Unblock ${author.name}`}
                    className="flex-shrink-0 w-8 h-8 flex items-center justify-center rounded-full text-sc-text-secondary enabled:hover:bg-sc-error-text/8 enabled:hover:text-sc-error-text transition-colors cursor-pointer disabled:cursor-not-allowed border-0 bg-transparent"
                  >
                    <X size={20} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </main>

      {/* Footer */}
      <footer className="px-6 py-3 border-t border-sc-silver/30 text-right">
        <span className="text-xs font-medium tracking-[0.05em] uppercase text-sc-text-tertiary">
          Sidereal Cog
        </span>
      </footer>
    </div>
  );
}
