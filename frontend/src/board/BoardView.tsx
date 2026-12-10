// The board screen (`/app/b/:id`). Loaded lazily: only board routes pull in Excalidraw (BoardCanvas, lazier still).
import type { ExcalidrawImperativeAPI } from '@excalidraw/excalidraw/types'
import type { HocuspocusProvider } from '@hocuspocus/provider'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { lazy, Suspense, useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Navigate, useLocation, useNavigate, useParams } from 'react-router-dom'
import { ApiError } from '../api/client'
import { getNode, putPreview, type NodeDetail } from '../api/nodes'
import { getMe, getMySpaces } from '../api/spaces'
import { restoreVersion } from '../api/versions'
import { nodePath } from '../app/nodePath'
import { DetailsPanel, TopBar, useShellSlots } from '../app/ShellSlots'
import { openContent, RECOVERED_NOTICE, useAutosave, type Opened } from '../editor/autosave'
import { TOO_MANY, useCollab } from '../editor/collab'
import SaveIndicator, { ReadOnlyTag, SaveNotice } from '../editor/SaveIndicator'
import { useEndSessionOnLeave } from '../editor/session'
import { userColor } from '../editor/userColor'
import HistoryPanel, { type Viewing } from '../history/HistoryPanel'
import VersionBar from '../history/VersionBar'
import Breadcrumbs from '../page/Breadcrumbs'
import PageMenu from '../page/PageMenu'
import Presence from '../page/Presence'
import ps from '../page/Page.module.css'
import pr from '../page/Presence.module.css'
import Icon from '../ui/Icon'
import { toast } from '../ui/Toast'
import { useMedia } from '../ui/useMedia'
import { ScreenSkeleton } from '../ui/States'
import { ASSET_PATH } from './assetPath'
import { addBengaliToSvg, bengaliDataUrl, registerBengaliFallback } from './bangla'
import { createUndo, type BoardUndo } from './binding/undo'
import { continueBoard } from './continueBoard'
import FollowChip from './FollowChip'
import PenHint from './PenHint'
import SizeBar, { ContinuedChip } from './SizeBar'
import { useFollow } from './follow'
import { extractBoardText } from './extractBoardText'
import { ELEMENTS } from './format'
import { createPreviewJob } from './preview'
import s from './Board.module.css'

// Bengali fonts load with the canvas: Excalidraw measures text once, at first render
const BoardCanvas = lazy(() => Promise.all([import('./BoardCanvas'), registerBengaliFallback(ASSET_PATH)]).then(([m]) => m))

const BoardVersionPreview = lazy(() => import('../history/BoardVersionPreview'))

