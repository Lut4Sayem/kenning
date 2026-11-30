# Kenning Dark (NFT style)

The night theme of **Kenning**, a Notion + Miro style workspace for students and developers. It is modelled on the NFT marketplace design system: charcoal grays (`gray-1000` to `gray-100`), a bright blue `primary` with `primary-strong` for hover, `link` (Maya) for text emphasis, Inter, and crisp 8–14px corners.

## Principles
- **Charcoal, not navy.** Surfaces step up in gray: `gray-1000` wall → `surface` → `panel` → `card` → `raised`.
- **Canvas keeps the colour.** `sticky-*` pastels are for canvas content only; chrome stays gray and blue.
- **Indentation, not decoration.** The sidebar tree is text and indentation only.
- **States from the source sheet:** default `primary`, hover `primary-strong`, inactive `gray-700`.

## Content
Plain, sentence-case copy: "You're offline. 2 edits are saved here and sync when you're back."

## Colour
| Token | Use |
|---|---|
| `primary` #039CF5 | main buttons, active rail item |
| `primary-strong` #1828A9 | hover, small buttons |
| `link` #91C8EE | links, focus rings, selected text |
| `gray-100` / `gray-300` / `gray-500` | headings / body / secondary text |
| `success` `error` `warning` | alerts |

Known contrast gap kept from the source: white on `primary` is 2.9:1. Small labels go on `primary-strong`.

## Type
Inter, on the source sheet's scale: `large` 48/56, `medium` 34/40, `regular` 22/26, `small` 17/20, plus `body` 15/22 and `caption` 13/20.

## Iconography
1.6px stroke line icons, 15–19px, `gray-500`; active turns `link`. No emoji.
