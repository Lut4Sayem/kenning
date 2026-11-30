# Kenning Light (MEDICO style)

The daylight theme of **Kenning**, a Notion + Miro style workspace for students and developers: docs on one side, an infinite canvas on the other. It is modelled on the MEDICO style guide: soft lavender-white grounds, white cards, one calm blue and Poppins.

## Principles
- **Calm chrome, colourful canvas.** The app frame is white, `surface` and blues only. The pastel `sticky-*` colours belong to canvas content (stickies, diagram nodes, cursors) and never to buttons, tags, avatars or the sidebar.
- **One blue does the talking.** `primary` for fills people press, `secondary` for text-like emphasis (links, selected rows) because it reads at every size.
- **Indentation, not decoration.** The sidebar tree is text and indentation only: no guide lines, no icons, no colour dots.
- **Borders, then shadows.** Cards sit on `line` hairlines; `shadow-card` is reserved for the app window and floating panels.

## Content
Plain, sentence-case copy written from the student's side: "Since you left: 1 comment, 1 mention…", "Publish waits until you're back online." Buttons name the action and keep the same verb through the flow ("Publish" → "Published").

## Colour
| Token | Use |
|---|---|
| `primary` #5A81FA | main buttons, active rail item, toggles |
| `secondary` #2C3D8F | links, selected rows, dark chips |
| `ink` / `ink-muted` | text / secondary text |
| `surface` / `card` / `tint` | page / cards / selection |

Known contrast gap kept from the source: white on `primary` is 3.6:1. Keep small button labels on `secondary`, or make them 18px bold.

## Type
Poppins for everything. `display` for the greeting, `title` for page titles, `section` for section headings, `body` 14px for UI text.

## Iconography
1.6px stroke line icons at 15–19px in `ink-muted`; the active item turns `primary`. No emoji.
