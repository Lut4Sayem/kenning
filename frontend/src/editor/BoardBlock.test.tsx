import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../api/client'
import { getNode, updateNode, type NodeDetail } from '../api/nodes'
import { BoardCard } from './BoardBlock'

vi.mock('../api/nodes', () => ({ getNode: vi.fn(), updateNode: vi.fn() }))
afterEach(cleanup)

const board = (title: string, access: NodeDetail['access'] = 'VIEW') => ({ id: 'b1', spaceId: 's1', title, status: 'ACTIVE', access }) as NodeDetail

function show() {
  const qc = new QueryClient()
  render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <BoardCard boardId="b1" />
      </MemoryRouter>
    </QueryClientProvider>,
  )
  return qc
}

describe('board block', () => {
  it('showsPreview', async () => {
    vi.mocked(getNode).mockResolvedValue(board('Plan'))
    show()
    const img = await screen.findByRole('img', { name: 'Preview of Plan' })
    expect(img.getAttribute('src')).toBe('/api/nodes/b1/preview')
    expect(screen.getByRole('button', { name: 'Open' })).toBeTruthy()
  })

  it('showsCurrentTitle', async () => {
    vi.mocked(getNode).mockResolvedValue(board('Plan'))
    const qc = show()
    await screen.findByText('Plan')
    // a rename anywhere (sidebar, board screen) updates the shared query: the page itself is not edited
    qc.setQueryData(['node', 'b1'], board('Sprint map'))
    expect(await screen.findByText('Sprint map')).toBeTruthy()
    expect(screen.queryByText('Plan')).toBeNull()
  })

  it('noAccessMessage', async () => {
    vi.mocked(getNode).mockRejectedValue(new ApiError(403, 'Forbidden'))
    show()
    expect(await screen.findByText("You don't have access to this board.")).toBeTruthy()
    expect(screen.queryByRole('img')).toBeNull()
  })

  it('deletedMessage', async () => {
    vi.mocked(getNode).mockRejectedValue(new ApiError(404, 'Not found'))
    show()
    expect(await screen.findByText('This board was deleted.')).toBeTruthy()
  })

  it('renamesBoardInPlace', async () => {
    vi.mocked(getNode).mockResolvedValue(board('Plan', 'EDIT'))
    vi.mocked(updateNode).mockResolvedValue(board('Sprint map', 'EDIT'))
    show()
    fireEvent.click(await screen.findByRole('button', { name: 'Plan' }))
    const field = screen.getByRole('textbox', { name: 'Board name' })
    fireEvent.change(field, { target: { value: '  Sprint map ' } })
    fireEvent.keyDown(field, { key: 'Enter' })
    expect(await screen.findByRole('button', { name: 'Sprint map' })).toBeTruthy()
    expect(updateNode).toHaveBeenCalledWith('b1', { title: 'Sprint map' })
  })

  it('viewerCannotRename', async () => {
    vi.mocked(getNode).mockResolvedValue(board('Plan'))
    show()
    await screen.findByText('Plan')
    expect(screen.queryByRole('button', { name: 'Plan' })).toBeNull()
  })
})
