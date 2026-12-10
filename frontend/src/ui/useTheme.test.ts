import { afterEach, expect, it, vi } from 'vitest'
import { resolveTheme, setThemeChoice } from './useTheme'

afterEach(() => setThemeChoice('system'))

it('saves an explicit choice and sets it on <html>', () => {
  setThemeChoice('dark')
  expect(localStorage.getItem('kf.theme')).toBe('dark')
  expect(document.documentElement.dataset.theme).toBe('dark')
})

it('system clears the saved choice and follows prefers-color-scheme', () => {
  setThemeChoice('light')
  setThemeChoice('system')
  expect(localStorage.getItem('kf.theme')).toBeNull()
  const mm = vi.spyOn(window, 'matchMedia').mockReturnValue({ matches: true } as MediaQueryList)
  expect(resolveTheme('system')).toBe('dark')
  mm.mockRestore()
})
