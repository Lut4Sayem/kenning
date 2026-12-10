// One colour per person for cursors and avatars, the same in every tab and for every viewer.
// The Stitch cursor colours (tokens --cursor-*) plus two more; each keeps white text at 4.5:1 or more.
// Raw values on purpose: they travel to other clients through presence and must be real colours.
export const USER_COLORS = ['#e11d48', '#7c3aed', '#b45309', '#0e7490', '#047857', '#1d2de1', '#be185d', '#4d7c0f'] as const

/** FNV-1a over the user id, so the colour never depends on who joined first. */
export function userColor(userId: string): string {
  let h = 0x811c9dc5
  for (let i = 0; i < userId.length; i++) h = Math.imul(h ^ userId.charCodeAt(i), 0x01000193)
  return USER_COLORS[(h >>> 0) % USER_COLORS.length]
}
