# Releasing Shelf Ward

To prepare a release, run `/cog:prepare-release <version>` from the [Sidereal Cog plugin marketplace](https://github.com/Sidereal-Cog/sc-claude-plugins). This file holds the facts specific to Shelf Ward.

## Project

- **Stable branch**: `main`
- **Packages**: `releases/shelf-ward-chrome-<version>.zip` and `releases/shelf-ward-firefox-<version>.zip`

## Store Listing

- **Name**: Shelf Ward
- **AMO slug**: `shelf-ward`
- **AMO categories**: Productivity, Tools
- **License**: MIT License (source code only; brand assets excluded, see NOTICE)

## Permission Justifications

- `storage`: stores the user's blocked author list with `browser.storage.sync`
- Amazon host permissions: required to inject block buttons into Amazon pages

## Data and Privacy

No user data is collected or transmitted externally. All data stays in the user's browser sync storage.

## Build From Source

Built with Vite and TypeScript. Dependencies are in `package.json` and locked in `package-lock.json`.

1. `npm ci`
2. `npm run build:firefox` (output in `dist/firefox/`)

State the Node and npm versions used for the release build in the AMO reviewer notes.
