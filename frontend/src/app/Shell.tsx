import { useQuery } from '@tanstack/react-query'
import { useCallback, useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { Link, Outlet, useLocation } from 'react-router-dom'
import { getMe } from '../api/spaces'
import mark from '../assets/brand/kenning-mark-cobalt.svg'
import { useSendPendingWhenOnline } from '../editor/sendWhenOnline'
import CommandPalette from '../palette/CommandPalette'
import Sidebar from '../tree/Sidebar'
import Icon from '../ui/Icon'
import { useRemembered } from '../ui/useRemembered'
import { useMedia } from '../ui/useMedia'
import s from './Shell.module.css'
import { SlotsContext } from './ShellSlots'

const PHONE = '(max-width: 639.98px)'
const NARROW = '(max-width: 1023.98px)'

// The docked sidebar's width: drag its right edge, arrows step 16px, double-click resets. Remembered per browser.
const WIDTH_KEY = 'kf.sidebar.width', MIN_W = 200, MAX_W = 420, DEFAULT_W = 256
const clampW = (w: number) => Math.min(MAX_W, Math.max(MIN_W, Math.round(w)))
function loadWidth() {
  try {
    const w = Number(localStorage.getItem(WIDTH_KEY))
    return w ? clampW(w) : DEFAULT_W
  } catch {
    return DEFAULT_W
  }
}

export default function Shell() {
  const me = useQuery({ queryKey: ['me'], queryFn: getMe })
  useSendPendingWhenOnline(me.data?.id)
  const [open, setOpen] = useState(false)
  const [detailsOpen, setDetailsOpen] = useState(false)
  const [topbar, setTopbar] = useState<HTMLElement | null>(null)
  const [details, setDetails] = useState<HTMLElement | null>(null)
  const from = useRef<HTMLElement | null>(null) // what had focus before the palette: gets it back on close

  // Under 640px the sidebar is a drawer; from 640 to 1023 it can be folded away (remembered).
  const phone = useMedia(PHONE)
  const narrow = useMedia(NARROW)
  const [drawer, setDrawer] = useState(false)
  const [shown, toggleShown] = useRemembered('kf.sidebar.shown', true)
  const [width, setWidth] = useState(loadWidth)
  useEffect(() => {
    try {
      localStorage.setItem(WIDTH_KEY, String(width))
    } catch {
      // private mode or blocked storage: the width just resets next time
    }
  }, [width])
  const menuBtn = useRef<HTMLButtonElement>(null)
  const drawerRef = useRef<HTMLDivElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const { pathname } = useLocation()
  const sheet = phone && detailsOpen

  const refocus = useRef(false)
  const closeDrawer = useCallback(() => {
    refocus.current = true // after the commit: until then the button is still inert
    setDrawer(false)
  }, [])
  useEffect(() => setDrawer(false), [pathname, phone]) // a tap on a row leaves the drawer; growing the window drops it
  useEffect(() => {
    if (drawer) drawerRef.current?.querySelector<HTMLElement>('button, a[href]')?.focus()
  }, [drawer])
  // What sits under the drawer or the sheet can't be reached. React 18 has no boolean `inert` prop.
  useEffect(() => {
    const panel = panelRef.current
    if (!panel) return
    if (drawer || sheet) panel.setAttribute('inert', '')
    else panel.removeAttribute('inert')
    if (!drawer && refocus.current) {
      refocus.current = false
      menuBtn.current?.focus()
    }
  }, [drawer, sheet])
  useEffect(() => {
    if (sheet) details?.querySelector<HTMLElement>('button, a[href]')?.focus()
  }, [sheet, details])

  const show = useCallback(() => {
    from.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    flushSync(() => setOpen(true)) // committed before the next key event, so fast typing lands in the input
  }, [])
  const hide = useCallback(() => setOpen(false), [])

  // After the commit: the modal dialog is gone by now, so the trigger is no longer inert and can take focus.
  useEffect(() => {
    if (!open && from.current?.isConnected) from.current.focus()
  }, [open])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        if (open) hide()
        else show()
      }
    }
    window.addEventListener('keydown', onKey, true) // capture: wins over the editor's own Ctrl+K
    return () => window.removeEventListener('keydown', onKey, true)
  }, [open, show, hide])

  const sidebarVisible = phone ? drawer : !narrow || shown
  const onMenu = () => (phone ? setDrawer(true) : toggleShown())

  return (
    <SlotsContext.Provider value={{ topbar, details, detailsOpen, setDetailsOpen }}>
      <div className={s.shell} data-sidebar={phone ? (drawer ? 'drawer' : 'hidden') : sidebarVisible ? 'shown' : 'hidden'}
        style={{ '--sidebar-width': `${width}px` } as React.CSSProperties}>
        <a href="#main" className={s.skip}>Skip to content</a>
        {phone && drawer && <div className={s.scrim} onClick={closeDrawer} aria-hidden="true" />}
        <div
          ref={drawerRef} className={s.sidebarCol} id="kf-sidebar"
          {...(phone && drawer ? { role: 'dialog', 'aria-modal': true, 'aria-label': 'Navigation' } : {})}
          onKeyDown={phone && drawer ? (e) => { if (e.key === 'Escape' && !(e.target as Element).closest('[role="menu"]')) closeDrawer() } : undefined}
        >
          {phone && drawer && (
            <button type="button" className={s.drawerClose} aria-label="Close navigation" onClick={closeDrawer}><Icon name="close" size={18} /></button>
          )}
          <Sidebar onSearch={() => { if (phone) setDrawer(false); show() }} />
          {!phone && sidebarVisible && (
            <div
              role="separator" aria-orientation="vertical" aria-label="Resize sidebar" aria-controls="kf-sidebar" tabIndex={0}
              aria-valuenow={width} aria-valuemin={MIN_W} aria-valuemax={MAX_W} className={s.resize} title="Drag to resize. Double-click to reset."
              onPointerDown={(e) => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId) }}
              onPointerMove={(e) => {
                if (e.currentTarget.hasPointerCapture(e.pointerId)) setWidth(clampW(e.clientX - e.currentTarget.parentElement!.getBoundingClientRect().left))
              }}
              onDoubleClick={() => setWidth(DEFAULT_W)}
              onKeyDown={(e) => {
                const step = e.key === 'ArrowLeft' ? -16 : e.key === 'ArrowRight' ? 16 : 0
                if (!step) return
                e.preventDefault()
                setWidth((w) => clampW(w + step))
              }}
            />
          )}
        </div>
        <div ref={panelRef} className={s.panel}>
          {me.data?.demo && (
            <p className={s.demo} role="note">
              <span>This is your own demo workspace. It is deleted after 24 hours.</span>
              <button type="button" onClick={() => void import('../editor/logout').then((m) => m.logOut(me.data.id, undefined, '/app/register'))}>Create an account</button>
            </p>
          )}
          <header className={s.topbar}>
            {narrow && (
              <button
                ref={menuBtn} type="button" className={s.menuBtn} onClick={onMenu}
                aria-label={phone ? 'Open navigation' : sidebarVisible ? 'Hide sidebar' : 'Show sidebar'}
                aria-controls="kf-sidebar" aria-expanded={sidebarVisible}
              >
                <Icon name="menu" size={20} />
              </button>
            )}
            {phone && <Link to="/" className={s.brand} aria-label="Kenning home"><img src={mark} alt="" width={24} height={24} /></Link>}
            <div ref={setTopbar} className={s.slot} />
          </header>
          <main id="main" tabIndex={-1} className={s.main}>
            <Outlet />
          </main>
        </div>
        {detailsOpen && <aside ref={setDetails} className={s.details} aria-label="Details" {...(sheet ? { role: 'dialog', 'aria-modal': true } : {})} />}
        <CommandPalette open={open} onClose={hide} />
      </div>
    </SlotsContext.Provider>
  )
}
