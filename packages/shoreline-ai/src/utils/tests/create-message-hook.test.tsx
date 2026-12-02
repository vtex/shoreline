import type { ReactNode } from 'react'
import { describe, expect, renderHook, test } from '@vtex/shoreline-test-utils'
import { LocaleProvider } from '@vtex/shoreline'

import { createMessageHook } from '../create-message-hook'

const useMessage = createMessageHook({
  'en-US': { copy: 'Copy', doneIn: 'Done in {duration}', onlyEnglish: 'Only' },
  'pt-BR': { copy: 'Copiar', doneIn: 'Pronto em {duration}' },
})

function inLocale(locale: string) {
  return ({ children }: { children: ReactNode }) => (
    <LocaleProvider locale={locale}>{children}</LocaleProvider>
  )
}

describe('createMessageHook', () => {
  test('reads the catalog of the current locale and fills variables', () => {
    const { result } = renderHook(() => useMessage(), {
      wrapper: inLocale('pt-BR'),
    })

    expect(result.current('copy')).toBe('Copiar')
    expect(result.current('doneIn', { duration: '8s' })).toBe('Pronto em 8s')
  })

  test('a locale with no catalog falls back to en-US', () => {
    const { result } = renderHook(() => useMessage(), {
      wrapper: inLocale('es-AR'),
    })

    expect(result.current('copy')).toBe('Copy')
    expect(result.current('doneIn', { duration: '8s' })).toBe('Done in 8s')
  })

  test('a string missing from the catalog falls back to en-US', () => {
    const { result } = renderHook(() => useMessage(), {
      wrapper: inLocale('pt-BR'),
    })

    expect(result.current('onlyEnglish')).toBe('Only')
  })

  test('overrides win in any locale', () => {
    const { result } = renderHook(() => useMessage({ copy: 'Copiar todo' }), {
      wrapper: inLocale('es-AR'),
    })

    expect(result.current('copy')).toBe('Copiar todo')
  })

  test('an unknown id is an empty string', () => {
    const { result } = renderHook(() => useMessage(), {
      wrapper: inLocale('en-US'),
    })

    expect(result.current('missing')).toBe('')
  })
})
