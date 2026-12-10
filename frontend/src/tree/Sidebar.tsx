import { useQuery } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { useOpenNodeId } from '../app/nodePath'
import mark from '../assets/brand/kenning-mark-cobalt.svg'
import { canEditSpace, canRenameSpace, getMe, getMySpaces, getMyTeams, type MySpace, type MyTeam } from '../api/spaces'
import Icon from '../ui/Icon'
import { toast } from '../ui/Toast'
import { initialOf, initialsOf, tintOf } from '../ui/tint'
import NewMenu from './NewMenu'
import PageTree from './PageTree'
import TreeDnd, { useSpaceDrop } from './TreeDnd'
import s from './Sidebar.module.css'
import NewTeamDialog from '../team/NewTeamDialog'
import { useRenameTeam } from '../team/useRenameTeam'
import DeleteTeamDialog from '../team/DeleteTeamDialog'
import { useLeaveTeam } from '../team/useTeamGone'
import FormDialog from '../ui/FormDialog'
import { useRemembered } from '../ui/useRemembered'
import { useTheme, type ThemeChoice } from '../ui/useTheme'
import { menuItems, moveMenuFocus } from '../ui/menuFocus'
import { useCreatePage } from './useCreatePage'
import { openRowMenu, useRowTouch } from './useRowTouch'
import SpaceNameInput, { useDeleteSpace } from './SpaceName'

const cx = (...c: (string | false)[]) => c.filter(Boolean).join(' ')

// Loaded on demand: sending unsaved copies needs the editor code, which the rest of the shell does not.
const logOut = (userId: string) =>
  import('../editor/logout').then(
    (m) => m.logOut(userId),
    () => toast('Could not log out. Check your connection and try again.', 'error'), // offline: the code could not load
  )

export default function Sidebar({ onSearch }: { onSearch: () => void }) {
  const me = useQuery({ queryKey: ['me'], queryFn: getMe })
  const teams = useQuery({ queryKey: ['teams'], queryFn: getMyTeams })
  const spaces = useQuery({ queryKey: ['spaces'], queryFn: getMySpaces })
  const activeId = useOpenNodeId()
  const [newTeam, setNewTeam] = useState(false)
  const priv = (spaces.data ?? []).find((sp) => sp.ownerType === 'USER')
  const name = me.data?.fullName || me.data?.email.split('@')[0] || '' // QA-52: older accounts have no name
  useRowTouch()

  return (
    <nav className={s.sidebar} aria-label="Workspace">
      <div className={s.top}>
        <Link to="/" className={s.brand} aria-label="Kenning home"><img src={mark} alt="" width={24} height={24} />Kenning</Link>
        <div className={s.actions}>
          <NewMenu spaceId={priv?.id ?? ''} label="New private page or board" title="New page or board" className={s.iconBtn} disabled={!priv}>
            <Icon name="edit" size={18} />
          </NewMenu>
        </div>
      </div>

      <div className={s.scroll}>
      <button type="button" className={s.search} aria-label="Search" aria-keyshortcuts="Control+K" onClick={onSearch}>
        <Icon name="search" /><span>Search</span><kbd className={s.kbd}>Ctrl K</kbd>
      </button>

      <div className={s.nav}>
        <NavLink to="/" end className={({ isActive }) => cx(s.navLink, isActive && s.active)}><Icon name="home" size={18} />Home</NavLink>
        <NavLink to="/recent" className={({ isActive }) => cx(s.navLink, isActive && s.active)}><Icon name="history" size={18} />Recent</NavLink>
      </div>

      <div className={cx(s.labelRow, s.section)} data-row>
        <h2 className={s.label}>Your teams</h2>
        <button type="button" className={s.rowBtn} aria-label="New team" title="New team" onClick={() => setNewTeam(true)}><Icon name="plus" /></button>
      </div>
      {(teams.data ?? []).map((t) => (
        <TeamSection key={t.teamId} team={t} spaces={(spaces.data ?? []).filter((sp) => sp.ownerType === 'TEAM' && sp.teamId === t.teamId)}
          loaded={spaces.isSuccess} activeId={activeId} />
      ))}
      {teams.isSuccess && teams.data.length === 0 && <p className={s.note}>You are not in a team yet.</p>}

      {priv && (
        <section data-space={priv.id} aria-label="Private">
          <div className={cx(s.groupRow, s.privateHead)} data-row onContextMenu={openRowMenu}>
            <h2 className={s.label}>Private</h2>
            <SpaceActions space={priv} />
          </div>
          <PageTree spaceId={priv.id} activeId={activeId} label="Private pages" personal />
        </section>
      )}

      </div>

      {newTeam && <NewTeamDialog onClose={() => setNewTeam(false)} />}

      <div className={s.foot}>
        <TrashPicker teams={teams.data ?? []} priv={priv} />
        <AccountMenu name={name} userId={me.data?.id} />
      </div>
    </nav>
  )
}

