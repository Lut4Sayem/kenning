import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { StrictMode } from 'react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, expect, it, vi } from 'vitest'
import * as Y from 'yjs'
import { toBase64, fromBase64 } from '../editor/base64'
import type { Pending } from '../editor/pendingStore'
import type { BoardUndo } from './binding/undo'
import { LOCAL } from './binding/undo'
import { SlotsContext } from '../app/ShellSlots'
import BoardView, { EMPTY_HINT } from './BoardView'
import { ELEMENTS, EMPTY_BOARD_STATE } from './format'

const canvas = vi.hoisted(() => ({ doc: null as Y.Doc | null, undo: null as BoardUndo | null, onLive: null as ((t: string) => void) | null }))
vi.mock('./BoardCanvas', () => ({
  default: (p: { doc: Y.Doc; undo: BoardUndo; onLive: (t: string) => void }) => {
    canvas.doc = p.doc
    canvas.onLive = p.onLive
    canvas.undo = p.undo
    return <p>canvas</p>
  },
}))
const access = vi.hoisted(() => ({ value: 'VIEW' }))
vi.mock('../api/nodes', () => ({
  getNode: async () => ({
    id: 'b1', spaceId: 's1', parentId: null, title: 'Plan', icon: null, tags: [], type: 'BOARD', publishState: 'PUBLISHED', locked: false,
    lockedBy: null, status: 'ACTIVE', access: access.value, canManage: false, breadcrumbs: [], createdBy: null, updatedBy: null, contentUpdatedAt: '',
  }),
}))
const server = vi.hoisted(() => ({ state: '', epoch: 0, saveRecovered: vi.fn(async () => ({})) }))
vi.mock('../api/content', () => ({
  getContent: async () => ({ format: 'YJS_BOARD_V1', state: server.state, revision: 0, contentEpoch: server.epoch }),
  saveRecovered: server.saveRecovered,
}))
vi.mock('../api/versions', () => ({ endSession: () => {} }))
vi.mock('../api/spaces', () => ({ getMe: async () => ({ id: 'u1', fullName: 'Ann', email: 'a@x.test' }), getMySpaces: async () => [] }))
const collab = vi.hoisted(() => ({ provider: null as unknown }))
vi.mock('../editor/collab', () => ({
  TOO_MANY: 'busy',
  useCollab: () => ({ provider: collab.provider, access: access.value, problem: null, message: null, nearLimit: false }),
}))
// In-memory stand-in for IndexedDB.
const idb = vi.hoisted(() => ({ slots: {} as Record<string, unknown> }))
vi.mock('../editor/pendingStore', () => ({
  pendingFor: () => ({
    key: 'kf.pending.u1.b1',
    put: async (slot: string, p: unknown) => {
      idb.slots = { ...idb.slots, [slot]: p }
      return true
    },
    all: async () => idb.slots,
    clear: async (slot: string) => {
      const rest = { ...idb.slots }
      delete rest[slot]
      idb.slots = rest
    },
    quarantine: async () => {},
  }),
}))

afterEach(() => {
  cleanup()
  collab.provider = null
  access.value = 'VIEW'
  Object.assign(server, { state: '', epoch: 0 })
  server.saveRecovered.mockClear()
  idb.slots = {}
})

const renderBoard = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={['/b/b1']}>
        <Routes><Route path="/b/:nodeId" element={<BoardView />} /></Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )

const textEl = (text: string) => ({ id: 't', type: 'text', text, version: 1, versionNonce: 1 })

it('boardWritesLocalCopyOnUpdate', async () => { // RT 7.4: every local change is kept on the device, tagged as a board copy
  access.value = 'EDIT'
  renderBoard()
  await screen.findByText('canvas')
  await waitFor(() => expect(canvas.undo).not.toBeNull())
  act(() => canvas.doc!.transact(() => canvas.doc!.getMap(ELEMENTS).set('t', textEl('hello')), LOCAL))
  await waitFor(() => expect(Object.values(idb.slots)).toHaveLength(1))
  const copy = Object.values(idb.slots)[0] as Pending
  expect(copy).toMatchObject({ board: true, epoch: 0, text: 'hello' })
  const kept = new Y.Doc()
  Y.applyUpdate(kept, fromBase64(copy.state))
  expect(kept.getMap(ELEMENTS).get('t')).toMatchObject({ text: 'hello' })
})

it('olderEpochCopyGoesToRecovered', async () => { // restored while offline (D6): the old copy becomes a private version, never merged
  access.value = 'EDIT'
  const old = new Y.Doc()
  Y.applyUpdate(old, fromBase64(EMPTY_BOARD_STATE))
  old.getMap(ELEMENTS).set('t', textEl('offline work'))
  idb.slots = { old: { state: toBase64(Y.encodeStateAsUpdate(old)), text: 'offline work', baseRevision: 0, epoch: 0, at: 1, board: true } satisfies Pending }
  server.epoch = 1
  renderBoard()
  await waitFor(() => expect(server.saveRecovered).toHaveBeenCalled(), { timeout: 3000 })
  expect(server.saveRecovered.mock.calls[0]).toEqual(['b1', expect.objectContaining({ baseEpoch: 0, text: 'offline work' })])
  expect(await screen.findByText(/kept as a private version/)).toBeTruthy()
  // reloaded from the server state: the old shape is not in the board
  await waitFor(() => expect(Object.keys(idb.slots)).toHaveLength(0))
  await waitFor(() => expect(canvas.doc!.getMap(ELEMENTS).has('t')).toBe(false))
})

