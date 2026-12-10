---
name: Kenning design system
status: 2026-12-10 Stitch redesign (replaces Ledger, 2026-11-17). Source screens in Docs/design/stitch_kenning_collaboration_workspace/.
references: the Stitch export (look), Linear (structure), Notion (per-page colour)
---

# Kenning Design System

This file is the single source of truth for how Kenning looks and behaves.
If code and this file disagree, this file wins. Change this file first, then the code.

## 0. Decisions (2026-12-10, Stitch redesign)

**Ledger is replaced (2026-12-10)** by the Stitch design: "mineral mist" light and "pine slate" dark surfaces, electric cobalt + vivid emerald accents.
The source is the Stitch export in `Docs/design/stitch_kenning_collaboration_workspace/` (gitignored; one folder per screen, read only `code.html`, never the PNGs).
Sections 4 and 6 to 8 still describe structure and behaviour; where they name an old colour, font or radius, the tokens below win.

| Topic | Decision |
|---|---|
| Look | Flat and precise: borders do the work (1px `--line`), almost no shadow, 4px radius on rows, buttons, inputs and cards. Match each Stitch screen exactly (fonts, colours, sizes, weights, tracking, spacing, radii, borders, icons, hover states). |
| Themes | Light and dark, both first-class. `data-theme="light|dark"` on `<html>`; the choice is `localStorage["kf.theme"]` (`light`, `dark`, or unset = system) and is applied by an inline script in `index.html` before first paint. `ui/useTheme.ts` reads and sets it; BlockNote follows it via `editor/EditorScheme.tsx`. |
| Palette | Light: mineral ground `#EFF5F3`, background `#F5FBF8`, white cards. Dark: `#171D1C` ground, `#0F1514` background, `#1B2120` cards. Cobalt primary, emerald secondary (section 2). |
| Fonts | **Space Grotesk** 600/700: display, headlines, titles. **Ubuntu** 400/500/700: body and all UI. **Space Mono** 400: code, timestamps, counts, keys and small data. Nothing else. |
| Icons | **Material Symbols Outlined** (the Stitch set), weight 400, fill 0 (fill 1 only where Stitch fills), through `ui/Icon.tsx`; the font loads only the glyphs listed in `index.html`. No emoji anywhere. |
| Scope | Restyle what Kenning already has. A Stitch screen that shows a feature Kenning lacks (Inbox, ...) is skipped and listed, never faked. No fake data. |
| Contrast | Every real text/background pair is at least 4.5:1 in both themes (axe runs in e2e). Keep Stitch values; change one only when it fails, and note it here. |
| Hard-coding | Never hard-code a colour, font or radius in a component: use the tokens. Board content colours are the one exception. |
| Structure | Left sidebar with fixed sections, main area with a top bar, optional right details panel. Every feature has one obvious home. |
| Page tree | Indentation only, no guide lines. |
| Page colour | Each page can carry one colour dot from the page palette (section 2). |
| Lists | Every list on an overview screen has a hard cap and a "View all" link (section 8). |

**Stitch values changed for contrast (2026-12-10):** collaborator colours carry white name labels, so `cursor-amber` #D97706 → `#B45309`, `cursor-cyan` #0891B2 → `#0E7490`,
emerald cursor #00A878 → `#047857`. Page dot colours (not from Stitch) were darkened in light to reach 4.5:1 on every surface.
Known: dark `--ink-muted` on `--current` is 4.15:1; Stitch never puts muted text on the current row, so don't.

**Screen → folder map** (`Docs/design/stitch_kenning_collaboration_workspace/`):

