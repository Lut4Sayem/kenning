// Large-delete snapshot (WB 7.3): counts elements users deleted since the last store against the live count then.
import * as Y from 'yjs'
import { ELEMENTS } from './format.js'
import { trusted } from './guard.js'

type El = { isDeleted?: unknown } | null | undefined
const live = (v: unknown) => typeof v === 'object' && v !== null && (v as El)?.isDeleted !== true

export const MIN_DELETED = 20
export const MIN_SHARE = 0.3

export class LargeDeleteTracker {
  private deleted = new Set<string>()
  constructor(private baseline: number) {}
  onUserDeleted(id: string) {
    this.deleted.add(id)
  }
  onUserRestored(id: string) {
    this.deleted.delete(id)
  }
  isLarge() {
    return this.deleted.size >= MIN_DELETED && this.deleted.size >= MIN_SHARE * this.baseline
  }
  reset(liveCount: number) {
    this.deleted.clear()
    this.baseline = liveCount
  }
}

export const liveCount = (doc: Y.Doc) => [...doc.getMap(ELEMENTS).values()].filter(live).length

/** Call after the stored state is applied and guarded: the baseline is what was loaded. Server and Spring changes never count. */
export function trackLargeDeletes(doc: Y.Doc): LargeDeleteTracker {
  const map = doc.getMap<unknown>(ELEMENTS)
  const tracker = new LargeDeleteTracker(liveCount(doc))
  map.observe((event) => {
    if (trusted(event.transaction.origin)) return
    event.changes.keys.forEach((c, id) => {
      const [was, is] = [live(c.oldValue), live(map.get(id))]
      if (was && !is) tracker.onUserDeleted(id)
      else if (!was && is) tracker.onUserRestored(id)
    })
  })
  return tracker
}