/** QA-47: Trash at the bottom (DESIGN.md sidebar item 7): a team's trash (all its spaces) or the private one. */
function TrashPicker({ teams, priv }: { teams: MyTeam[]; priv?: MySpace }) {
  const [open, setOpen] = useState(false)
  const btn = useRef<HTMLButtonElement>(null)
  const box = useRef<HTMLDivElement>(null)
  const { pathname } = useLocation()

  useEffect(() => setOpen(false), [pathname])
  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false) }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [open])

  const places = [
    ...teams.map((t) => ({ key: t.teamId, label: t.teamName || 'Untitled team', to: `/teams/${t.teamId}/trash` })),
    ...(priv ? [{ key: priv.id, label: 'Private', to: `/s/${priv.id}/trash` }] : []),
  ]
  if (places.length === 0) return null
  if (places.length === 1) return <Link to={places[0].to} className={s.navLink}><Icon name="trash" size={18} />Trash</Link>
  return (
    <div ref={box} className={s.trash} onKeyDown={(e) => { if (e.key === 'Escape' && open) { e.stopPropagation(); setOpen(false); btn.current?.focus() } }}>
      <button ref={btn} type="button" className={cx(s.navLink, s.navBtn)} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}>
        <Icon name="trash" size={18} />Trash
      </button>
      {open && (
        <div className={s.menu} role="menu" aria-label="Open the trash of">
          {places.map((p) => <Link key={p.key} to={p.to} role="menuitem" className={s.menuItem}>{p.label}</Link>)}
        </div>
      )}
    </div>
  )
}

function AccountMenu({ name, userId }: { name: string; userId?: string }) {
  const [open, setOpen] = useState(false)
  const btn = useRef<HTMLButtonElement>(null)
  const box = useRef<HTMLDivElement>(null)
  const { pathname } = useLocation()

  useEffect(() => setOpen(false), [pathname])
  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false) }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [open])

  const close = () => { setOpen(false); btn.current?.focus() }

  return (
    <div ref={box} style={{ display: 'contents' }} onKeyDown={(e) => { if (e.key === 'Escape' && open) { e.stopPropagation(); close() } }}>
      <button ref={btn} type="button" className={s.account} aria-label="Account menu" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span className={s.avatar} aria-hidden="true">{initialsOf(name)}</span>
        <span className={s.name}>{name || 'Account'}</span>
        <Icon name="chevron-down" className={s.accountChev} />
      </button>
      {open && (
        <div className={cx(s.menu, s.accountMenu)} role="menu" aria-label="Account">
          <Link to="/profile" role="menuitem" className={s.menuItem}><Icon name="user" />Profile</Link>
          <div role="separator" className={s.divider} />
          <ThemeItems />
          <div role="separator" className={s.divider} />
          <button type="button" role="menuitem" className={s.menuItem} disabled={!userId} onClick={() => { setOpen(false); if (userId) void logOut(userId) }}>
            <Icon name="logout" />Log out
          </button>
        </div>
      )}
    </div>
  )
}

