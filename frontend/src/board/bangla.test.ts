import { afterEach, expect, it, vi } from 'vitest'
import { addBengaliToSvg, BENGALI_FONT, registerBengaliFallback } from './bangla'

afterEach(() => vi.unstubAllGlobals())

function svgWith(text: string) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  const t = document.createElementNS('http://www.w3.org/2000/svg', 'text')
  t.setAttribute('font-family', 'Excalifont, Xiaolai, Segoe UI Emoji')
  t.textContent = text
  svg.append(t)
  return svg
}

it('svgGetsBengaliFontOnlyWhenNeeded', () => {
  const plain = svgWith('Our plan')
  addBengaliToSvg(plain, 'data:font/woff2;base64,AAAA')
  expect(plain.querySelector('style')).toBeNull()
  expect(plain.querySelector('text')!.getAttribute('font-family')).toBe('Excalifont, Xiaolai, Segoe UI Emoji')

  const bangla = svgWith('আমাদের পরিকল্পনা')
  addBengaliToSvg(bangla, 'data:font/woff2;base64,AAAA')
  const css = bangla.querySelector('style')!.textContent!
  expect(css).toContain('@font-face')
  expect(css).toContain('data:font/woff2;base64,AAAA')
  expect(css).toContain('U+0980-09FF')
  expect(bangla.querySelector('text')!.getAttribute('font-family')).toMatch(/KfBengali$/)
})

it('registersBothFamilies', async () => {
  const made: { family: string; src: string; range?: string }[] = []
  vi.stubGlobal(
    'FontFace',
    class {
      constructor(family: string, src: string, d: FontFaceDescriptors) {
        made.push({ family, src, range: d.unicodeRange })
      }
      load = () => Promise.resolve(this)
    },
  )
  const add = vi.fn()
  Object.defineProperty(document, 'fonts', { value: { add }, configurable: true })

  await registerBengaliFallback('/excalidraw-assets/')

  expect(made.map((f) => f.family)).toEqual(['Nunito', 'Excalifont'])
  expect(made.every((f) => f.src === `url(/excalidraw-assets/${BENGALI_FONT})` && f.range?.includes('U+0980-09FF'))).toBe(true)
  expect(add).toHaveBeenCalledTimes(2)
})
