import { cleanup, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import * as Y from 'yjs'
import { toBase64 } from '../editor/base64'
import { ELEMENTS } from '../board/format'
import BoardVersionPreview from './BoardVersionPreview'

const exportToSvg = vi.hoisted(() => vi.fn())
vi.mock('@excalidraw/excalidraw', () => ({ exportToSvg }))
afterEach(cleanup)

it('boardVersionRendersPreview', async () => { // the saved state becomes elements (deleted ones left out) and Excalidraw's export draws them
  const doc = new Y.Doc()
  doc.getMap(ELEMENTS).set('a', { id: 'a', type: 'rectangle', isDeleted: false })
  doc.getMap(ELEMENTS).set('b', { id: 'b', type: 'ellipse', isDeleted: true })
  exportToSvg.mockImplementation(async () => {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    svg.setAttribute('data-drawn', 'yes')
    return svg
  })
  const { container } = render(<BoardVersionPreview state={toBase64(Y.encodeStateAsUpdate(doc))} />)
  await waitFor(() => expect(container.querySelector('svg[data-drawn]')).toBeTruthy())
  expect(exportToSvg.mock.calls[0][0].elements).toEqual([{ id: 'a', type: 'rectangle', isDeleted: false }])
  expect(screen.getByRole('img', { name: /as it was/ })).toBeTruthy()
})
