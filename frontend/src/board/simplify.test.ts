import { describe, expect, it } from 'vitest'
import strokes from './fixtures/strokes.json'
import { simplifyStroke } from './simplify'

type Pt = [number, number]
const TOL = 0.5
const all = strokes as { points: Pt[]; pressures: number[] }[]

function segDist(p: Pt, a: Pt, b: Pt) {
  const dx = b[0] - a[0], dy = b[1] - a[1]
  const l2 = dx * dx + dy * dy
  const t = l2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2)) : 0
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy)
}

describe('simplifyStroke', () => {
  it('has enough recorded strokes', () => expect(all.length).toBeGreaterThanOrEqual(5))

  it('keepsEndpoints', () => {
    for (const s of all) {
      const r = simplifyStroke(s.points, s.pressures, TOL)
      expect(r.points[0]).toEqual(s.points[0])
      expect(r.points.at(-1)).toEqual(s.points.at(-1))
    }
  })

  it('pressuresFollowKeptPoints', () => {
    for (const s of all) {
      const r = simplifyStroke(s.points, s.pressures, TOL)
      expect(r.pressures).toHaveLength(r.points.length)
      r.points.forEach((p, i) => expect(r.pressures[i]).toBe(s.pressures[s.points.indexOf(p)]))
    }
  })

  it('atLeastHalfFewerPointsOnRecordedStrokes', () => {
    for (const s of all) {
      const r = simplifyStroke(s.points, s.pressures, 1)
      expect(r.points.length).toBeLessThanOrEqual(s.points.length / 2)
    }
  })

  it('maxDeviationWithinTolerance', () => {
    for (const s of all) {
      const r = simplifyStroke(s.points, s.pressures, TOL)
      const kept = r.points.map((p) => s.points.indexOf(p))
      for (let k = 0; k < kept.length - 1; k++)
        for (let i = kept[k]; i <= kept[k + 1]; i++)
          expect(segDist(s.points[i], s.points[kept[k]], s.points[kept[k + 1]])).toBeLessThanOrEqual(TOL)
    }
  })

  it('twoPointStrokeUnchanged', () => {
    const pts: Pt[] = [[0, 0], [5, 5]]
    expect(simplifyStroke(pts, [0.4, 0.6], TOL)).toEqual({ points: pts, pressures: [0.4, 0.6] })
  })
})
