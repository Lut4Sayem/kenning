// The board screen (`/app/b/:id`). Loaded lazily: only board routes pull in Excalidraw (BoardCanvas, lazier still).
import type { ExcalidrawImperativeAPI } from '@excalidraw/excalidraw/types'
import type { HocuspocusProvider } from '@hocuspocus/provider'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { lazy, Suspense, useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Navigate, useParams } from 'react-router-dom'
import { ApiError } from '../api/client'
import { getNode, type NodeDetail } from '../api/nodes'
import { getMe, getMySpaces } from '../api/spaces'
import { nodePath } from '../app/nodePath'
import { TopBar } from '../app/ShellSlots'
import { openContent, RECOVERED_NOTICE, useAutosave, type Opened } from '../editor/autosave'
import { TOO_MANY, useCollab } from '../editor/collab'
import SaveIndicator, { ReadOnlyTag, SaveNotice } from '../editor/SaveIndicator'
import { useEndSessionOnLeave } from '../editor/session'
import { userColor } from '../editor/userColor'
import Breadcrumbs from '../page/Breadcrumbs'
import PageMenu from '../page/PageMenu'
import Presence from '../page/Presence'
import ps from '../page/Page.module.css'
import pr from '../page/Presence.module.css'
import Icon from '../ui/Icon'
import { ScreenSkeleton } from '../ui/States'
import { createUndo, type BoardUndo } from './binding/undo'
import FollowChip from './FollowChip'
import { useFollow } from './follow'
import { extractBoardText } from './extractBoardText'
import { ELEMENTS } from './format'
import s from './Board.module.css'

const BoardCanvas = lazy(() => import('./BoardCanvas'))

export const EMPTY_HINT = 'Draw with the pen, add shapes, or paste Mermaid code.'
const TOO_LARGE_BOARD = 'This board is full. Continue in a new board.' // WB 7.9 (the action comes with Task 5.2)

export default function BoardView() {
  const { nodeId = '' } = useParams()
  const node = useQuery({ queryKey: ['node', nodeId], queryFn: () => getNode(nodeId), retry: false })
  const me = useQuery({ queryKey: ['me'], queryFn: getMe })

  if (node.error) return <Failed error={node.error} />
  if (!node.data || !me.data) return <ScreenSkeleton label="Loading board" />
  if (node.data.type !== 'BOARD') return <Navigate to={nodePath(node.data.id, node.data.type)} replace />
  return <BoardContent key={nodeId} node={node.data} user={{ id: me.data.id, name: me.data.fullName || me.data.email.split('@')[0] }} />
}

function Failed({ error }: { error: unknown }) {
  const code = error instanceof ApiError ? error.status : 0
  return (
    <div className={ps.state}>
      <p role="alert">{code === 403 ? "You don't have access to this board." : code === 404 || code === 410 ? 'This board was deleted.' : 'Could not load this board.'}</p>
    </div>
  )
}

/** Opens the board together with copies this user left on the device: same epoch merged in, older kept privately (as pages). */
function BoardContent({ node, user }: { node: NodeDetail; user: { id: string; name: string } }) {
  const canEdit = node.access === 'EDIT'
  const [opened, setOpened] = useState<Opened>()
  const [failed, setFailed] = useState<{ error: unknown }>()
  const [reloads, setReloads] = useState(0)
  const [notice, setNotice] = useState('')
  useEffect(() => {
    let live = true
    setOpened(undefined)
    setFailed(undefined)
    openContent(node.id, canEdit, user.id, true).then(
      (o) => (live ? setOpened(o) : o.release()), // nobody will use it: its slot must not look alive
      (error: unknown) => live && setFailed({ error }),
    )
    return () => {
      live = false
    }
  }, [node.id, canEdit, user.id, reloads])
  useEffect(() => {
    // offline with no copy on this device: try again once the connection is back
    if (!failed) return
    const retry = () => setReloads((r) => r + 1)
    window.addEventListener('online', retry)
    return () => window.removeEventListener('online', retry)
  }, [failed])

  if (failed) return <Failed error={failed.error} />
  if (!opened) return <ScreenSkeleton label="Loading board" />
  return (
    <LiveBoard key={opened.slot} node={node} opened={opened} user={user} notice={notice} onDismiss={() => setNotice('')}
      onReload={() => setReloads((r) => r + 1)}
      onRecovered={() => {
        setNotice(RECOVERED_NOTICE)
        setReloads((r) => r + 1)
      }} />
  )
}