const THEMES: { choice: ThemeChoice; label: string; icon: 'sun' | 'moon' | 'monitor' }[] = [
  { choice: 'light', label: 'Light', icon: 'sun' },
  { choice: 'dark', label: 'Dark', icon: 'moon' },
  { choice: 'system', label: 'System', icon: 'monitor' },
]

/** Light / Dark / System in the account menu (DESIGN.md section 0, Themes). The menu stays open so the change is visible. */
function ThemeItems() {
  const { choice, setChoice } = useTheme()
  return (
    <div role="group" aria-label="Theme">
      <p className={s.menuLabel} aria-hidden="true">Theme</p>
      {THEMES.map((t) => (
        <button key={t.choice} type="button" role="menuitemradio" aria-checked={choice === t.choice} className={s.menuItem} onClick={() => setChoice(t.choice)}>
          <Icon name={t.icon} />{t.label}{choice === t.choice && <Icon name="check" className={s.menuCheck} />}
        </button>
      ))}
    </div>
  )
}

function TeamSection({ team, spaces, loaded, activeId }: { team: MyTeam; spaces: MySpace[]; loaded: boolean; activeId?: string }) {
  const [open, toggle] = useRemembered(`kf.sidebar.team.${team.teamId}`)
  const label = team.teamName || 'Untitled team'
  const tint = tintOf(label)
  return (
    <section className={s.group} aria-label={label}>
      <div className={s.groupRow} data-row onContextMenu={openRowMenu}>
        <button type="button" className={s.chevBtn} aria-expanded={open} aria-label={`${open ? 'Collapse' : 'Expand'} ${label}`} onClick={toggle}>
          <Icon name="chevron-right" className={cx(s.chev, open && s.open)} />
        </button>
        <span className={s.tile} aria-hidden="true" style={{ background: `var(--tint-${tint}-bg)`, color: `var(--tint-${tint}-fg)` }}>{initialOf(label)}</span>
        <Link to={`/teams/${team.teamId}`} className={s.groupLink} title={label}>{label}</Link>
        <TeamActions team={team} label={label} />
      </div>
      {open && (
        <div className={s.nested}>
          {/* one drag area per team: pages can be dragged into another space of the team (QA-12) */}
          <TreeDnd>{spaces.map((sp) => <SpaceSection key={sp.id} space={sp} activeId={activeId} />)}</TreeDnd>
          {loaded && spaces.length === 0 && <p className={s.note}>No spaces in this team yet.</p>}
        </div>
      )}
    </section>
  )
}

/** "..." on a team row: Rename team (QA-63) and Delete team (QA-67) for admins, Leave team for everyone (QA-68). */
function TeamActions({ team, label }: { team: MyTeam; label: string }) {
  const [open, setOpen] = useState(false)
  const [renaming, setRenaming] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const rename = useRenameTeam(team.teamId)
  const leave = useLeaveTeam()
  const admin = team.role === 'ADMIN'
  const btn = useRef<HTMLButtonElement>(null)
  const box = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    menuItems(box.current)[0]?.focus()
    const onDown = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false) }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [open])

  return (
    <div ref={box} className={cx(s.actions, open && s.pinned)}
      onKeyDown={(e) => {
        if (!open) return
        if (e.key === 'Escape') { e.stopPropagation(); setOpen(false); btn.current?.focus() }
        else if (moveMenuFocus(e.key, box.current)) e.preventDefault()
      }}>
      <button ref={btn} type="button" className={s.rowBtn} aria-label={`More actions for ${label}`} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}>
        <Icon name="more" size={14} />
      </button>
      {open && (
        <div className={s.menu} role="menu" aria-label={`${label} actions`}>
          {admin && <button type="button" role="menuitem" className={s.menuItem} onClick={() => { setOpen(false); setRenaming(true) }}>Rename team</button>}
          <button type="button" role="menuitem" className={s.menuItem} onClick={() => { setOpen(false); void leave(team.teamId, label, team.role) }}>Leave team</button>
          {admin && <button type="button" role="menuitem" className={cx(s.menuItem, s.menuDanger)} onClick={() => { setOpen(false); setDeleting(true) }}>Delete team</button>}
        </div>
      )}
      {renaming && (
        <FormDialog title="Rename team" label="Team name" submitLabel="Rename" maxLength={60} initial={team.teamName}
          onClose={() => setRenaming(false)} onSubmit={async (name) => { await rename(name); setRenaming(false) }} />
      )}
      {deleting && <DeleteTeamDialog teamId={team.teamId} name={team.teamName} onClose={() => setDeleting(false)} />}
    </div>
  )
}

