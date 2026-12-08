import { useContext } from 'react'
import { ThemeContext } from './theme-context'

/**
 * Gets the theme name from Context
 * @example
 * const theme = useTheme()
 */
export function useTheme() {
  const theme = useContext(ThemeContext)

  return theme
}