export const EMPTY_HINT = 'Draw with the pen, add shapes, or paste Mermaid code.'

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
  const navigate = useNavigate()
  const phone = useMedia('(max-width: 639.98px)')
  const { detailsOpen, setDetailsOpen } = useShellSlots()
  useEffect(() => () => setDetailsOpen(false), [setDetailsOpen])
  const [viewing, setViewing] = useState<Viewing | null>(null)
  const restore = useMutation({
    mutationFn: (id: string) => restoreVersion(id),
    onSuccess: async () => {
      setViewing(null)
      await qc.invalidateQueries({ queryKey: ['versions', node.id] })
      onReload() // the board comes back from the restored state
    },
  })
  const location = useLocation()
  // Back goes where the board was opened from: history, so that page's saved scroll comes back with it
  const goBack = () => {
    if ((location.state as { from?: string } | null)?.from) navigate(-1)
    else navigate(node.parentId ? nodePath(node.parentId, 'PAGE') : '/app')
  }
  const [continued, setContinued] = useState<{ id: string; title: string } | null>(null)
  const [continuing, setContinuing] = useState(false)
  const onContinue = async () => {
    setContinuing(true)
    try {
      const next = await continueBoard(node)
      collab.provider?.sendStateless(JSON.stringify({ type: 'continued', id: next.id, title: next.title }))
      void qc.invalidateQueries({ queryKey: ['tree', node.spaceId] })
      navigate(nodePath(next.id, 'BOARD'))
    } catch {
      toast("Couldn't create the new board. Try again.", 'error')
      setContinuing(false)
    }
  }

  useEffect(() => {
    // someone brought everyone to them, or continued the board in a new one (collab relays both only from editors)
    const p = collab.provider
    if (!p) return
    const onStateless = ({ payload }: { payload: string }) => {
      try {
        const m = JSON.parse(payload) as { type?: string; userId?: unknown; id?: unknown; title?: unknown }
        if (m.type === 'summon' && typeof m.userId === 'string' && m.userId !== user.id) follow(m.userId)
        if (m.type === 'continued' && typeof m.id === 'string' && typeof m.title === 'string') setContinued({ id: m.id, title: m.title })
      } catch {
        // not ours
      }
    }
    p.on('stateless', onStateless)
    return () => void p.off('stateless', onStateless)
  }, [collab.provider, follow, user.id])

  // thumbnail for page embeds: only editors upload; on hide and on leaving, else at most once a minute
  useEffect(() => {
    if (!editable || !api) return
    const job = createPreviewJob(
      async (scale) => {
        const { exportToSvg } = await import('@excalidraw/excalidraw')
        const state = api.getAppState()
        // the public export takes one object (the positional form is Excalidraw's internal one: it draws nothing here)
        const svg = await exportToSvg({
          elements: api.getSceneElements(),
          appState: { exportBackground: true, viewBackgroundColor: state.viewBackgroundColor, exportScale: scale, exportWithDarkMode: false },
          files: api.getFiles(),
          skipInliningFonts: scale < 1 ? true : undefined,
        })
        const font = scale === 1 ? await bengaliDataUrl(ASSET_PATH).catch(() => null) : null
        if (font) addBengaliToSvg(svg, font)
        return new XMLSerializer().serializeToString(svg)
      },
      (svg) => putPreview(node.id, svg),
    )
    doc.getMap(ELEMENTS).observeDeep(job.changed)
    const onHide = () => document.visibilityState === 'hidden' && void job.flush()
    document.addEventListener('visibilitychange', onHide)
    return () => {
      doc.getMap(ELEMENTS).unobserveDeep(job.changed)
      document.removeEventListener('visibilitychange', onHide)
      void job.flush()
    }
  }, [editable, api, doc, node.id])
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
  const notice = collab.problem === 'too-many' ? TOO_MANY : collab.problem === 'gone' ? collab.message : null
  return (
    <div data-bleed className={s.board} data-board data-ready={synced ? 'true' : 'false'} data-live={live ?? undefined}>
      <TopBar>
        <button type="button" className={`${ps.iconBtn} ${s.back}`} aria-label="Back" title="Back" onClick={goBack}><Icon name="arrow-left" size={18} /></button>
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
          <button type="button" className={ps.iconBtn} aria-label="Version history" title="Version history" aria-pressed={detailsOpen}
            onClick={() => { setViewing(null); setDetailsOpen(!detailsOpen) }}><Icon name="history" size={18} /></button>
          {editable && (phone
            ? <UndoMenu onUndo={() => undo?.undo()} onRedo={() => undo?.redo()} />
            : (
              <>
                <button type="button" className={ps.iconBtn} aria-label="Undo" title="Undo (Ctrl+Z)" onClick={() => undo?.undo()}><Icon name="undo" size={18} /></button>
                <button type="button" className={ps.iconBtn} aria-label="Redo" title="Redo (Ctrl+Shift+Z)" onClick={() => undo?.redo()}><Icon name="redo" size={18} /></button>
              </>
            ))}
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
      {(collab.problem === 'too-large' || collab.nearLimit) && (
        <SizeBar full={collab.problem === 'too-large'} onContinue={canEdit ? onContinue : undefined} busy={continuing} />
      )}
      {saveNotice && <SaveNotice onDismiss={onDismiss}>{saveNotice}</SaveNotice>}
      {save.state === 'failed' && save.message && <SaveNotice>{save.message}</SaveNotice>}
      {undo && (
        <Suspense fallback={<ScreenSkeleton label="Loading board" />}>
          <BoardCanvas doc={doc} editable={editable} name={node.title || 'Untitled'} undo={undo} onLive={setLive} awareness={awareness} onApi={setApi}>
            {following && <FollowChip name={following.name} onStop={stop} />}
            {continued && !following && <ContinuedChip id={continued.id} title={continued.title} onClose={() => setContinued(null)} />}
          </BoardCanvas>
        </Suspense>
      )}
      {viewing && (
        <div className={s.versionView}>
          <VersionBar viewing={viewing} onBack={() => setViewing(null)} />
          <Suspense fallback={<ScreenSkeleton label="Loading version" />}><BoardVersionPreview state={viewing.state} /></Suspense>
        </div>
      )}
      {detailsOpen && (
        <DetailsPanel>
          <HistoryPanel nodeId={node.id} canEdit={canEdit} board viewing={viewing} onView={setViewing} getCurrentState={() => ''}
            restoring={restore.isPending} restoreError={restore.error?.message ?? ''} onRestore={(id) => restore.mutate(id)}
            onClose={() => { setViewing(null); setDetailsOpen(false) }} />
        </DetailsPanel>
      )}
      {api && editable && <PenHint api={api} />}
      {live === '' && <p className={s.hint}>{EMPTY_HINT}</p>}
    </div>
  )
}

/** Phones: Undo and Redo share one ⋯ so the crumb keeps its room. */
function UndoMenu({ onUndo, onRedo }: { onUndo: () => void; onRedo: () => void }) {
  const [open, setOpen] = useState(false)
  const pick = (f: () => void) => () => { setOpen(false); f() }
  return (
    <span className={s.more}>
      <button type="button" className={ps.iconBtn} aria-label="More board tools" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}><Icon name="more" size={18} /></button>
      {open && (
        <div className={s.moreList} role="menu" aria-label="More board tools">
          <button type="button" role="menuitem" onClick={pick(onUndo)}>Undo</button>
          <button type="button" role="menuitem" onClick={pick(onRedo)}>Redo</button>
        </div>
      )}
    </span>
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