| Screen | Folder | Screen | Folder |
|---|---|---|---|
| Landing page | `0._landing_page` | Trash | `11._trash_dark` |
| Login | `1._login_register` | Profile / account | `12._profile_account_settings_light` |
| Register | `1b._register` | Empty states | `13._empty_states_light` |
| Home | `2._home` | Dialogs and menus | `14._dialogs_menus_dark` |
| App shell + page view | `3_4._app_shell_page_view_desktop` | Mobile sidebar drawer | `15a._mobile_sidebar_drawer_390px` |
| Page view, mobile | `4b._page_view_mobile_390px_dark` | Mobile home | `15b._mobile_home_390px_dark` |
| Whiteboard | `5._whiteboard_dark` | Mobile whiteboard | `15c._mobile_whiteboard_390px_dark` |
| Command palette | `6._search_command_palette` | Space home | `16._space_home_light` |
| Team settings | `7._team_settings_dark` | Team pages table | `17._team_pages_table_dark` |
| Inbox (not built: Kenning has no Inbox) | `8._inbox_light` | Join requests | `18._join_requests_light` |
| Recent | `9._recent_dark` | Tag page | `19._tag_page_dark` |
| Page history | `10._page_history_light` | Search results | `20._full_search_results_light` |
| Join from invite | `21._join_team_from_invite_dark` | 404 | `22a._404_not_found_light` |
| Loading skeleton | `22b._page_loading_skeleton_dark` | | |

## 1. Principles

- **Calm first.** Opening the app shows only what *you* need next. Team-wide noise goes to Inbox, not Home.
- **Bounded by design.** A screen must look the same with 4 members or 400. If a number can grow without limit, it does not go in a sentence or an unpaged list.
- **One home per feature.** Same place, every screen: navigation left, page actions top right, details right.
- **Content is the brightest thing.** Cards and the main area are the lightest surfaces in light, the darkest in dark; the sidebar sits on the ground.
- **Separate with space and surface, not lines.** Use a gap, a background change or a soft shadow. A line is only for dividing rows in a list, tabs, and the top bar.
- **One primary action per view.** Everything else is ghost, icon or link.

## 2. Colour tokens

All colours go through these CSS variables (`frontend/src/styles/tokens.css`). No raw colour values in components.
Each token has a light and a dark value; the Stitch role it comes from is in brackets.

### Surfaces and ink

| Token | Light | Dark | Use |
|---|---|---|---|
| `--ground` | `#EFF5F3` | `#171D1C` | Sidebar and app ground (surface-container-low) |
| `--canvas` | `#F5FBF8` | `#0F1514` | Main area (background) |
| `--surface-card` | `#FFFFFF` | `#1B2120` | Cards, inputs, menus, light top bar (container-lowest / container) |
| `--surface-card-hover` | `#EFF5F3` | `#252B2A` | Card and row hover |
| `--surface-muted` / `--surface-high` / `--surface-highest` | `#E9EFED` / `#E3E9E7` / `#DEE4E2` | `#1B2120` / `#252B2A` / `#303635` | Container steps |
| `--hover` | `#E3E9E7` | `#252B2A` | Nav and icon-button hover (container-high) |
| `--current` | `#E2E1F5` | `#2E2F3F` | Current nav row, with `--link` text (surface-variant) |
| `--ink` / `--ink-doc` | `#171D1C` | `#DEE4E2` | Text (on-surface) |
| `--ink-label` | `#454556` | `#C5C5D9` | Secondary text (on-surface-variant) |
| `--ink-muted` | `#5C5D6E` | `#8F8FA2` | Meta, icons, placeholders (outline) |
| `--line`, `--input-border` | `#C5C5D9` | `#363D3B` | Every border and divider (outline-variant) |

### Brand and actions

| Token | Light | Dark | Use |
|---|---|---|---|
| `--primary` / `--on-primary` | `#0011B7` / white | `#1D2DE1` / white | The one solid button per view |
| `--primary-hover` | `#1D2DE1` | `#0011B7` | Its hover |
| `--link` | `#0011B7` | `#BDC2FF` | Links, current nav row text, focus (primary) |
| `--ring` | `#0011B7` | `#BDC2FF` | Focus outline, 2px |
| `--accent` | `#006C4C` | `#59DDA9` | Emerald text/icons: success, live, presence (secondary) |
| `--accent-soft` / `--accent-ink` | `#78FAC3` / `#005138` | `#00A878` / `#002114` | Emerald pills (secondary-container) |
| `--selection` | `#BDC2FF` | `#1D2DE1` | Text selection (inverse-primary) |

