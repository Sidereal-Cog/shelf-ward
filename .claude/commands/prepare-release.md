---
description: Prepare a new release version
allowed-tools: Bash(git *), Bash(npm *)
---

Prepare a new release following the Shelf Ward release workflow:

## Version Update

Update version in ALL four files:
1. `package.json` - version field
2. `package-lock.json` - version field
3. `manifest-chrome.json` - version field
4. `manifest-firefox.json` - version field

Update `package.json` and `package-lock.json` together with:
```bash
npm version $ARGUMENTS --no-git-tag-version
```

Version: $ARGUMENTS

## Pre-Release Checklist

Run these checks:
1. `npm test` - All tests must pass
2. `npm run lint` - Linting must pass
3. `npm run build` - Build must succeed for both browsers
4. Test extension in Chrome manually
5. Test extension in Firefox manually
6. Verify all features work identically in both browsers

## Update CHANGELOG.md

Add entry for this version with:
- New features
- Bug fixes
- Breaking changes (if any)
- Improvements

## Create Release Branch

```bash
git checkout development
git checkout -b release/v$ARGUMENTS
```

After version updates and changelog:
```bash
git add package.json package-lock.json manifest-chrome.json manifest-firefox.json CHANGELOG.md
git commit -m "chore: bump version to v$ARGUMENTS"
```

See RELEASE.md for complete release workflow.