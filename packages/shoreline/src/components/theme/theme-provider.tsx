import type { ReactNode } from 'react'
import { useEffect } from 'react'
import type { ThemeName } from '../../themes/themes'
import { ThemeContext } from './theme-context'

/**
 * Provides the theme name to the components that render theme-specific output.
 * It does not load any CSS: load the stylesheet of the same theme.
 * @status stable
 * @example
 * // app/layout.tsx
 * import '@vtex/shoreline/themes/horizon'
 * import { ThemeProvider } from '@vtex/shoreline'
 *
 * export default function RootLayout({ children }) {
 *   return (
 *     <html lang="en">
 *       <body>
 *         <ThemeProvider theme="horizon">{children}</ThemeProvider>
 *       </body>
 *     </html>
 *   )
 * }
 */
export function ThemeProvider(props: ThemeProviderProps) {
  const { theme = 'sunrise', children } = props

  useEffect(() => {
    // Bundlers replace `process.env.NODE_ENV` at build time, so this check does
    // not need a `process` global (browser builds of Vite have none).
    if (process.env.NODE_ENV === 'production') return

    const loaded = getComputedStyle(document.documentElement)
      .getPropertyValue('--sl-theme')
      .trim()

    if (loaded && loaded !== theme) {
      console.warn(
        `[Shoreline] ThemeProvider theme "${theme}" does not match the loaded CSS theme "${loaded}". Load the CSS of the same theme or change the theme prop.`
      )
    }
  }, [theme])

  return <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>
}

export interface ThemeProviderOptions {
  /**
   * Theme name. Must match the loaded CSS theme.
   * @default 'sunrise'
   */
  theme?: ThemeName
  /**
   * Component children
   */
  children?: ReactNode
}

export type ThemeProviderProps = ThemeProviderOptions
