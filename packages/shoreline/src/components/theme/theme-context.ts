import { createContext } from 'react'
import type { Context } from 'react'
import type { ThemeName } from '../../themes/themes'

/**
 * Key of the context in the global registry. Every copy of the package
 * (another version, or the CJS build next to the ESM one) evaluates this
 * module on its own, so a context created here would be a different one in
 * each copy and the icons of a second copy would ignore the theme chosen by
 * the first. The first copy to load registers the context and the others
 * reuse it. Copies that predate the theme feature have no context to share.
 */
const key = Symbol.for('@vtex/shoreline.theme-context')

type Registry = Record<symbol, Context<ThemeName> | undefined>

function getThemeContext() {
  const registry = globalThis as unknown as Registry
  const existing = registry[key]

  if (existing) return existing

  const created = createContext<ThemeName>('sunrise')

  registry[key] = created

  return created
}

export const ThemeContext = getThemeContext()
