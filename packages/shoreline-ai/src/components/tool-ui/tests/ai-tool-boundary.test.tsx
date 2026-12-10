import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  render,
  screen,
  waitFor,
} from '@vtex/shoreline-test-utils'
import { lazy, type ReactNode } from 'react'
import { vi } from 'vitest'

import type { AIToolErrorHandler } from '../../../types/public'
import { MockRuntimeProvider } from '../../../test-utils/mock-runtime-provider'
import { AIToolBoundary } from '../ai-tool-boundary'

function Boom(): ReactNode {
  throw new Error('boom')
}

function Ok() {
  return <span>tool ready</span>
}

function renderBoundary(children: ReactNode, onToolError?: AIToolErrorHandler) {
  return render(
    <MockRuntimeProvider onToolError={onToolError}>
      <AIToolBoundary
        toolName="forecast"
        toolCallId="call-1"
        args={{ city: 'Rio' }}
        loading={<span>Loading</span>}
      >
        {children}
      </AIToolBoundary>
    </MockRuntimeProvider>
  )
}

describe('AIToolBoundary', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('shows the loading state until a lazy tool resolves', async () => {
    let resolve!: (value: { default: () => ReactNode }) => void
    const Lazy = lazy(
      () =>
        new Promise<{ default: () => ReactNode }>((r) => {
          resolve = r
        })
    )

    renderBoundary(<Lazy />)

    expect(screen.getByText('Loading')).toBeInTheDocument()

    resolve({ default: Ok })

    expect(await screen.findByText('tool ready')).toBeInTheDocument()
    expect(screen.queryByText('Loading')).not.toBeInTheDocument()
  })

  it('shows the fallback and reports when the tool throws', () => {
    const onToolError = vi.fn()

    const { container } = renderBoundary(<Boom />, onToolError)

    const fallback = container.querySelector('[data-sl-ai-tool-fallback]')

    expect(fallback).toHaveAttribute('data-status', 'error')
    expect(fallback).toHaveTextContent('boom')
    expect(onToolError).toHaveBeenCalledTimes(1)
    expect(onToolError).toHaveBeenCalledWith(new Error('boom'), {
      toolName: 'forecast',
      toolCallId: 'call-1',
    })
  })

  it('keeps a sibling slot rendered when one tool throws', () => {
    render(
      <MockRuntimeProvider>
        <AIToolBoundary toolName="a" toolCallId="1" args={{}} loading={null}>
          <Boom />
        </AIToolBoundary>
        <AIToolBoundary toolName="b" toolCallId="2" args={{}} loading={null}>
          <Ok />
        </AIToolBoundary>
      </MockRuntimeProvider>
    )

    expect(screen.getByText('tool ready')).toBeInTheDocument()
  })

  it('shows the fallback when a lazy tool fails to load', async () => {
    const onToolError = vi.fn()
    const Lazy = lazy<() => ReactNode>(() => Promise.reject(new Error('chunk')))

    const { container } = renderBoundary(<Lazy />, onToolError)

    await waitFor(() =>
      expect(
        container.querySelector(
          '[data-sl-ai-tool-fallback][data-status="error"]'
        )
      ).toBeInTheDocument()
    )
    expect(onToolError).toHaveBeenCalledWith(new Error('chunk'), {
      toolName: 'forecast',
      toolCallId: 'call-1',
    })
  })

  it('resets when toolCallId changes', () => {
    const { rerender, container } = renderBoundary(<Boom />)

    expect(
      container.querySelector('[data-sl-ai-tool-fallback]')
    ).toBeInTheDocument()

    rerender(
      <MockRuntimeProvider>
        <AIToolBoundary
          toolName="forecast"
          toolCallId="call-2"
          args={{}}
          loading={null}
        >
          <Ok />
        </AIToolBoundary>
      </MockRuntimeProvider>
    )

    expect(screen.getByText('tool ready')).toBeInTheDocument()
  })

  it('reports to the latest onToolError after a rerender', () => {
    const first = vi.fn()
    const second = vi.fn()

    function Gate(props: { fail: boolean }) {
      if (props.fail) throw new Error('late')

      return <Ok />
    }

    const view = (fail: boolean, handler: typeof first) => (
      <MockRuntimeProvider onToolError={handler}>
        <AIToolBoundary
          toolName="forecast"
          toolCallId="call-1"
          args={{}}
          loading={null}
        >
          <Gate fail={fail} />
        </AIToolBoundary>
      </MockRuntimeProvider>
    )

    const { rerender } = render(view(false, first))

    rerender(view(true, second))

    expect(first).not.toHaveBeenCalled()
    expect(second).toHaveBeenCalledTimes(1)
  })
})
