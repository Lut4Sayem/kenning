import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import type { NodeDetail } from '../api/nodes'
import { continueBoard } from './continueBoard'
import SizeBar from './SizeBar'

const createNode = vi.hoisted(() => vi.fn(async () => ({ id: 'b2' })))
vi.mock('../api/nodes', () => ({ createNode }))
afterEach(cleanup)

it('continueKeepsParentAndAddsSuffix', async () => {
  await continueBoard({ id: 'b1', spaceId: 's1', parentId: 'p1', title: 'Plan' } as NodeDetail)
  expect(createNode).toHaveBeenCalledWith('s1', { parentId: 'p1', afterId: 'b1', title: 'Plan (2)', type: 'BOARD' })
})

it('nearAndFullWording', () => {
  const { rerender } = render(<SizeBar full={false} onContinue={() => {}} />)
  expect(screen.getByRole('alert').firstChild?.textContent).toBe('This board is almost full. Continue in a new board to keep drawing.')
  expect(screen.getByRole('button', { name: 'Continue in a new board' })).toBeTruthy()
  rerender(<SizeBar full />)
  expect(screen.getByRole('alert').textContent).toBe('This board is full. Continue in a new board.')
  expect(screen.queryByRole('button')).toBeNull()
})
