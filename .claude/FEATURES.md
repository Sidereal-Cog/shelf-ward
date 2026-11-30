# Future Features

Known bugs and ideas for future work on Shelf Ward. Nothing here is scheduled.

## Bugs

Both were found by reading the code and haven't been reproduced.

### The button label is wrong right after blocking

`refreshUI` (`src/contentUtils.ts`) sets the label to "Blocked" while the pointer is still on the button, so it shows the Unblock hover style with the "Blocked" label until the pointer leaves. Show "Unblock" when the button is hovered.

### Keyboard and screen reader users don't see "Unblock"

`createBlockButton` (`src/contentUtils.ts`) only changes the label on mouse hover, and every button reads "Block" or "Blocked" without the author's name. Change the label on focus too, and add an `aria-label` that names the author and the action.

## Brand

From the brand audit of `1c2bae1` (2026-11-30).

### Dark theme for the options page

The page is light only. Add a dark theme with the dark values from the brand guidelines.

### Shelf Ward icon for dark backgrounds

The icon's navy outline disappears on navy, so the options page header puts it on a white tile. A light version would remove the need for the tile.

### Show the icon in the options page tab

`public/favicon.svg` ships in both builds, but `options.html` doesn't link to it. Link it, or delete it and update `NOTICE`.

### Check injected UI on live Amazon pages

The audit didn't run the extension. Check the buttons, banner, overlay, and toast on search, detail, and author store pages, including any dark or gray Amazon surfaces. Also check that the Blocked button isn't inside a dimmed search card, where its text would drop to about 1.7:1.

### Match border colors and message radius

Both are Low findings from the audit after the fixes (2026-11-30).

- **Borders**: the options page rows and footer use Silver at 40% and 30%. The guidelines use `#e5e7eb` for cards and dividers, though they also allow Silver for decorative borders.
- **Messages**: the error message has a 6px radius, and the author store banner has none. The `.sc-message` example in the design tokens has 8px.

### Audit the store listings

The Chrome Web Store and AMO listings weren't checked.

### Guideline gaps

The guidelines have no rule for these. Add rules to `sc-brand-guidelines` in `sc-claude-plugins`, then match them here. Current choices:

- **Toggle buttons**: "Blocked" is a solid badge, and Block and Unblock use the Secondary button style
- **Toasts**: navy surface with dark background text and error colors
- **UI on third-party pages**: opaque fills, so contrast doesn't depend on the page
- **App page background**: off-white with white cards
- **Icons on navy headers**: product icon on a white tile
- **Dimmed third-party content**: 0.3 opacity on blocked items
- **16px section headings**: semibold, though the guidelines list semibold for headings of 20 to 32px

## Testing

### Cover the options page

`Options.tsx` has no tests. Cover loading, removing an author, the empty state, and a failed save.

### Cover author store pages and author photos

`injectButtonOnAuthorStorePage`, `suppressAuthorStoreImages`, `injectAuthorStoreOverlay`, and `suppressAboutAuthorImages` have no tests.

### Test the contrast of injected colors

Check the text and background pairs in `STYLES` against WCAG AA, so a color change can't bring back a failure.

## Release

### Update `zip-release.js`

It differs from the template in the `cog:browser-extension-release` skill (1.3.0).