### State

Draft pill `--pill-bg`/`--pill-ink` (container / on-surface-variant, mono label-sm, full radius). Published `--published-bg`/`--published-ink` (emerald container).
Errors `--error-text`, `--error-soft`, `--error-ink` and `--danger*` (Stitch error roles). `--mark` search highlight, `--scrim` behind dialogs, `--save-dot` unsaved.

### Collaborators

`--cursor-rose` #E11D48, `--cursor-violet` #7C3AED, `--cursor-amber` #B45309, `--cursor-cyan` #0E7490, `--cursor-emerald` #047857, `--cursor-cobalt` #1D2DE1; `--on-color` (white) on them.

### Tints (tags, roles, team initials)

Seven `--tint-<name>-bg/-fg` pairs (sky, mint, peach, rose, lavender, yellow, gray), picked from a hash of the name; each has a dark pair. All ≥ 4.5:1.

### Page colours (the dot a user picks per page)

`--page-gray|brown|orange|yellow|green|blue|purple|pink|red`, lighter in dark. All ≥ 4.5:1 on every surface.

## 3. Typography

Fonts load from Google Fonts (`index.html`, only these weights). Tokens: `--font-title` Space Grotesk, `--font-sans` Ubuntu, `--font-mono` Space Mono.
Use the scale as `font: var(--type-…)` plus `letter-spacing: var(--ls-…)` where one is listed.

| Token | Font | Size / line | Weight | Tracking | Use |
|---|---|---|---|---|---|
| `display-lg` | Space Grotesk | 40 / 46 (28 / 34 mobile) | 700 | -0.75px | Page title, greeting |
| `headline-lg` | Space Grotesk | 34 / 40 (24 / 30 mobile) | 700 | -0.5px | Auth and landing headings |
| `headline-md` | Space Grotesk | 24 / 30 | 600 | -0.25px | Screen titles (`h1`), h1 in a page |
| `headline-sm` | Space Grotesk | 18 / 24 | 600 | -0.1px | Section heads, h2 in a page |
| `title-md` | Space Grotesk | 16 / 22 | 600 | 0 | Card titles, h3 |
| `body-lg` | Ubuntu | 16 / 26 | 400 | 0 | Page reading text |
| `body-md` | Ubuntu | 14 / 22 | 400 | 0 | Default UI |
| `body-sm` | Ubuntu | 12 / 18 | 400 | 0 | Meta lines |
| `label-lg` | Ubuntu | 14 / 20 | 500 | 0 | Nav rows, buttons, list titles |
| `label-md` | Ubuntu | 12 / 16 | 500 | 0.2px | Panel heads, small buttons |
| `label-sm` | Ubuntu | 11 / 14 | 500 | 0.3px | Badges, pills. **11px is the floor.** |
| `mono-md` | Space Mono | 13 / 20 | 400 | 0 | Code |
| `mono-sm` | Space Mono | 11 / 16 | 400 | 0 | Timestamps, counts, shortcut keys, IDs |

Rules: sentence case. Headings use `text-wrap: balance`. Counts use `font-variant-numeric: tabular-nums` (or mono-sm). No italic words inside a heading.

## 4. Layout and the app shell

```
┌ ground #efefec ───────────────────────────────────────────────────────────┐
│ Sidebar 248   │ ┌ page panel (white, radius 10) ────────────┐ │ Details 288 │
│ (on ground)   │ │ top bar 48                                │ │ (on ground, │
│               │ │ ─ content: 740 reading / 1080 overview ─   │ │  optional)  │
│               │ └──────────────────────────────────────────┘ │             │
└───────────────────────────────────────────────────────────────────────────┘
```

