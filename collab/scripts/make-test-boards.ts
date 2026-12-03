// Builds two console snippets that paste a big board, for a server memory check.
// Run: npm run test-boards. Output: test-boards/paste-1mb.js and paste-3_5mb.js.
import { mkdirSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import * as Y from 'yjs'
import { ELEMENTS, EMPTY_BOARD_STATE } from '../src/board/format.js'

// Runs in the browser console too: self-contained, no helpers (fn.toString() is pasted as is) and no Math.random.
// Elements carry every field Excalidraw would fill in on paste, so the stored size matches the measured one.
export function generate(count: number): Record<string, unknown>[] {
  const words = ['board', 'sprint', 'plan', 'review', 'owner', 'draft', 'deploy', 'budget', 'risk', 'scope', 'notes', 'design', 'launch', 'metric', 'test']
  const types = ['rectangle', 'ellipse', 'diamond', 'arrow', 'text']
  const out: Record<string, unknown>[] = []
  for (let i = 0; i < count; i++) {
    let s = ((i + 1) * 2654435761) >>> 0 // xorshift32 seeded by the index: same elements every run
    s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0
    const r1 = s
    s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0
    const r2 = s
    const type = types[i % types.length]
    const x = (i % 50) * 220
    const y = Math.floor(i / 50) * 180
    const el: Record<string, unknown> = {
      id: 'tb' + String(i).padStart(6, '0'), type, x, y, width: 120 + (r1 % 60), height: 80 + (r2 % 40), angle: 0,
      strokeColor: '#1e1e1e', backgroundColor: 'transparent', fillStyle: 'solid', strokeWidth: 2, strokeStyle: 'solid',
      roughness: 1, opacity: 100, groupIds: [], frameId: null, index: 'a' + i.toString(36), roundness: null,
      seed: r1, version: 1, versionNonce: r2, isDeleted: false, boundElements: null, updated: 1700000000000 + i, link: null, locked: false,
    }
    if (type === 'arrow') {
      Object.assign(el, { points: [[0, 0], [120 + (r1 % 60), 40 + (r2 % 40)]], lastCommittedPoint: null, startBinding: null, endBinding: null, startArrowhead: null, endArrowhead: 'arrow', elbowed: false })
    }
    if (type === 'text') {
      let text = ''
      const want = 30 + (r1 % 51) // 30..80 chars
      for (let k = 0; text.length < want; k++) text += (k ? ' ' : '') + words[(r2 + k * 7 + i) % words.length]
      text = text.slice(0, want).trim()
      Object.assign(el, { text, originalText: text, fontSize: 20, fontFamily: 5, textAlign: 'left', verticalAlign: 'top', containerId: null, autoResize: true, lineHeight: 1.25, width: text.length * 11, height: 25 })
    }
    out.push(el)
  }
  return out
}

/** Bytes of the stored state: the empty-board root plus the elements, as the collab server keeps a board. */
export function stateBytes(count: number): number {
  const doc = new Y.Doc()
  Y.applyUpdate(doc, Buffer.from(EMPTY_BOARD_STATE, 'base64'))
  const map = doc.getMap<unknown>(ELEMENTS)
  doc.transact(() => generate(count).forEach((e) => map.set(e.id as string, e)))
  return Y.encodeStateAsUpdate(doc).length
}

/** Smallest count whose state reaches `target`, then checked to be within `tol` of it. */
export function calibrate(target: number, tol = 0.05): { count: number; bytes: number } {
  let lo = 1
  let hi = 2
  while (stateBytes(hi) < target) hi *= 2
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (stateBytes(mid) < target) lo = mid + 1
    else hi = mid
  }
  const bytes = stateBytes(lo)
  if (Math.abs(bytes - target) > target * tol) throw new Error(`no count within ${tol * 100}% of ${target}: ${lo} -> ${bytes}`)
  return { count: lo, bytes }
}

function snippet(count: number, bytes: number): string {
  return `// ${count} elements, ${bytes} bytes stored (click the board canvas first, then paste this in the console)
(() => {
  const generate = ${generate.toString()}
  const data = new DataTransfer()
  data.setData('text/plain', JSON.stringify({ type: 'excalidraw/clipboard', elements: generate(${count}), files: {} }))
  document.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }))
})()
`
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  mkdirSync('test-boards', { recursive: true })
  for (const [file, target] of [['paste-1mb.js', 1_000_000], ['paste-3_5mb.js', 3_500_000]] as const) {
    const { count, bytes } = calibrate(target)
    writeFileSync(`test-boards/${file}`, snippet(count, bytes))
    console.log(`${file}: ${count} elements, ${bytes} bytes`)
  }
}
