# Changelog

All notable changes to Shelf Ward will be documented in this file.

## [0.1.1] - 2026-06-02

### Fixed
- `suppressCards` correctly targets the image container grandparent element on Amazon search result cards; updated tests to exercise this DOM structure

## [0.1.0] - 2026-06-02

### Added
- Block authors on Amazon search results — blocked cards are visually suppressed (grayed out with red diagonal slash)
- Block buttons injected into search result cards next to each author link
- Block buttons injected into book detail page bylines (`#bylineInfo`, `.author`) and "About the Author" section
- Cover image suppression on detail pages when the book's author is blocked
- Carousel suppression — books by blocked authors in "Customers who viewed…" carousels are grayed out
- Block button on Amazon author store pages (`/stores/.../author/...`) with full-page overlay when blocked
- Red overlay banner on blocked author store pages with one-click Unblock action
- Options page to manage the blocked authors list (add, remove, search)
- Chrome and Firefox support via webextension-polyfill and separate manifests
- Release tooling: `npm run package` produces `releases/shelf-ward-chrome-<version>.zip` and `releases/shelf-ward-firefox-<version>.zip`
