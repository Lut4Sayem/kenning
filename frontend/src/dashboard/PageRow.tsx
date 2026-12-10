import { Link } from 'react-router-dom'
import { nodePath } from '../app/nodePath'
import Avatar from '../ui/Avatar'
import Icon from '../ui/Icon'
import { dotColour } from '../ui/pageColour'
import Time from '../ui/timeAgo'
import s from './Home.module.css'

export interface PageRowProps {
  id: string
  /** Boards open their own screen. */
  type?: 'PAGE' | 'BOARD' | null
  title: string
  /** Page colour, null = gray (QA-47). */
  color?: string | null
  location: string
  /** null: no pill. */
  status: 'DRAFT' | 'PUBLISHED' | null
  /** Who to show (the draft list shows me, the team list the last editor); omit for none. */
  avatar?: { name: string; me?: boolean }
  when: string | null
}

/** Stitch list row (Recent, Your drafts): kind tile, title-md title over the location, then status, avatar and a mono time. */
export default function PageRow({ id, type, title, color, location, status, avatar, when }: PageRowProps) {
  return (
    <li>
      <Link to={nodePath(id, type)} className={s.row}>
        <KindTile type={type} color={color} />
        <span className={s.rowText}>
          <span className={s.rowTitle} title={title || 'Untitled'}>{title || 'Untitled'}</span>
          <span className={s.rowLoc}>{location}</span>
        </span>
        <span className={s.rowEnd}>
          {status && <StatusPill status={status} />}
          {avatar && <span className={s.rowAvatar}><Avatar name={avatar.name} me={avatar.me} /></span>}
          <Time className={s.when} iso={when} />
        </span>
      </Link>
    </li>
  )
}

/** 32px tile with the page or board symbol; a page colour (QA-47) tints it, none keeps the Stitch look. */
export function KindTile({ type, color }: { type?: 'PAGE' | 'BOARD' | null; color?: string | null }) {
  const board = type === 'BOARD'
  return (
    <span className={`${s.tile} ${board ? s.board : ''}`} style={color ? ({ '--c': dotColour(color) } as React.CSSProperties) : undefined} aria-hidden="true">
      <Icon name={board ? 'presentation' : 'file'} size={18} />
    </span>
  )
}

export function StatusPill({ status }: { status: 'DRAFT' | 'PUBLISHED' }) {
  return <span className={`${s.pill} ${status === 'PUBLISHED' ? s.published : ''}`}>{status === 'PUBLISHED' ? 'Published' : 'Draft'}</span>
}

export function SkeletonRows({ n }: { n: number }) {
  return <ul className={s.list} aria-hidden="true">{Array.from({ length: n }, (_, i) => <li key={i}><span className={`${s.skel} ${s.skelRow}`} /></li>)}</ul>
}
