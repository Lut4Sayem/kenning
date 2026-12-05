import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../api/client'
import { getNode, type NodeDetail } from '../api/nodes'
import { BoardCard } from './BoardBlock'

vi.mock('../api/nodes', () => ({ getNode: vi.fn() }))
afterEach(cleanup)

const board = (title: string) => ({ id: 'b1', title, status: 'ACTIVE' }) as NodeDetail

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
})
