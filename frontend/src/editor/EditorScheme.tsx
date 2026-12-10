import { BlockNoteContext } from '@blocknote/react'
import { useContext, type ReactNode } from 'react'
import { useTheme } from '../ui/useTheme'

/** BlockNote (and its Mantine menus) read light/dark from this context; give them the app theme, not the OS one. */
export default function EditorScheme({ children }: { children: ReactNode }) {
  const ctx = useContext(BlockNoteContext)
  const { theme } = useTheme()
  return <BlockNoteContext.Provider value={{ ...ctx, colorSchemePreference: theme }}>{children}</BlockNoteContext.Provider>
}
