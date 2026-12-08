import { describe, expect, it, render, vi } from '@vtex/shoreline-test-utils'
import { ThemeProvider } from '../index'

/**
 * A second copy of `@vtex/shoreline` (another version, or the CJS build next
 * to the ESM one) evaluates this module again. Its context must be the same
 * one, or its icons would ignore the theme chosen by the first copy.
 * `vi.resetModules()` makes the next import evaluate the modules again.
 */
describe('ThemeContext shared between copies of the package', () => {
  it('is the same context in a second copy', async () => {
    const first =
      await vi.importActual<typeof import('../theme-context')>(
        '../theme-context'
      )

    vi.resetModules()

    const second =
      await vi.importActual<typeof import('../theme-context')>(
        '../theme-context'
      )

    expect(second).not.toBe(first)
    expect(second.ThemeContext).toBe(first.ThemeContext)
  })

  it('makes a second copy follow the provider of the first', async () => {
    vi.resetModules()

    const { useTheme } =
      await vi.importActual<typeof import('../use-theme')>('../use-theme')
    const { IconBell } = await vi.importActual<
      typeof import('../../../icons/bell')
    >('../../../icons/bell')

    function Probe() {
      return <span data-testid="theme">{useTheme()}</span>
    }

    const { getByTestId, container } = render(
      <ThemeProvider theme="horizon">
        <Probe />
        <IconBell />
      </ThemeProvider>
    )

    expect(getByTestId('theme').textContent).toBe('horizon')
    // The Material drawing, not the Phosphor one.
    expect(container.querySelector('svg')?.getAttribute('viewBox')).toBe(
      '0 -960 960 960'
    )
  })
})
