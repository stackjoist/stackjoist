import { useEffect, useState } from 'react'
import {
  applyTheme,
  DARK_QUERY,
  readPreference,
  resolveTheme,
  savePreference,
  type ThemePreference,
} from './theme.ts'

/** The user's theme preference, kept in sync with the page and, for "system", with the OS. */
export function useTheme(): [ThemePreference, (next: ThemePreference) => void] {
  const [preference, setPreference] = useState<ThemePreference>(() =>
    readPreference(window.localStorage),
  )

  useEffect(() => {
    const media = window.matchMedia(DARK_QUERY)
    const update = () => {
      applyTheme(
        resolveTheme(preference, media.matches),
        document.documentElement,
      )
    }
    update()
    if (preference !== 'system') return
    media.addEventListener('change', update)
    return () => {
      media.removeEventListener('change', update)
    }
  }, [preference])

  const choose = (next: ThemePreference) => {
    savePreference(window.localStorage, next)
    setPreference(next)
  }
  return [preference, choose]
}
