import { act } from 'react'
import { hydrateRoot } from 'react-dom/client'
import { renderToStaticMarkup, renderToString } from 'react-dom/server'
import { describe, expect, it, vi } from '@vtex/shoreline-test-utils'

import { Select, SelectItem } from '../../components/select'
import { ThemeProvider } from '../../components/theme'
import { IconBell } from '../index'
import { IconBell as MaterialIconBell } from '../material'

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean | undefined
}

function App() {
  return (
    <ThemeProvider theme="horizon">
      <IconBell />
      <Select>
        <SelectItem value="Apple">Apple</SelectItem>
        <SelectItem value="Banana">Banana</SelectItem>
      </Select>
    </ThemeProvider>
  )
}

describe('themed icons SSR', () => {
  it('hydrates the horizon markup without errors', async () => {
    // Rendered in jsdom, Ariakit takes its client path and React warns about
    // `useLayoutEffect` on the server. A real server does not, so those
    // warnings are muted and the assertion only covers hydration, where a
    // theme mismatch would be reported.
    const serverWarnings = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {})
    const html = renderToString(<App />)

    serverWarnings.mockRestore()
    const materialPath = renderToStaticMarkup(<MaterialIconBell />).match(
      /<path d="([^"]*)"/
    )?.[1]

    expect(materialPath).toBeTruthy()
    expect(html).toContain(`d="${materialPath}"`)

    const container = document.createElement('div')

    container.innerHTML = html
    document.body.appendChild(container)

    const actEnvironment = globalThis.IS_REACT_ACT_ENVIRONMENT
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})

    globalThis.IS_REACT_ACT_ENVIRONMENT = true

    try {
      await act(async () => {
        hydrateRoot(container, <App />)
      })

      expect(error).not.toHaveBeenCalled()
      expect(container.innerHTML).toContain(`d="${materialPath}"`)
    } finally {
      globalThis.IS_REACT_ACT_ENVIRONMENT = actEnvironment
      error.mockRestore()
      container.remove()
    }
  })
})
