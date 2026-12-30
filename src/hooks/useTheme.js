import { useCallback, useEffect, useState } from 'react'

const KEY = 'toxiguard-theme'

function readTheme() {
  try {
    return localStorage.getItem(KEY) === 'dark' ? 'dark' : 'light'
  } catch {
    return 'light'
  }
}

/** Light or dark, remembered in this browser. index.html applies it before the first paint. */
export function useTheme() {
  const [theme, setTheme] = useState(readTheme)

  useEffect(() => {
    document.documentElement.dataset.theme = theme
  }, [theme])

  const changeTheme = useCallback((next) => {
    setTheme(next)
    try {
      localStorage.setItem(KEY, next)
    } catch {
      // Storage blocked: the theme still applies until the page is reloaded.
    }
  }, [])

  return [theme, changeTheme]
}
