import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import Icon, { type IconName } from './Icon'
import s from './States.module.css'

/** Placeholder for a screen whose code or data is still on its way: a title bar and a few rows, no spinner. */
export function ScreenSkeleton({ rows = 5, label = 'Loading' }: { rows?: number; label?: string }) {
  return (
    <div className={s.wrap} aria-busy="true" aria-label={label} role="status">
      <span className={`${s.skel} ${s.tile}`} />
      <span className={`${s.skel} ${s.title}`} />
      {Array.from({ length: rows }, (_, i) => <span key={i} className={`${s.skel} ${s.row}`} />)}
    </div>
  )
}

/** A whole-screen empty or error state (Stitch 13, 22a): an icon tile, what happened, one line on what to do, one action. */
export function ScreenMessage({ title, children, action, alert, icon = alert ? 'warning' : 'info', badge }: { title: string; children?: ReactNode; action?: ReactNode; alert?: boolean; icon?: IconName; badge?: string }) {
  return (
    <div className={s.message} role={alert ? 'alert' : undefined}>
      <span className={s.icon} aria-hidden="true"><Icon name={icon} size={24} /></span>
      {badge && <span className={s.badge}>{badge}</span>}
      <h1>{title}</h1>
      {children && <p>{children}</p>}
      {action && <div className={s.actions}>{action}</div>}
    </div>
  )
}

export const ActionLink = ({ to, children, primary, icon }: { to: string; children: ReactNode; primary?: boolean; icon?: IconName }) => (
  <Link to={to} className={`${s.action} ${primary ? s.primary : ''}`}>{icon && <Icon name={icon} size={18} />}{children}</Link>
)
export const ActionButton = ({ onClick, children }: { onClick: () => void; children: ReactNode }) => (
  <button type="button" className={s.action} onClick={onClick}>{children}</button>
)

export function NotFound() {
  return (
    <ScreenMessage title="This page doesn’t exist" icon="not-found" badge="ERROR 404"
      action={<><ActionLink to="/" primary icon="home">Go to Home</ActionLink><ActionLink to="/search" icon="search">Search</ActionLink></>}>
      The link may be old, or the page was moved.
    </ScreenMessage>
  )
}
