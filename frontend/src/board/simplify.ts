type Pt = [number, number]

function dist(p: Pt, a: Pt, b: Pt): number {
  const dx = b[0] - a[0]
  const dy = b[1] - a[1]
  const len2 = dx * dx + dy * dy
  if (len2 === 0) return Math.hypot(p[0] - a[0], p[1] - a[1])
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / len2))
  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy))
}

/** Ramer-Douglas-Peucker. Keeps the first and last point; pressures follow the kept points (left alone if not one per point). */
export function simplifyStroke(points: Pt[], pressures: number[], tolerance: number) {
  if (points.length <= 2) return { points, pressures }
  const keep = new Uint8Array(points.length)
  keep[0] = keep[points.length - 1] = 1
  const todo: [number, number][] = [[0, points.length - 1]]
  while (todo.length) {
    const [lo, hi] = todo.pop()!
    let far = -1
    let max = tolerance
    for (let i = lo + 1; i < hi; i++) {
      const d = dist(points[i], points[lo], points[hi])
      if (d > max) [far, max] = [i, d]
    }
    if (far >= 0) {
      keep[far] = 1
      todo.push([lo, far], [far, hi])
    }
  }
  const idx = [...keep.keys()].filter((i) => keep[i])
  return {
    points: idx.map((i) => points[i]),
    pressures: pressures.length === points.length ? idx.map((i) => pressures[i]) : pressures,
  }
}
