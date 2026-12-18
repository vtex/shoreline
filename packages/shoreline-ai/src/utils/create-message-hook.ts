import { useLocale } from '@vtex/shoreline'
import { useCallback } from 'react'

const FALLBACK_LOCALE = 'en-US'

type Catalog = Record<string, string>

/**
 * Creates a hook that reads localized strings from the given catalogs. Works
 * as `createMessageHook` from `@vtex/shoreline`, except that a locale with no
 * catalog, or a string missing from a catalog, falls back to `en-US`, so a
 * label or an accessible name is never empty.
 *
 * @example
 * const useMessage = createMessageHook({ 'en-US': { copy: 'Copy' } })
 * const getMessage = useMessage()
 * getMessage('copy')
 */
export function createMessageHook(
  messages: Record<string, Catalog>
): (
  overrides?: Catalog
) => (id: string, variables?: Record<string, string | number>) => string {
  return function useMessage(overrides) {
    const locale = useLocale()

    return useCallback(
      (id, variables) => {
        const message =
          overrides?.[id] ||
          messages[locale]?.[id] ||
          messages[FALLBACK_LOCALE]?.[id] ||
          ''

        if (!variables) return message

        return Object.entries(variables).reduce(
          (text, [key, value]) => text.split(`{${key}}`).join(String(value)),
          message
        )
      },
      [locale, overrides]
    )
  }
}
