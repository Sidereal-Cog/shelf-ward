# Sidereal Cog — Brand Quick Reference

## Colors

| Color | Hex | Tailwind class | Usage |
|-------|-----|----------------|-------|
| Deep Navy | `#1a1f3a` | `sc-navy` | Headers, primary UI |
| Stellar Blue | `#4a9eff` | `sc-blue` | Buttons, links, accents |
| Silver | `#c0c8d8` | `sc-silver` | Borders, secondary text |
| White | `#ffffff` | `sc-white` | Backgrounds |
| Dark Void | `#0a0e1a` | `sc-void` | Dark mode background |
| Midnight Blue | `#0f1229` | `sc-midnight` | Dark mode cards |
| Text Primary | `#1a1f3a` | `sc-text-primary` | Body text (light bg) |
| Text Secondary | `#6a7489` | `sc-text-secondary` | Supporting text |
| Error | `#ef4444` | `sc-error` | Destructive actions |
| Success | `#10b981` | `sc-success` | Confirmations |
| Warning | `#f59e0b` | `sc-warning` | Caution states |

## Typography

**Font:** Inter → system sans-serif fallback

| Use | Size |
|-----|------|
| Labels / captions | 12px |
| Small text | 14px |
| Body (default) | 16px |
| Subheadings | 20px |
| Section headers | 24px |

**Weights:** 400 regular, 500 medium, 600 semibold

## Spacing (multiples of 4px)

`4px` xs · `8px` sm · `16px` md · `24px` lg · `32px` xl · `48px` 2xl

## Border Radius

`6px` buttons/chips · `8px` cards/inputs · `12px` modals · `9999px` pills

## Shadows

```css
/* Small */ box-shadow: 0 1px 3px rgba(26, 31, 58, 0.12);
/* Medium */ box-shadow: 0 4px 6px rgba(26, 31, 58, 0.15);
/* Focus */ box-shadow: 0 0 0 3px rgba(74, 158, 255, 0.3);
```

## Logo

- Icon is navy on transparent background
- On dark/navy backgrounds: use `filter: brightness(0) invert(1)` to flip to white
- Minimum size 24×24px
- Do not distort, rotate, or recolor

## Voice

- Direct, concise, active voice
- No exclamation points, no emoji unless explicitly requested
- Good: "Author blocked." Bad: "Woohoo! Author blocked! 🎉"
