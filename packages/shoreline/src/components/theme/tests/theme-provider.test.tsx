import type { ReactNode } from 'react'
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  render,
  renderHook,
  vi,
} from '@vtex/shoreline-test-utils'
import { ThemeProvider, useTheme } from '../index'

const mismatch =
  '[Shoreline] ThemeProvider theme "sunrise" does not match the loaded CSS theme "horizon". Load the CSS of the same theme or change the theme prop.'

function Probe() {
  return <span data-testid="theme">{useTheme()}</span>
}

describe('ThemeProvider', () => {
  let warn: ReturnType<typeof vi.spyOn>
  let injectedStyle: HTMLStyleElement | null = null

  beforeEach(() => {
    warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  })

  afterEach(() => {
    warn.mockRestore()
    vi.unstubAllEnvs()
    injectedStyle?.remove()
    injectedStyle = null
  })

  function loadCssTheme(name: string) {
    const style = document.createElement('style')

    style.textContent = `:root{--sl-theme: ${name}}`
    document.head.appendChild(style)
    injectedStyle = style
  }

  it('useTheme returns "sunrise" without a provider', () => {
    const { result } = renderHook(() => useTheme())

    expect(result.current).toBe('sunrise')
  })

  it('useTheme returns the provider theme', () => {
    const wrapper = ({ children }: { children: ReactNode }) => (
      <ThemeProvider theme="horizon">{children}</ThemeProvider>
    )
    const { result } = renderHook(() => useTheme(), { wrapper })

    expect(result.current).toBe('horizon')
  })

  it('the innermost provider wins', () => {
    const { getByTestId } = render(
      <ThemeProvider theme="horizon">
        <ThemeProvider theme="sunrise">
          <Probe />
        </ThemeProvider>
      </ThemeProvider>
    )

    expect(getByTestId('theme').textContent).toBe('sunrise')
  })

  it('re-renders consumers when the theme prop changes', () => {
    const { getByTestId, rerender } = render(
      <ThemeProvider theme="sunrise">
        <Probe />
      </ThemeProvider>
    )

    expect(getByTestId('theme').textContent).toBe('sunrise')

    rerender(
      <ThemeProvider theme="horizon">
        <Probe />
      </ThemeProvider>
    )

    expect(getByTestId('theme').textContent).toBe('horizon')
  })

  it('warns in development when the loaded CSS theme differs', () => {
    loadCssTheme('horizon')

    render(<ThemeProvider theme="sunrise" />)

    expect(warn).toHaveBeenCalledTimes(1)
    expect(warn).toHaveBeenCalledWith(mismatch)
  })

  it('does not warn when they match', () => {
    loadCssTheme('sunrise')

    render(<ThemeProvider theme="sunrise" />)

    expect(warn).not.toHaveBeenCalled()
  })

  it('does not warn when --sl-theme is missing', () => {
    render(<ThemeProvider theme="sunrise" />)

    expect(warn).not.toHaveBeenCalled()
  })

  it('does not warn in production', () => {
    vi.stubEnv('NODE_ENV', 'production')
    loadCssTheme('horizon')

    render(<ThemeProvider theme="sunrise" />)

    expect(warn).not.toHaveBeenCalled()
  })
})