- **Page panel:** white, radius 10px, inset 8px from the window on top, right and bottom, a 1px `--line` hairline edge (`box-shadow: 0 0 0 1px var(--line)`), no drop shadow.
- **Left sidebar** (248px, on ground, no border), top to bottom:
  0. Brand: the small Kenning mark (20px) + the live-text wordmark "kenning" (Outfit 600, lowercase); links to Home ("Kenning home"). On phones the top bar shows the mark alone at 24px in a 44px tap target, also linking to Home.
  1. Workspace switcher + New icon button (a menu: Page · Board, created in Private)
  2. Search field (opens Ctrl+K): white, 1px `--line` border, radius 6, no shadow
  3. Home · Inbox (count badge) · Recent · Bookmarks
  4. Favourites
  5. Your teams: team row (initial on a tint) → spaces → page tree
  6. Private
  7. (space) Trash (opens a picker: each team's trash, or Private) · you + Help. Separated by space, no line. No Settings: the app has no settings screen; Profile is in the account menu.
  Rows are 32px, radius 6px. Active row: `--hover` background, no shadow. Group labels have 16px above them. Hovering a tree row shows `…` and `+` on the right. A space row's `+` opens the same Page · Board menu.
- **Top bar** (48px, inside the panel, bottom line `--line`): breadcrumbs left; right side in this order: save state, avatars of people here, icon buttons (history, bookmark), the one primary button, `…`, then the details-panel toggle (last, far right). No Share button in Release 1a (sharing is 1b).
- **Team sub-navigation:** on team screens a slim row (44px) under the top bar: Overview · Pages · Members · Requests (count) · Trash. Active tab = `--surface-card-hover` pill. Only Overview repeats the team name as a big title.
- **Right details panel** (288px, on ground, outside the white panel, no border). Opens and closes from the top-bar toggle and its own close button; remembers its state per screen. Holds members, activity, version history. Section heads are `caption` muted with a link on the right ("Manage", "View all").
- **Content widths:** reading pages 740px (40px from the top); overview screens 1080px (Home 1040px). Page padding 40px, 32px from the top on Home and team screens.
- **Spacing:** 4px base. Use 4, 8, 12, 16, 20, 24, 32, 40, 56, 64. Tight inside a group (4–8), generous between groups (24–40).

## 5. Shapes and depth

Radius (Stitch): `--r-sm` 2 · `--r-row`, `--r-chip`, `--r-tag`, `--r-card` 4 (the Stitch default: rows, buttons, inputs, cards) · `--r-md` 6 · `--r-lg`, `--r-panel` 8 (menus, popovers) · `--r-xl`, `--r-dialog` 12 · `--r-pill` full (pills, people avatars: always round).

Borders for structure (1px `--line`: rows, cards, inputs, the top bar, the sidebar edge). Card hover = border turns `--link`. Shadows only for things that float.

| Level | Token | Use |
|---|---|---|
| 0 | none | Everything that sits in the layout |
| 1 | `--shadow-1` | Segmented control's active segment |
| 3 | `--shadow-3` (soft lift + 1px `--line` ring; darker in dark) | Menus, Ctrl+K, dialogs, toasts |

## 6. Components

- **Buttons:** height 30 (top bar) or 40 (forms), radius 999, `small`/`body` 500. Primary = black with white text. Ghost = transparent + `--line` border. Icon button = 28×28, radius 8, muted icon, hover `--hover`. Press: scale 0.96 over 150ms. Disabled: 50% opacity, no press.
- **Inputs:** 40px, white, 1px border `#8f8b84` (3.4:1 on white; lighter greys fail the 3:1 rule), radius 12, label above (13/500 `--ink-label`). Focus: black border + 3px `--ring` glow.
- **List row:** 38px, bottom line `--line-soft`, lead (dot or icon) · title 500 · location muted · status pill · avatar · time (tabular, right).
- **Card (recently visited, spaces):** white with a 1px `--line` edge, radius 8, padding 14, min height 92, icon/dot top, title 600, meta row at the bottom (location left, time right). The edge turns `--ink-muted` on hover.
- **Tabs:** no underline tabs. Use the team sub-navigation pills (section 4) or the segmented control.
- **Pills:** 11–12px 600, radius 999. Draft, Published, roles, count.
- **Tags:** 12px 600, radius 5 (`--r-tag`), tint pair.
- **Avatar:** circle 24px (lists) / 22px (sidebar), initials 11px 700 on a tint, white 2px ring when stacked.
- **Callout:** `--callout` background, radius 12, padding 16, icon + text.
- **Draft state:** shown in the page's properties block (Draft pill + one sentence + "Compare"), never as a full-width bar.
- **Icons:** one line icon set, 16px, stroke 1.4–1.5, `currentColor`. Never emoji for UI icons.
- **Icon tile:** a line glyph (`currentColor`) centred in a rounded square with a tint background: 20px/radius 6 in group headers, 36px/radius 10 in result and trash rows, 40px/radius 8 as the page icon above the title (glyph in the page colour on a 14% mix of it, X-3).
- **Properties block (page view):** two-column grid (label column 120px, muted, with a 14px icon; value column ink). Rows 32px. Draft = soft yellow pill with a dot; tags with "+ Add"; last edited = avatar, name, time.
- **Segmented control:** pill track `--surface-card-hover`, active segment white + level-1 shadow, counts in an 11px badge. Used for Trash/Archived, result types, Inbox filters, panel tabs.
- **View bar (list screens):** view tabs as small pills on the left, active filters as yellow chips with ×, Filter and Display icon buttons on the right.
- **Group header row:** 36px, `--surface-card`, collapse chevron, colour dot, name, count, `+` on the right.
- **Comment:** white bubble (radius 14) on the ground-coloured panel; avatar, name, time, text. Composer pinned at the bottom with a round black send button.
- **Presence banner (soft lock):** rounded `--surface-card` box under the top bar, aligned to the reading column; avatar with a green live dot, one short sentence, "Open read-only" (white) and "Edit anyway" (quiet text). No colour wash, no full-width line.
- **Dialog:** white, radius 20, level 3, max 560px, Newsreader title, footer right-aligned (ghost Cancel, black primary). Consequences go in a soft yellow box with ticks and one red warning line.
- **Empty states:** one line saying what goes here + one action. Never "Nothing here".
- **Loading:** skeleton rows, never a spinner in content. Spinner only inside a button.
- **Error state:** one inline line in `--error-text` saying what failed + a "Try again" link-button; a whole screen that fails uses the empty-state layout (Newsreader 26 heading, one muted line, one ghost button).
- **Toast:** bottom-right, 16px from the edges, white, radius 8, level 3, max 360px wide, 13.5px text, a dismiss icon button; errors carry an info icon in `--error-text`. Gone after 6 s, at most 3 at once. The `aria-live="polite"` region is always in the page. Toasts replace `alert()` for failures that have no place on screen.

## 7. Screen patterns

- **Home:** greeting in `title-page` ("Good morning, Sayem") + date. **Recently visited:** up to 6 cards, only pages you opened. **Your drafts:** only yours, up to 5 + "View all". No team activity, no team list (both live elsewhere).
- **Team overview:** slim team tabs, then title, one-line description, facts row (members stack + count, spaces and page count, your role, last update). Spaces (cards) and Recently updated (8 rows + "View all N pages"). Members and Activity go in the right panel.
- **Team pages list:** view bar (All pages · Drafts · Published · Edited by me), icon column headers (Title, Status, Last edited by, Edited), rows 40px grouped by space with group header rows, status as a small circle (filled = published), `…` on hover, footer line "N pages · grouped by space · sorted by last edited", 25 per page.
- **Team members:** member rows (avatar, name, email, role pill that opens a menu, remove ×); beside them a yellow Join requests box (Accept / Decline) and a grey Invite link box (read-only field + Copy).
- **Page view:** breadcrumbs, 740px column, page icon tile, `title-page`, properties block, blocks. Right panel tabs: Comments · Files · Summary.
- **Editing:** "Saving…" with a yellow dot in the top bar; hovered block gets a soft background with `+` and drag handle on its left; `/` opens the block menu (Basic blocks · Media · Others, each item an icon tile + name + one-line description + shortcut; selected item soft yellow).
- **Someone else is editing:** presence banner (section 6) and a "Read-only" tag in the top bar; Publish hidden.
- **Ctrl+K palette:** dialog 680px wide, 110px from the top, over a dimmed screen (`rgb(28 27 23 / .32)`). Search field 56px, a scope row (All · Pages · Content · Actions with counts; Tab switches), then groups separated by a line, each with an icon-tile header and count: Pages (dot, title, location chip), Found inside pages (two lines: matching text, "in <page>"), Actions (grey tiles). Selected row soft yellow with "Open ↵". Footer with key hints.
- **Search page:** large search field with a yellow focus glow, Status filter, removable tag chip, segmented type filter with counts; results grouped (Pages, Spaces), each result a rounded row: icon tile, title + status pill, highlighted snippet, location chip, editor, time; "Show all N" per group.
- **Trash (per space):** title + one line, segmented Trash · Archived, filter field; items grouped "Gone for good this week" (soft red rows, solid red days-left badge) and "Later"; each item a rounded row: icon tile, title, sub-page badge, "Was in …", note when the parent is gone, deleted by, days-left badge, Restore, red delete icon.
- **Move to team / Move to…:** dialog with one searchable list of the spaces you can edit, grouped by team (team tile + name as the group label; a whole row picks team and space at once, D-01), "Put it under" radio tree, consequences box.
- **Profile:** two cards: You (88px avatar with camera button, upload/remove, name, read-only email, Save) and My teams (team tile, name, role pill).
- **Inbox (Release 1b):** segmented Unread · All · Mentions, team filter, notifications grouped Today / Earlier on a `--surface-card` panel, unread rows soft yellow with a dot, a type tile (mention, comment, join request, publish), Mark all read, Load more.
- **Version history:** opens in the right panel. Versions grouped by day (avatar, name, kind: Autosaved / Published / Restored, time); the current one has a "Current" pill. Selecting one shows a bar above the page ("Viewing version 11 by …") and highlights changes in the page, one colour per author with a legend at the top of the panel. Restore this version (primary) and Compare with current at the bottom.
- **Login / register / join:** no sidebar. A decorative stage fills the window (`--ground`, aria-hidden, nothing focusable, never catches the pointer): a 28px dot grid that fades out around the form, a soft yellow glow behind it, six app fragments (a page card, a meeting note with to-dos, an API call, a Files list, a named version, a Published pill) each joined to the form card by a thin soft S-curve with small end circles (leaves the fragment flat, arrives at the card flat, controls at 45%/55% of the width). Every curve rises or falls at least 48px: the card-side end moves toward or away from the card's vertical centre, never the fragment; where 48px does not fit it becomes a gentle double wave (two ~20px bends). Three depths keep it calm and balanced side to side, and each curve takes its fragment's opacity: clear (1) API design notes, the Published pill, Ayesha's cursor; half (0.55) Weekly sync, the POST card, Rafi's cursor; faded (0.25, scale 0.94, 0.5px blur) Before the demo and Files; and two named cursors (Ayesha `--cursor-a`, Rafi `--cursor-b`) on a slow 60s drift. Nothing moves under reduced motion. The page card hides below 1200px (it cannot keep 48px from the form card there). 700–1100px: only the Published pill and the cursors. Under 700px: only the Published pill and Ayesha's cursor, in an 84px band under the brand. Brand centred at the top (the small Kenning mark plus the live-text wordmark "kenning", Outfit 600), footer at the bottom ("© year Kenning" left, "Source on GitHub" → github.com/Lut4Sayem/kenning right). The form is one white card centred in the window: max 440px, padding 32 (24/20 under 700px), radius 18, a `--line` edge plus a soft drop shadow. Inside, centred: the `tagline` "Your team’s knowledge, in one place.", the `title-login` heading at weight 400, one muted line; then left-aligned 44px inputs, a full-width black 46px button, and a centred link to the other auth page. Join puts the team (52px tile, name, "N members · invited by …") under the tagline, then who you are signed in as ("Not you?"), Ask to join, and one line on what happens next; it needs `GET /api/team-invites/{code}` and falls back to "Join a team" without it.

## 8. Bounded lists (non-negotiable)

| Where | Shows at most | Then |
|---|---|---|
| Home · Recently visited | 6 | nothing (it's yours) |
| Home · Your drafts | 5 | View all |
| Team overview · Recently updated | 8 | View all N pages → Pages tab (sort, filter, paging) |
| Right panel · Members | 5 | + N more → Members tab |
| Right panel · Activity | 5 | View all → Inbox filtered to this team |
| Inbox | 25 per page | Load more |
| Ctrl+K palette | 5 per group | refine the search |
| Version history | 20 | Load older versions |
| Trash / Archived | 25 per page | Load more |
| Search page | 3 per group | Show all N |
| Team pages list | 25 per page | Previous / Next |
| Comments panel | 20 | Load earlier comments |

Sentences never contain counts that grow with the team ("100 people changed 50 pages" is banned).

## 9. Motion

From Stitch: state change `--dur-fast` 100ms `--ease-state` (ease-out) for hover and press · surface enter `--dur` 180ms `--ease-out` cubic-bezier(0.2, 0, 0, 1) · surface exit `--dur-exit` 120ms `--ease-exit` cubic-bezier(0.3, 0, 1, 1) · live cursors `--dur-glide` 140ms. Animate only `opacity`, `transform` and colours; never `transition: all`. Everything respects `prefers-reduced-motion: reduce`. No page-load sequences.

## 10. Accessibility (non-negotiable)

Text ≥ 4.5:1, large text and input borders ≥ 3:1. Visible `:focus-visible` on everything (2px `--ring` outline, 2px offset). Real `<button>`/`<a>`, labels tied to inputs, `aria-label` on icon buttons, `aria-live` for toasts. Skip-to-content link. Touch targets ≥ 40px on touch screens (`pointer: coarse`). No horizontal scroll at 360px.

Breakpoints: **1024px and up** the full shell. **640–1023px** a menu button opens and folds the sidebar (remembered); the right panel floats over the page (level 3) and starts closed. **Under 640px** the sidebar is an off-canvas drawer (max 300px, scrim, Esc and a close button, the page behind is inert, closes on navigation) opened from a menu button at the left of the top bar; the right panel is a full-screen sheet on the ground colour with its own close button. Team screens (D-05) move their sections (Overview, Pages, Members, Requests, Trash) into a 60px bottom tab bar (icon over an 11px label, a count badge on Requests) and show the top bar actions as 40px icon buttons.

## 11. Do / Don't

Do: space and surface to separate · one primary action · caps and "View all" on every overview list · sentence-case labels · Space Grotesk only for titles, Space Mono only for code and small data.
Don't: big repeated titles on list screens · full-width coloured bars with hard edges · centred auth cards · tree guide lines · uppercase or letter-spaced labels · counts in sentences · gradients or glows · cards inside cards · emoji as UI icons · dot-joined meta strings · `alert()`/`confirm()` · text under 11px · raw user text inserted as HTML.
