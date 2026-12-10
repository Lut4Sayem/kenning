// Nothing from src/board here: a page with a board block must never load the Excalidraw chunk.
import { createReactBlockSpec } from '@blocknote/react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { ApiError } from '../api/client'
import { getNode, updateNode } from '../api/nodes'
import { NameInput } from '../tree/SpaceName'

const PROBLEM: Record<number, string> = { 403: "You don't have access to this board.", 404: 'This board was deleted.' }

/** Saved on the page's own history entry, so Back from the board lands on the same spot. */
export type PageReturnState = { scrollTop?: number }

/** Preview + the board's current title (shared ['node', id] query, so a rename shows at once) + Open. */
export function BoardCard({ boardId }: { boardId: string }) {
  const node = useQuery({ queryKey: ['node', boardId], queryFn: () => getNode(boardId), retry: false, enabled: !!boardId })
  const [noPreview, setNoPreview] = useState(false)
  const [renaming, setRenaming] = useState(false)
  const qc = useQueryClient()
  const navigate = useNavigate()
  const location = useLocation()

  if (!boardId) return <div className="kf-board-block kf-board-note" contentEditable={false}>Creating board…</div>
  const status = node.error instanceof ApiError ? node.error.status : 0
  const problem = PROBLEM[status] ?? (node.data?.status === 'TRASHED' ? PROBLEM[404] : node.isError ? 'This board could not be loaded.' : null)
  if (problem) return <div className="kf-board-block kf-board-note" contentEditable={false} role="status">{problem}</div>

  const open = () => {
    const scrollTop = document.getElementById('main')?.scrollTop ?? 0
    navigate(location, { replace: true, state: { ...(location.state as object | null), scrollTop } satisfies PageReturnState })
    navigate(`/b/${boardId}`, { state: { from: location.pathname } })
  }
  const title = node.data?.title ?? ''
  const label = title || (node.isPending ? '' : 'Untitled board')
  // Same rules as the sidebar's Rename: the server renames the board, and the pages that embed it follow.
  const rename = async (v: string) => {
    const updated = await updateNode(boardId, { title: v.trim() })
    qc.setQueryData(['node', boardId], updated)
    await qc.invalidateQueries({ queryKey: ['tree', updated.spaceId] })
  }
  return (
    <div className="kf-board-block" contentEditable={false}>
      {noPreview ? (
        <div className="kf-board-preview kf-board-empty" aria-hidden="true" />
      ) : (
        <img className="kf-board-preview" src={`/api/nodes/${boardId}/preview`} alt={title ? `Preview of ${title}` : ''} onError={() => setNoPreview(true)} />
      )}
      <div className="kf-board-bar">
        {renaming ? (
          <NameInput label="Board name" name={title} save={rename} className="kf-board-rename" errorClass="kf-board-error" onDone={() => setRenaming(false)} />
        ) : node.data?.access === 'EDIT' ? (
          <button type="button" className="kf-board-title" title="Rename board" onClick={() => setRenaming(true)}>{label}</button>
        ) : (
          <strong className="kf-board-title">{label}</strong>
        )}
        <button type="button" onClick={open}>
          Open
        </button>
      </div>
    </div>
  )
}

/** A board shown in a page. Only the id is stored: the title always comes from the board itself. */
export const boardBlock = createReactBlockSpec(
  { type: 'board', propSchema: { boardId: { default: '' } }, content: 'none' },
  { render: ({ block }) => <BoardCard boardId={block.props.boardId} /> },
)
