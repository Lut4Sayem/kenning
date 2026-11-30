import { Link } from 'react-router-dom'
import { nodePath } from '../app/nodePath'
import s from './Board.module.css'

// WB 7.9, verbatim
export const BOARD_NEAR = 'This board is almost full. Continue in a new board to keep drawing.'
export const BOARD_FULL = 'This board is full. Continue in a new board.'

/** Size warning (90 %) or cap (read-only); the button only for editors, who can make the next board. */
export default function SizeBar({ full, onContinue, busy }: { full: boolean; onContinue?: () => void; busy?: boolean }) {
  return (
    <p role="alert" className={`${s.notice} ${s.size}`}>
      {full ? BOARD_FULL : BOARD_NEAR}
      {onContinue && <button type="button" onClick={onContinue} disabled={busy}>Continue in a new board</button>}
    </p>
  )
}

/** Someone in this board continued it in a new one. */
export function ContinuedChip({ id, title, onClose }: { id: string; title: string; onClose: () => void }) {
  return (
    <p className={s.follow} role="status">
      Continued in <Link to={nodePath(id, 'BOARD')}>{title}</Link> · <button type="button" onClick={onClose} aria-label="Dismiss">Close</button>
    </p>
  )
}