function SpaceSection({ space, activeId }: { space: MySpace; activeId?: string }) {
  const [open, toggle] = useRemembered(`kf.sidebar.space.${space.id}`)
  const drop = useSpaceDrop(space.id)
  const [renaming, setRenaming] = useState(false)
  return (
    <section className={s.group} data-space={space.id} aria-label={space.name}>
      <div ref={drop.setNodeRef} className={cx(s.groupRow, drop.isOver && s.dropOver)} data-row onContextMenu={openRowMenu}>
        <button type="button" className={s.chevBtn} aria-expanded={open} aria-label={`${open ? 'Collapse' : 'Expand'} ${space.name}`} onClick={toggle}>
          <Icon name="chevron-right" className={cx(s.chev, open && s.open)} />
        </button>
        {renaming
          ? <SpaceNameInput spaceId={space.id} name={space.name} className={s.renameInput} errorClass={s.renameError} onDone={() => setRenaming(false)} />
          : <>
              <Icon name="folder" className={s.folder} />
              <Link to={`/s/${space.id}`} className={s.groupLink} title={space.name}>{space.name}</Link>
              <SpaceActions space={space} onRename={() => setRenaming(true)} />
            </>}
      </div>
      {open && <PageTree spaceId={space.id} activeId={activeId} canEdit={canEditSpace(space)} label={`Pages in ${space.name}`} />}
    </section>
  )
}

/** "+" (new page or board in this space) and "..." (New board, Rename, Archived, Trash, Delete space): shown on hover or focus of the space row. */
function SpaceActions({ space, onRename }: { space: MySpace; onRename?: () => void }) {
  const { create, message } = useCreatePage(space.id)
  const remove = useDeleteSpace(space)
  const [open, setOpen] = useState(false)
  const btn = useRef<HTMLButtonElement>(null)
  const box = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    menuItems(box.current)[0]?.focus()
    const onDown = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false) }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [open])

  return (
    <div ref={box} className={cx(s.actions, open && s.pinned)}
      onKeyDown={(e) => {
        if (!open) return
        if (e.key === 'Escape') { e.stopPropagation(); setOpen(false); btn.current?.focus() }
        else if (moveMenuFocus(e.key, box.current)) e.preventDefault()
      }}>
      {canEditSpace(space) && <NewMenu spaceId={space.id} label={`New in ${space.name}`} className={s.rowBtn}><Icon name="plus" size={14} /></NewMenu>}
      <button ref={btn} type="button" className={s.rowBtn} aria-label={`More actions for ${space.name}`} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}>
        <Icon name="more" size={14} />
      </button>
      {open && (
        <div className={s.menu} role="menu" aria-label={`${space.name} actions`} onClick={() => setOpen(false)}>
          {canEditSpace(space) && <button type="button" role="menuitem" className={s.menuItem} onClick={() => void create(null, undefined, 'BOARD')}>New board</button>}
          {onRename && canRenameSpace(space) && <button type="button" role="menuitem" className={s.menuItem} onClick={onRename}>Rename</button>}
          <Link to={`/s/${space.id}/trash?tab=archived`} role="menuitem" className={s.menuItem}>Archived</Link>
          <Link to={`/s/${space.id}/trash`} role="menuitem" className={s.menuItem}>Trash</Link>
          {space.ownerType === 'TEAM' && space.myRole === 'ADMIN' && <button type="button" role="menuitem" className={cx(s.menuItem, s.menuDanger)} onClick={() => void remove()}>Delete space</button>}
        </div>
      )}
      {message && <p className={s.note} role="alert">{message}</p>}
    </div>
  )
}
