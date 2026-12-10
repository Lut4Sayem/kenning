// Bengali on boards: Excalidraw's fonts have no Bengali glyphs, so the browser would pick some system font
// (or none), measuring and exporting text wrong. A Noto Sans Bengali subset joins Excalidraw's families by unicode range.
export const BENGALI_FONT = 'extra/NotoSansBengali-subset.woff2'
const RANGE = 'U+0964-0965, U+0980-09FF, U+200C-200D, U+25CC'
const BENGALI = /[\u0980-\u09FF]/

let registered: Promise<void> | undefined

/** Await before the canvas first renders: Excalidraw measures text once, with whatever fonts are loaded then. */
export function registerBengaliFallback(base: string): Promise<void> {
  registered ??= (async () => {
    await Promise.all(
      ['Nunito', 'Excalifont'].map((family) => {
        const face = new FontFace(family, `url(${base}${BENGALI_FONT})`, { unicodeRange: RANGE })
        document.fonts.add(face)
        return face.load()
      }),
    )
  })().catch(() => {}) // the board still opens; Bengali falls back to a system font
  return registered
}

/** Exported SVGs carry their own fonts: add the subset once, as a fallback family, only when some text needs it. */
export function addBengaliToSvg(svg: SVGSVGElement, fontDataUrl: string): void {
  const texts = [...svg.querySelectorAll('text')].filter((t) => BENGALI.test(t.textContent ?? ''))
  if (!texts.length) return
  for (const t of texts) t.setAttribute('font-family', `${t.getAttribute('font-family') ?? 'sans-serif'}, KfBengali`)
  const style = document.createElementNS('http://www.w3.org/2000/svg', 'style')
  style.textContent = `@font-face{font-family:KfBengali;src:url(${fontDataUrl});unicode-range:${RANGE}}`
  svg.prepend(style)
}

let dataUrl: Promise<string> | undefined

/** The subset as a data URL, for {@link addBengaliToSvg}. Fetched once. */
export function bengaliDataUrl(base: string): Promise<string> {
  dataUrl ??= fetch(base + BENGALI_FONT)
    .then((r) => (r.ok ? r.blob() : Promise.reject(new Error(String(r.status)))))
    .then((b) => new Promise<string>((ok, fail) => {
      const reader = new FileReader()
      reader.onload = () => ok(String(reader.result))
      reader.onerror = () => fail(reader.error)
      reader.readAsDataURL(new Blob([b], { type: 'font/woff2' }))
    }))
  dataUrl.catch(() => (dataUrl = undefined)) // retry at the next export
  return dataUrl
}
