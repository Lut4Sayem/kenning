import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, expect, it, vi } from 'vitest'
import { Awareness } from 'y-protocols/awareness'
import * as Y from 'yjs'
import BoardCanvas from './BoardCanvas'
import type { El } from './binding/sync'
import { createUndo } from './binding/undo'
import { ELEMENTS } from './format'

// Excalidraw itself needs a real canvas: a stand-in keeps its props and a fake API.
type Props = { initialData: { appState: Record<string, unknown> }; onChange: (els: readonly El[], appState: Record<string, unknown>) => void; excalidrawAPI: (api: unknown) => void }
const ex = vi.hoisted(() => ({ props: null as unknown as Props, updateScene: vi.fn(), restore: vi.fn((els: unknown) => els), setActiveTool: vi.fn() }))
vi.mock('./assetPath', () => ({}))
vi.mock('@excalidraw/excalidraw/index.css', () => ({}))
vi.mock('@excalidraw/excalidraw', () => {
  const Menu = ({ children }: { children?: ReactNode }) => <>{children}</>
  const none = () => null
  return {
    Excalidraw: (p: Props & { children?: ReactNode }) => {
      ex.props = p
      p.excalidrawAPI({ updateScene: ex.updateScene, setActiveTool: ex.setActiveTool, getSceneElementsIncludingDeleted: () => [], getAppState: () => ({ scrollX: 0, scrollY: 0, width: 800, height: 600, zoom: { value: 1 } }) })
      return <div><canvas /></div>
    },
    MainMenu: Object.assign(Menu, { DefaultItems: { SaveAsImage: none, Export: none, Help: none, ChangeCanvasBackground: none } }),
    CaptureUpdateAction: { NEVER: 'NEVER' },
    restoreElements: (els: unknown) => ex.restore(els),
    viewportCoordsToSceneCoords: () => ({ x: 7, y: 8 }),
    FONT_FAMILY: { Nunito: 6 },
    convertToExcalidrawElements: (els: object[]) => els.map((e) => ({ ...e, id: 'note' })),
  }
})

const el = (version: number, x: number): El => ({ id: 'x', type: 'rectangle', version, versionNonce: version, isDeleted: false, index: 'a0', updated: 1, x })
const idle = { newElement: null, editingTextElement: null, selectedElementsAreBeingDragged: false, resizingElement: null, isRotating: false, multiElement: null }

afterEach(() => {
  cleanup()
  ex.updateScene.mockReset()
  ex.setActiveTool.mockReset()
  localStorage.clear()
  ex.restore.mockReset()
  ex.restore.mockImplementation((els: unknown) => els)
})

it('remoteChangeWaitsForMyDrag', () => { // WB 7.2: never overwrite what this user is moving right now
  const doc = new Y.Doc()
  doc.getMap<El>(ELEMENTS).set('x', el(1, 0))
  render(<BoardCanvas doc={doc} editable name="Plan" undo={createUndo(doc)} onLive={() => {}} />)

  ex.props.onChange([el(2, 10)], { ...idle, selectedElementsAreBeingDragged: true })
  const remote = new Y.Doc()
  Y.applyUpdate(remote, Y.encodeStateAsUpdate(doc))
  remote.getMap<El>(ELEMENTS).set('x', el(5, 500))
  Y.applyUpdate(doc, Y.encodeStateAsUpdate(remote), 'remote')
  expect(ex.updateScene).not.toHaveBeenCalled()

  ex.props.onChange([el(3, 20)], idle) // drop: the newer remote value applies now
  expect(ex.updateScene).toHaveBeenCalledTimes(1)
  expect((ex.updateScene.mock.calls[0][0] as { elements: El[] }).elements[0].x).toBe(500)
})

// Two people add a shape at once: both get the same layer index. Excalidraw's restore re-indexes one locally and bumps
// its version; only collab writes index fixes (WB 7.1), so that local repair must never go out or become an undo step.
it('localIndexRepairIsNeverSent', () => {
  const doc = new Y.Doc()
  const undo = createUndo(doc)
  render(<BoardCanvas doc={doc} editable name="Plan" undo={undo} onLive={() => {}} />)
  ex.restore.mockImplementation((els) => (els as El[]).map((e) => (e.id === 'y' ? { ...e, index: 'a1', version: e.version + 1 } : e)))

  const remote = new Y.Doc()
  remote.getMap<El>(ELEMENTS).set('x', el(1, 0))
  remote.getMap<El>(ELEMENTS).set('y', { ...el(1, 0), id: 'y' })
  Y.applyUpdate(doc, Y.encodeStateAsUpdate(remote), 'remote')
  const shown = (ex.updateScene.mock.calls.at(-1)![0] as { elements: El[] }).elements
  expect(shown.find((e) => e.id === 'y')!.version).toBe(2)

  ex.props.onChange(shown, { ...idle, newElement: { id: 'z', type: 'rectangle' } }) // Excalidraw reports what it shows
  ex.props.onChange(shown, idle) // a gesture ends: everything new goes out now
  expect(doc.getMap<El>(ELEMENTS).get('y')!.version).toBe(1)
  expect(undo.canUndo()).toBe(false)
})

