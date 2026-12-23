import { composeStories } from '@storybook/react'
import {
  describe,
  expect,
  it,
  render,
  waitFor,
} from '@vtex/shoreline-test-utils'

import { vi } from 'vitest'

import * as stories from '../stories/show.stories'

// The thread viewport measures itself; jsdom has no ResizeObserver.
vi.stubGlobal(
  'ResizeObserver',
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
)

const { WidgetRunning, WidgetComplete, TriggerRunning, TriggerLoading } =
  composeStories(stories)

describe('tool UI show stories', () => {
  it('WidgetRunning renders the widget while the call is running', async () => {
    const { container } = render(<WidgetRunning />)

    await waitFor(() =>
      expect(
        container.querySelector('[data-tool-status="running"]')
      ).toBeInTheDocument()
    )
  })

  it('WidgetComplete renders the widget as complete', async () => {
    const { container } = render(<WidgetComplete />)

    await waitFor(() =>
      expect(
        container.querySelector('[data-tool-status="complete"]')
      ).toBeInTheDocument()
    )
  })

  it('TriggerRunning renders the trigger in its loading state', async () => {
    const { container } = render(<TriggerRunning />)

    await waitFor(() =>
      expect(
        container.querySelector('[data-sl-ai-canvas-trigger][data-loading]')
      ).toBeInTheDocument()
    )
  })

  it('TriggerLoading shows the loading trigger while the lazy trigger loads', async () => {
    const { container } = render(<TriggerLoading />)

    await waitFor(() =>
      expect(
        container.querySelector('[data-sl-ai-canvas-trigger][data-loading]')
      ).toBeInTheDocument()
    )
  })
})
