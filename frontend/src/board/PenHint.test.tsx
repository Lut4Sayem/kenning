import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import type { ExcalidrawImperativeAPI } from '@excalidraw/excalidraw/types'
import PenHint, { PEN_HINT_KEY } from './PenHint'

afterEach(() => {
  cleanup()
  localStorage.clear()
})

function fakeApi() {
  let cb: (e: unknown[], s: Record<string, unknown>) => void = () => {}
  const api = { onChange: (f: typeof cb) => ((cb = f), () => {}), updateScene: vi.fn() }
  return { api: api as unknown as ExcalidrawImperativeAPI, update: api.updateScene, detect: () => act(() => cb([], { penDetected: true, penMode: false })) }
}

it('penHintShownOnce', () => {
  const a = fakeApi()
  render(<PenHint api={a.api} />)
  expect(screen.queryByRole('status')).toBeNull()
  a.detect()
  fireEvent.click(screen.getByRole('button', { name: 'Turn on pen mode' }))
  expect(a.update).toHaveBeenCalledWith({ appState: { penMode: true } })
  expect(screen.queryByRole('status')).toBeNull()
  expect(localStorage.getItem(PEN_HINT_KEY)).toBe('1')
  cleanup() // a later visit: the pen is detected again, the hint is not
  const b = fakeApi()
  render(<PenHint api={b.api} />)
  b.detect()
  expect(screen.queryByRole('status')).toBeNull()
})