it('viewerLaserIsSent', () => { // WB 7.5: viewers may use the laser
  const doc = new Y.Doc()
  const awareness = new Awareness(doc)
  awareness.setLocalState({ user: { id: 'v', name: 'V', color: '' } })
  const { container } = render(<BoardCanvas doc={doc} editable={false} name="Plan" undo={createUndo(doc)} onLive={() => {}} awareness={awareness} />)

  fireEvent.click(screen.getByRole('button', { name: 'Laser pointer' }))
  fireEvent.pointerDown(container.querySelector('canvas')!)
  expect(awareness.getLocalState()).toMatchObject({ pointer: { x: 7, y: 8, tool: 'laser' }, button: 'down' })
  awareness.destroy()
})

const canvas = (editable = true) => {
  const doc = new Y.Doc()
  return render(<BoardCanvas doc={doc} editable={editable} name="Plan" undo={createUndo(doc)} onLive={() => {}} />)
}
const toolNames = () => within(screen.getByRole('toolbar', { name: 'Board tools' })).getAllByRole('button').map((b) => b.getAttribute('aria-label') ?? b.textContent)

it('toolbarFollowsTheSpecOrder', () => { // WB 7.5
  canvas()
  expect(toolNames()).toEqual(['Select', 'Hand', 'Pen', 'Eraser', 'Rectangle', 'Ellipse', 'Diamond', 'Arrow', 'Line', 'Text', 'Sticky note', 'Laser pointer', 'Sketch', 'Precise', 'Mermaid', 'Zoom to fit'])
  fireEvent.click(screen.getByRole('button', { name: 'Pen' }))
  expect(ex.setActiveTool).toHaveBeenCalledWith({ type: 'freedraw' })
})

it('viewerToolbarOnlyZooms', () => {
  canvas(false)
  expect(toolNames()).toEqual(['Zoom to fit'])
})

it('switchKeepsExistingElements', () => { // WB 7.5: only the defaults for new shapes change
  localStorage.setItem('kf.board.style', 'precise')
  canvas()
  expect(ex.props.initialData.appState).toMatchObject({ currentItemRoughness: 0, currentItemFontFamily: 6 })
  fireEvent.click(screen.getByRole('button', { name: 'Sketch' }))
  expect(ex.updateScene).toHaveBeenCalledTimes(1)
  const scene = ex.updateScene.mock.calls[0][0] as { elements?: unknown; appState: Record<string, unknown> }
  expect(scene.elements).toBeUndefined()
  expect(scene.appState).toMatchObject({ currentItemRoughness: 1, gridModeEnabled: false })
  expect(screen.getByRole('button', { name: 'Sketch' }).getAttribute('aria-pressed')).toBe('true')
  expect(localStorage.getItem('kf.board.style')).toBe('sketch')
})

it('stickyNoteIsAddedAndSelected', () => {
  canvas()
  fireEvent.click(screen.getByRole('button', { name: 'Sticky note' }))
  const scene = ex.updateScene.mock.calls[0][0] as { elements: { type: string }[]; appState: unknown }
  expect(scene.elements).toMatchObject([{ type: 'rectangle', backgroundColor: '#ffec99', fillStyle: 'solid' }])
  expect(scene.appState).toEqual({ selectedElementIds: { note: true } })
})

// Old server tombstones of lines, arrows and pen strokes had no points; Excalidraw's restore reads points.length on them.
it('remoteUpdateSkipsShapesWithoutPoints', () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  const doc = new Y.Doc()
  render(<BoardCanvas doc={doc} editable name="Plan" undo={createUndo(doc)} onLive={() => {}} />)
  ex.restore.mockImplementation((els) => (els as El[]).filter((e) => !['line', 'arrow', 'freedraw'].includes(e.type) || (e.points as unknown[]).length >= 2))

  const remote = new Y.Doc()
  const stub = { isDeleted: true, index: 'a1', updated: 1 }
  remote.getMap<El>(ELEMENTS).set('pen', { ...el(2, 0), ...stub, id: 'pen', type: 'freedraw' })
  remote.getMap<El>(ELEMENTS).set('arrow', { ...el(2, 0), ...stub, id: 'arrow', type: 'arrow' })
  remote.getMap<El>(ELEMENTS).set('x', el(1, 5))
  remote.getMap<El>(ELEMENTS).set('oval', { ...el(1, 9), id: 'oval', type: 'ellipse', index: 'a2' })
  Y.applyUpdate(doc, Y.encodeStateAsUpdate(remote), 'remote')
  remote.getMap<El>(ELEMENTS).set('x', el(2, 6))
  Y.applyUpdate(doc, Y.encodeStateAsUpdate(remote), 'remote')

  const shown = (ex.updateScene.mock.calls.at(-1)![0] as { elements: El[] }).elements
  expect(shown.map((e) => [e.id, e.x])).toEqual([['x', 6], ['oval', 9]])
  expect(warn.mock.calls.map((c) => c[1]).sort()).toEqual(['arrow', 'pen']) // once per element, not per update
  warn.mockRestore()
})
