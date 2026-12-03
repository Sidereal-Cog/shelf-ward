/** Shared types for data stored in `browser.storage.sync`. */

/** An author the user has blocked. */
export interface BlockedAuthor {
  /**
   * Stable identifier, in one of two forms:
   * - An Amazon author page ID, e.g. `"B001AAAA00"` (from `/e/B001AAAA00` links).
   * - A name-based key, e.g. `"author:Jane Doe"`, for co-authors who have no
   *   author page and are only linked via `field-author=` search links.
   */
  id: string;
  /** Display name as shown on Amazon when the author was blocked. */
  name: string;
}

/** Shape of the extension's `storage.sync` data. */
export interface StorageData {
  /** Stored under the `"blockedAuthors"` key. */
  blockedAuthors: BlockedAuthor[];
}
