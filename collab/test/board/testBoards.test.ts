import { describe, expect, it } from 'vitest'
import * as Y from 'yjs'
import { ELEMENTS } from '../../src/board/format.js'
import { sanitizeChanged } from '../../src/board/sanitize.js'
import { generate } from '../../scripts/make-test-boards.js'

describe('test board generator', () => {
  it('gives the same elements every run', () => {
    expect(generate(200)).toEqual(generate(200))
  })

  it('makes elements the collab sanitizer keeps, with every type present', () => {
    const els = generate(100)
    expect(new Set(els.map((e) => e.type))).toEqual(new Set(['rectangle', 'ellipse', 'diamond', 'arrow', 'text']))
    const doc = new Y.Doc()
    const map = doc.getMap<unknown>(ELEMENTS)
    els.forEach((e) => map.set(e.id as string, e))
    expect(sanitizeChanged(doc, new Map(els.map((e) => [e.id as string, undefined])))).toEqual([])
    expect(map.size).toBe(100)
    for (const e of els.filter((e) => e.type === 'text')) expect((e.text as string).length).toBeGreaterThanOrEqual(30)
  })
})
