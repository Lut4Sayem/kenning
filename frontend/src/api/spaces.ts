import { api } from './client'

export interface MySpace {
  id: string
  name: string
  icon: string | null
  ownerType: 'TEAM' | 'USER'
  teamId: string | null
  teamName: string | null
  myRole: string | null
}

export interface MyTeam {
  teamId: string
  teamName: string
  role: string
}

export interface Me {
  id: string
  fullName: string | null // accounts made before names were required can have none (QA-50)
  email: string
  profilePicture?: string | null
  demo?: boolean // a guest from "Try the live demo": deleted after 24 hours
}

/** Viewers can read a team space but not add, move or edit pages in it; the private space is always the owner's (QA-37). */
export const canEditSpace = (s: MySpace) => s.ownerType === 'USER' || s.myRole === 'ADMIN' || s.myRole === 'EDITOR'

export const getMySpaces = () => api<MySpace[]>('/api/me/spaces')
export const getMyTeams = () => api<MyTeam[]>('/api/me/teams')
export const getMe = () => api<Me>('/api/me')
export const renameSpace = (id: string, name: string) =>
  api<{ id: string; name: string }>(`/api/spaces/${id}`, { method: 'PATCH', body: JSON.stringify({ name }) })
/** Team spaces only; the private space is the owner's and keeps its name (the server checks again). */
export const canRenameSpace = (s: MySpace) => s.ownerType === 'TEAM' && canEditSpace(s)
export const deleteSpace = (id: string) => api<null>(`/api/spaces/${id}`, { method: 'DELETE' })
