import type { Theme } from '@blocknote/mantine'

/** BlockNote's own colours, from the design tokens (they are CSS variables, so a theme change in tokens.css reaches the editor). */
export const kfTheme: Theme = {
  colors: {
    editor: { text: 'var(--ink-doc)', background: 'var(--page-bg)' },
    menu: { text: 'var(--ink)', background: 'var(--surface-card)' },
    tooltip: { text: 'var(--canvas)', background: 'var(--ink)' },
    hovered: { text: 'var(--ink)', background: 'var(--hover)' },
    selected: { text: 'var(--link)', background: 'var(--current)' },
    disabled: { text: 'var(--ink-muted)', background: 'var(--surface-muted)' },
    shadow: 'var(--scrim)',
    border: 'var(--line)',
    sideMenu: 'var(--ink-muted)',
  },
  borderRadius: 4,
  fontFamily: 'var(--font-sans)',
}
