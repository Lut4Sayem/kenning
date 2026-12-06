// Board thumbnail upload for page embeds: rate limited, retried once smaller, never loud.
export const MAX_PREVIEW = 200 * 1024
export const MIN_GAP_MS = 60_000

export function createPreviewJob(
  make: (scale: number) => Promise<string>,
  put: (svg: string) => Promise<void>,
  now: () => number = Date.now,
) {
  let dirty = false
  let busy = false
  let last = now()

  async function upload() {
    if (busy || !dirty) return
    busy = true
    last = now()
    try {
      let svg = await make(1)
      if (svg.length > MAX_PREVIEW) svg = await make(0.5)
      dirty = false
      if (svg.length <= MAX_PREVIEW) await put(svg)
    } catch {
      dirty = true // try again at the next trigger
    } finally {
      busy = false
    }
  }

  return {
    changed() {
      dirty = true
      if (now() - last >= MIN_GAP_MS) void upload()
    },
    flush: upload,
  }
}