it('undoSurvivesStrictModeRemount', async () => { // dev runs effects twice: the history must still record
  render(
    <StrictMode>
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter initialEntries={['/b/b1']}>
          <Routes><Route path="/b/:nodeId" element={<BoardView />} /></Routes>
        </MemoryRouter>
      </QueryClientProvider>
    </StrictMode>,
  )
  await screen.findByText('canvas')
  await waitFor(() => expect(canvas.undo).not.toBeNull())
  canvas.doc!.transact(() => canvas.doc!.getMap(ELEMENTS).set('x', { id: 'x', version: 1, versionNonce: 1 }), LOCAL)
  expect(canvas.undo!.canUndo()).toBe(true)
})

it('emptyHintWaitsForTheLoadedBoard', async () => { // no flash while a board with shapes loads
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={['/b/b1']}>
        <Routes><Route path="/b/:nodeId" element={<BoardView />} /></Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
  await screen.findByText('canvas')
  expect(screen.queryByText(EMPTY_HINT)).toBeNull()
  act(() => canvas.onLive!('rectangle'))
  expect(screen.queryByText(EMPTY_HINT)).toBeNull()
  act(() => canvas.onLive!(''))
  expect(screen.getByText(EMPTY_HINT)).toBeTruthy()
})

it('readyOnlyOnceSynced', async () => { // tests draw after data-ready: before the sync, the other tab can't see it yet
  const on = new Map<string, () => void>()
  const provider = {
    isSynced: false,
    hasUnsyncedChanges: false,
    configuration: { websocketProvider: { status: 'connected' } },
    on: (e: string, f: () => void) => on.set(e, f),
    off: (e: string) => on.delete(e),
  }
  collab.provider = provider
  const { container } = render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={['/b/b1']}>
        <Routes><Route path="/b/:nodeId" element={<BoardView />} /></Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
  await screen.findByText('canvas')
  const board = container.querySelector('[data-board]')!
  expect(board.getAttribute('data-ready')).toBe('false')
  provider.isSynced = true
  act(() => on.get('synced')!())
  expect(board.getAttribute('data-ready')).toBe('true')
  provider.isSynced = false
  act(() => on.get('close')!())
  expect(board.getAttribute('data-ready')).toBe('false')
})

const phone = (on: boolean) => {
  window.matchMedia = ((query: string) => ({ matches: on && query.includes('max-width: 639'), addEventListener: () => {}, removeEventListener: () => {} })) as unknown as typeof window.matchMedia
}

const topbar = document.body.appendChild(document.createElement('div')) // the shell's top bar slot
const openedAt = (entries: Parameters<typeof MemoryRouter>[0]['initialEntries'], index: number) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <SlotsContext.Provider value={{ topbar, details: null, detailsOpen: false, setDetailsOpen: () => {} }}>
        <MemoryRouter initialEntries={entries} initialIndex={index}>
          <Routes>
            <Route path="/b/:nodeId" element={<BoardView />} />
            <Route path="/p/:id" element={<p>the page</p>} />
            <Route path="/app" element={<p>home</p>} />
          </Routes>
        </MemoryRouter>
      </SlotsContext.Provider>
    </QueryClientProvider>,
  )

it('topBarCollapsesBelow640', async () => { // undo/redo share one ⋯ on phones; both stay one tap away
  access.value = 'EDIT'
  phone(true)
  try {
    openedAt(['/b/b1'], 0)
    await screen.findByText('canvas')
    fireEvent.click(await screen.findByRole('button', { name: 'More board tools' }))
    expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull()
    expect(screen.getByRole('menuitem', { name: 'Undo' })).toBeTruthy()
    expect(screen.getByRole('menuitem', { name: 'Redo' })).toBeTruthy()
  } finally {
    // @ts-expect-error jsdom has none: the other tests run without it
    delete window.matchMedia
  }
  cleanup()
  openedAt(['/b/b1'], 0)
  expect(await screen.findByRole('button', { name: 'Undo' })).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'More board tools' })).toBeNull()
})

it('boardBackReturnsToFrom', async () => { // history back, so the page's saved scroll comes with it; no `from`: home
  openedAt(['/p/x', { pathname: '/b/b1', state: { from: '/p/x' } }], 1)
  fireEvent.click(await screen.findByRole('button', { name: 'Back' }))
  expect(await screen.findByText('the page')).toBeTruthy()
  cleanup()
  openedAt(['/b/b1'], 0)
  fireEvent.click(await screen.findByRole('button', { name: 'Back' }))
  expect(await screen.findByText('home')).toBeTruthy()
})
