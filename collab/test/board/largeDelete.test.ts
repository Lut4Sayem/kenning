import { describe, expect, it } from 'vitest'
import * as Y from 'yjs'
import { ELEMENTS } from '../../src/board/format.js'
import { LargeDeleteTracker, liveCount, trackLargeDeletes } from '../../src/board/largeDelete.js'
import { SERVER } from '../../src/board/sanitize.js'

const USER = { source: 'connection' } // what a client update's origin looks like to the observer
const el = (id: string, isDeleted = false) => ({ id, type: 'rectangle', version: 1, isDeleted, index: 'a0' })

function tracker(baseline: number, deletes: number) {
  const t = new LargeDeleteTracker(baseline)
  for (let i = 0; i < deletes; i++) t.onUserDeleted(`e${i}`)
  return t
}

/** A board as stored with `n` live elements (and one deleted), loaded the way the server does. */
function loaded(n: number) {
  const src = new Y.Doc()
  src.transact(() => {
    for (let i = 0; i < n; i++) src.getMap(ELEMENTS).set(`e${i}`, el(`e${i}`))
    src.getMap(ELEMENTS).set('gone', el('gone', true))
  })
  const doc = new Y.Doc()
  Y.applyUpdate(doc, Y.encodeStateAsUpdate(src), 'spring')
  return doc
}

const remove = (doc: Y.Doc, from: number, to: number, origin: unknown = USER) =>
  doc.transact(() => {
    for (let i = from; i < to; i++) doc.getMap(ELEMENTS).set(`e${i}`, el(`e${i}`, true))
  }, origin)

describe('LargeDeleteTracker', () => {
  it('largeDeleteFlagThresholds', () => {
    expect(tracker(20, 19).isLarge()).toBe(false) // under 20 elements
    expect(tracker(100, 20).isLarge()).toBe(false) // 20 %
    expect(tracker(100, 30).isLarge()).toBe(true)
    expect(tracker(20, 20).isLarge()).toBe(true)
    const t = tracker(100, 30)
    t.onUserRestored('e0') // undone before the store
    expect(t.isLarge()).toBe(false)
  })

  it('largeDeleteBaselineAfterReload', () => {
    const doc = loaded(100)
    expect(liveCount(doc)).toBe(100) // the deleted one is not live
    const t = trackLargeDeletes(doc)
    remove(doc, 0, 29)
    expect(t.isLarge()).toBe(false)
    doc.transact(() => doc.getMap(ELEMENTS).delete('e29'), USER) // a removed key counts as a delete too
    expect(t.isLarge()).toBe(true)
  })

  it('serverOriginDeletesIgnored', () => {
    const doc = loaded(100)
    const t = trackLargeDeletes(doc)
    remove(doc, 0, 50, SERVER) // sanitizer, slimming, index fixes
    remove(doc, 50, 80, 'spring') // a merge after a stale store
    expect(t.isLarge()).toBe(false)
  })

  it('flagResetAfterStore', () => {
    const doc = loaded(100)
    const t = trackLargeDeletes(doc)
    remove(doc, 0, 40)
    expect(t.isLarge()).toBe(true)
    t.reset(liveCount(doc)) // stored: 60 live now
    expect(t.isLarge()).toBe(false)
    remove(doc, 40, 57) // 17 of 60
    expect(t.isLarge()).toBe(false)
    remove(doc, 57, 60) // 20 of 60
    expect(t.isLarge()).toBe(true)
  })
})
