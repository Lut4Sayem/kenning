import { createReactBlockSpec } from '@blocknote/react'

/** A board shown in a page. Only the id is stored: the title always comes from the board itself. */
export const boardBlock = createReactBlockSpec(
  { type: 'board', propSchema: { boardId: { default: '' } }, content: 'none' },
  { render: () => <div className="kf-board-block" contentEditable={false} /> },
)
