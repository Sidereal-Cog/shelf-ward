import { useEffect, useState } from 'react';
import browser from 'webextension-polyfill';
import { X } from 'lucide-react';
import type { BlockedAuthor, StorageData } from './types';

export function Options() {
  const [authors, setAuthors] = useState<BlockedAuthor[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
      <header className="bg-sc-navy text-white px-6 py-4 flex items-center gap-3 shadow-md">
        <img
          src="assets/icon-32-noback.png"
          alt="Shelf Ward"
          className="w-7 h-7 brightness-0 invert"
        />
        <h1 className="text-lg font-semibold tracking-wide m-0">Shelf Ward</h1>
      </header>

      {/* Body */}
      <main className="flex-1 flex justify-center px-4 py-8">
        <div className="w-full max-w-xl">
          <h2 className="text-base font-semibold text-sc-text-primary mb-1">
            Blocked Authors
          </h2>
          <p className="text-sm text-sc-text-secondary mb-5">
            Results from these authors are hidden on Amazon search pages.
          </p>

          {error && (
            <p
              role="alert"
              className="text-sm text-sc-text-primary bg-sc-error/10 border border-sc-error rounded-md px-4 py-3 mb-4"
            >
              {error}
            </p>
          )}

          {authors.length === 0 ? (
            <div className="text-center py-12 text-sc-text-secondary">
              <p className="text-sm">No blocked authors yet.</p>
              <p className="text-xs text-sc-silver mt-2">
                Browse Amazon books and use the Block button next to any author's name.
              </p>
            </div>
          ) : (
            <ul className="space-y-2">
              {authors.map((author) => (
                <li
                  key={author.id}
                  className="flex items-center justify-between gap-3 bg-white border border-sc-silver/40 rounded-md px-4 py-3 shadow-sm hover:border-sc-blue/60 transition-colors"
                >
                  <span className="text-sm font-medium text-sc-text-primary truncate">
                    {author.name}
                  </span>
                  <button
                    onClick={() => void removeAuthor(author)}
                    disabled={isSaving}
                    aria-label={`Unblock ${author.name}`}
                    className="flex-shrink-0 w-7 h-7 flex items-center justify-center rounded-full text-sc-text-secondary hover:bg-sc-error/10 hover:text-sc-error transition-colors cursor-pointer disabled:cursor-wait border-0 bg-transparent"
                  >
                    <X size={14} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </main>

      {/* Footer */}
      <footer className="px-6 py-3 border-t border-sc-silver/30 text-right">
        <span className="text-xs font-medium tracking-widest uppercase text-sc-silver">
          Sidereal Cog
        </span>
      </footer>
    </div>
  );
}
