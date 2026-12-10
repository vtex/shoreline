import { useMemo, type ReactNode } from 'react'
import { act, describe, expect, it, render } from '@vtex/shoreline-test-utils'

import { AIProvider } from '../components/provider'
import { useAIContextInternal } from '../components/provider/ai-context'
import { useToolActions } from '../components/tool-ui/use-tool-actions'
import { useAIThread } from '../hooks/use-ai-thread'
import { createRuntimeBuilder } from '../runtime/builder'
import { useRuntime } from '../runtime/use-runtime'
import { createMockStreamTransport } from '../test-utils'

interface Handles {
  context?: ReturnType<typeof useAIContextInternal>
  thread?: ReturnType<typeof useAIThread>
  actions?: ReturnType<typeof useToolActions>
}

function Provider(props: { children: ReactNode; threadId?: string }) {
  const built = useMemo(
    () =>
      createRuntimeBuilder()
        .transport(createMockStreamTransport({ delayMs: 0 }))
        .build(),
    []
  )
  const runtime = useRuntime(built)

  return (
    <AIProvider runtime={runtime} threadId={props.threadId}>
      {props.children}
    </AIProvider>
  )
}

function Probe(props: { handles: Handles }) {
  const { handles } = props

  handles.context = useAIContextInternal()
  handles.thread = useAIThread()
  handles.actions = useToolActions({
    toolName: 'doc',
    toolCallId: 'c2',
    args: { a: 1 },
    status: 'running',
  })

  return null
}

function setup() {
  const handles: Handles = {}

  render(
    <Provider>
      <Probe handles={handles} />
    </Provider>
  )

  return handles
}

describe('AIProvider canvas', () => {
  it('opens the canvas for a target and closes it', () => {
    const handles = setup()

    act(() => {
      handles.context?.openCanvas({ toolName: 'doc', toolCallId: 'c1' })
    })

    expect(handles.context?.canvas).toMatchObject({
      open: true,
      toolName: 'doc',
      toolCallId: 'c1',
    })

    act(() => {
      handles.context?.closeCanvas()
    })

    expect(handles.context?.canvas.open).toBe(false)
  })

  it('closes the canvas when the thread changes', () => {
    const handles = setup()

    act(() => {
      handles.context?.openCanvas({ toolName: 'doc', toolCallId: 'c1' })
    })
    expect(handles.context?.canvas.open).toBe(true)

    act(() => {
      handles.thread?.switchThread('other')
    })

    expect(handles.context?.canvas.open).toBe(false)
  })

  it('claims an auto-open id only once until the thread changes', () => {
    const handles = setup()

    expect(handles.context?.claimAutoOpen('c1')).toBe(true)
    expect(handles.context?.claimAutoOpen('c1')).toBe(false)

    act(() => {
      handles.thread?.createThread()
    })

    expect(handles.context?.claimAutoOpen('c1')).toBe(true)
  })

  it('actions.openCanvas without a target opens the calling tool', () => {
    const handles = setup()

    act(() => {
      handles.actions?.openCanvas()
    })

    expect(handles.context?.canvas).toMatchObject({
      open: true,
      toolName: 'doc',
      toolCallId: 'c2',
      args: { a: 1 },
      status: 'running',
    })
  })

  it('actions.openCanvas with a target opens that target', () => {
    const handles = setup()

    act(() => {
      handles.actions?.openCanvas({ toolName: 'other', toolCallId: 'x' })
    })

    expect(handles.context?.canvas.toolName).toBe('other')
    expect(handles.context?.canvas.toolCallId).toBe('x')
  })

  it('resets the canvas and the auto-open ids when a controlled threadId changes', () => {
    const handles: Handles = {}
    const { rerender } = render(
      <Provider threadId="a">
        <Probe handles={handles} />
      </Provider>
    )

    act(() => {
      handles.context?.openCanvas({ toolName: 'doc', toolCallId: 'c1' })
    })
    expect(handles.context?.claimAutoOpen('c1')).toBe(true)
    expect(handles.context?.canvas.open).toBe(true)

    rerender(
      <Provider threadId="b">
        <Probe handles={handles} />
      </Provider>
    )

    expect(handles.context?.canvas.open).toBe(false)
    expect(handles.context?.claimAutoOpen('c1')).toBe(true)
  })
})