function LiveBoard({ node, opened, user, notice: saveNotice, onDismiss, onReload, onRecovered }: {
  node: NodeDetail
  opened: Opened
  user: { id: string; name: string }
  notice: string
  onDismiss: () => void
  onReload: () => void
  onRecovered: () => void
}) {
  const qc = useQueryClient()
  const spaces = useQuery({ queryKey: ['spaces'], queryFn: getMySpaces })
  const doc = opened.ydoc
  // Made in an effect, not a memo: React's dev double mount would otherwise leave a destroyed history in use.
  const [undo, setUndo] = useState<BoardUndo | null>(null)
  useEffect(() => {
    const u = createUndo(doc)
    setUndo(u)
    return () => u.destroy()
  }, [doc])

  const canEdit = node.access === 'EDIT'
  // a copy from before a restore never joins the live board: it is kept privately, then the board reloads
  const collab = useCollab(node.id, doc, user.id, !opened.recover, opened.epoch)
  const editable = canEdit && collab.access !== 'VIEW' && !collab.problem && undo !== null
  useEndSessionOnLeave(node.id, canEdit)
  const save = useAutosave(node.id, opened, () => extractBoardText([...doc.getMap(ELEMENTS).values()]), canEdit, collab.provider)
  const unsaved = save.state !== 'saved' && save.state !== 'recovered'
  const synced = useSynced(collab.provider)
  const [live, setLive] = useState<string | null>(null) // null until the canvas has shown the loaded board
  const [head, setHead] = useState<HTMLElement | null>(null)
  const [api, setApi] = useState<ExcalidrawImperativeAPI | null>(null)
  const awareness = collab.provider?.awareness
  const { following, follow, stop } = useFollow(api, awareness)
  const canSummon = node.access === 'EDIT' && collab.access !== 'VIEW'

  useEffect(() => {
    // someone brought everyone to them (collab relays it only from editors, with the sender as authenticated)
    const p = collab.provider
    if (!p) return
    const onStateless = ({ payload }: { payload: string }) => {
      try {
        const m = JSON.parse(payload) as { type?: string; userId?: unknown }
        if (m.type === 'summon' && typeof m.userId === 'string' && m.userId !== user.id) follow(m.userId)
      } catch {
        // not ours
      }
    }
    p.on('stateless', onStateless)
    return () => void p.off('stateless', onStateless)
  }, [collab.provider, follow, user.id])

  useEffect(() => {
    collab.provider?.awareness?.setLocalStateField('user', { id: user.id, name: user.name, color: userColor(user.id) })
  }, [collab.provider, user.id, user.name])
  useEffect(() => {
    // restored since it was opened (D6): unconfirmed edits become a private version first ('recovered'), else reload now
    if (collab.problem === 'restored' && save.restored()) onReload()
    // gone: the node query says why
    if (collab.problem === 'gone') void qc.invalidateQueries({ queryKey: ['node', node.id] })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [collab.problem])
  useEffect(() => {
    if (save.state === 'recovered') onRecovered()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [save.state])

  const space = spaces.data?.find((x) => x.id === node.spaceId)
  const notice = collab.problem === 'too-many' ? TOO_MANY : collab.problem === 'too-large' ? TOO_LARGE_BOARD : collab.problem === 'gone' ? collab.message : null
  return (
    <div data-bleed className={s.board} data-board data-ready={synced ? 'true' : 'false'} data-live={live ?? undefined}>
      <TopBar>
        <Breadcrumbs
          team={space?.teamId && space.teamName ? { id: space.teamId, name: space.teamName } : null}
          spaceName={space?.name}
          crumbs={node.breadcrumbs}
          current={node.title}
          colour={node.color ?? 'gray'}
        />
        <span className={ps.actions}>
          <span ref={setHead} />
          {node.access === 'VIEW' && <ReadOnlyTag label="View only" />}
          {editable && (
            <>
              <button type="button" className={ps.iconBtn} aria-label="Undo" title="Undo (Ctrl+Z)" onClick={() => undo?.undo()}><Icon name="undo" /></button>
              <button type="button" className={ps.iconBtn} aria-label="Redo" title="Redo (Ctrl+Shift+Z)" onClick={() => undo?.redo()}><Icon name="redo" /></button>
            </>
          )}
          {node.access === 'EDIT' && <PageMenu node={node} unsaved={unsaved} label="Board actions" />}
        </span>
      </TopBar>
      {head && (editable || save.state === 'failed') && createPortal(<SaveIndicator state={save.state} local={save.local} />, head)}
      {head && awareness && createPortal(
        <Presence awareness={awareness} selfId={user.id} where="board" menu={(p, close) => (
          <>
            <button type="button" role="menuitem" className={pr.menuItem} onClick={() => { close(); follow(p.userId) }}>Follow</button>
            {canSummon && (
              <button type="button" role="menuitem" className={pr.menuItem}
                onClick={() => { close(); collab.provider?.sendStateless(JSON.stringify({ type: 'summon' })) }}>Bring everyone to me</button>
            )}
          </>
        )} />,
        head,
      )}
      {notice && <p role="alert" className={s.notice}>{notice}</p>}
      {saveNotice && <SaveNotice onDismiss={onDismiss}>{saveNotice}</SaveNotice>}
      {save.state === 'failed' && save.message && <SaveNotice>{save.message}</SaveNotice>}
      {undo && (
        <Suspense fallback={<ScreenSkeleton label="Loading board" />}>
          <BoardCanvas doc={doc} editable={editable} name={node.title || 'Untitled'} undo={undo} onLive={setLive} awareness={awareness} onApi={setApi}>
            {following && <FollowChip name={following.name} onStop={stop} />}
          </BoardCanvas>
        </Suspense>
      )}
      {live === '' && <p className={s.hint}>{EMPTY_HINT}</p>}
    </div>
  )
}

/** True while this tab is in the live session: authenticated and caught up with the service (data-ready, for tests). */
function useSynced(provider: HocuspocusProvider | null | undefined): boolean {
  const [synced, setSynced] = useState(false)
  useEffect(() => {
    if (!provider) return
    const update = () => setSynced(provider.isSynced)
    update()
    provider.on('synced', update) // fires only when it becomes true
    provider.on('close', update) // the connection dropped: not synced until it syncs again
    return () => {
      provider.off('synced', update)
      provider.off('close', update)
    }
  }, [provider])
  return synced
}
