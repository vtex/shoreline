'use client'

import { createContext, useContext, useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { ThemeProvider } from '@vtex/shoreline'

export type DocsTheme = 'sunrise' | 'horizon'

interface DocsThemeContextValue {
  theme: DocsTheme
  setTheme: (theme: DocsTheme) => void
}

const DocsThemeContext = createContext<DocsThemeContextValue>({
  theme: 'sunrise',
  setTheme: () => {},
})

const storageKey = 'sl-docs-theme'
const linkId = 'sl-docs-theme'
const horizonHref = '/themes/horizon.css'

function readStoredTheme(): DocsTheme {
  try {
    return window.localStorage.getItem(storageKey) === 'horizon'
      ? 'horizon'
      : 'sunrise'
  } catch {
    return 'sunrise'
  }
}

/**
 * Lets readers preview the docs in Sunrise or Horizon. Sunrise is bundled by
 * `app/layout.tsx`; Horizon is loaded on demand from `public/themes/horizon.css`
 * (copied by `scripts/copy-themes.mjs`) and layered on top of it. Shoreline's
 * `ThemeProvider` only switches once the Horizon stylesheet has loaded, so
 * its CSS check never sees a mismatch.
 */
export function DocsThemeProvider({ children }: { children: ReactNode }) {
  const [selected, setSelected] = useState<DocsTheme>('sunrise')
  const [loaded, setLoaded] = useState<DocsTheme>('sunrise')

  useEffect(() => {
    setSelected(readStoredTheme())
  }, [])

  useEffect(() => {
    let link = document.getElementById(linkId) as HTMLLinkElement | null

    if (selected === 'sunrise') {
      link?.remove()
      setLoaded('sunrise')
      return
    }

    if (link) {
      setLoaded('horizon')
      return
    }

    link = document.createElement('link')
    link.id = linkId
    link.rel = 'stylesheet'
    link.href = horizonHref
    link.onload = () => setLoaded('horizon')
    document.head.appendChild(link)
  }, [selected])

  const setTheme = (theme: DocsTheme) => {
    setSelected(theme)
    try {
      window.localStorage.setItem(storageKey, theme)
    } catch {
      // Private mode or blocked storage: the choice lasts for this page only.
    }
  }

  return (
    <DocsThemeContext.Provider value={{ theme: selected, setTheme }}>
      <ThemeProvider theme={loaded}>{children}</ThemeProvider>
    </DocsThemeContext.Provider>
  )
}

export function useDocsTheme() {
  return useContext(DocsThemeContext)
}
