import { expect, it } from 'vitest'
import html from '../../index.html?raw'
import icon from './Icon.tsx?raw'

// The icon font only carries the glyphs named in index.html; a glyph missing there renders as its ligature text.
it('index.html loads exactly the glyphs Icon.tsx uses, in alphabetical order', () => {
  const used = [...new Set([...icon.matchAll(/: '([a-z0-9_]+)',/g)].map((m) => m[1]))].sort()
  const loaded = html.match(/icon_names=([a-z0-9_,]+)/)![1].split(',')
  expect(loaded).toEqual(used)
})
