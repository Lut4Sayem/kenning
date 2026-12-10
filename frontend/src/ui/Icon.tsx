// Material Symbols Outlined (the Stitch icon set): Kenning names -> symbol names. The font loads in index.html with only
// these glyphs (icon_names=, alphabetical): after adding one here run `node scripts/icon-names.mjs` (Icon.test.ts checks it).
// The glyph is drawn by ::before from data-icon (base.css), so it never shows up in text content. Decorative: buttons carry the label.
const GLYPHS = {
  'chevron-down': 'expand_more',
  'chevron-right': 'chevron_right',
  search: 'search',
  home: 'home',
  clock: 'schedule',
  plus: 'add',
  menu: 'menu',
  more: 'more_horiz',
  grip: 'drag_indicator',
  edit: 'edit',
  user: 'person',
  logout: 'logout',
  file: 'description',
  close: 'close',
  eye: 'visibility',
  info: 'info',
  'eye-off': 'visibility_off',
  'panel-right': 'right_panel_open',
  'user-plus': 'person_add',
  filter: 'filter_list',
  sliders: 'tune',
  copy: 'content_copy',
  layers: 'layers',
  check: 'check',
  circle: 'radio_button_unchecked',
  tag: 'tag',
  history: 'history',
  send: 'send',
  download: 'download',
  upload: 'upload',
  trash: 'delete',
  link: 'link',
  'doc-lines': 'article',
  'arrow-up-down': 'swap_vert',
  zap: 'bolt',
  'text-lines': 'notes',
  enter: 'keyboard_return',
  'arrow-right': 'arrow_forward',
  restore: 'restore',
  camera: 'photo_camera',
  'move-to': 'drive_file_move',
  folder: 'folder',
  inbox: 'inbox',
  presentation: 'draw',
  fit: 'fit_screen',
  undo: 'undo',
  redo: 'redo',
  users: 'group',
  cursor: 'arrow_selector_tool',
  hand: 'pan_tool',
  eraser: 'ink_eraser',
  rectangle: 'rectangle',
  diamond: 'diamond',
  arrow: 'north_east',
  line: 'horizontal_rule',
  text: 'title',
  sticky: 'sticky_note_2',
  sun: 'light_mode',
  moon: 'dark_mode',
  monitor: 'desktop_windows',
} as const

export type IconName = keyof typeof GLYPHS

export default function Icon({ name, className, size = 16, filled }: { name: IconName; className?: string; size?: number; filled?: boolean }) {
  return (
    <span className={className ? `kf-icon ${className}` : 'kf-icon'} data-icon={GLYPHS[name]} data-filled={filled || undefined}
      style={{ fontSize: size }} aria-hidden="true" />
  )
}
