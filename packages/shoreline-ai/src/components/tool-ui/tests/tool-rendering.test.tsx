import {
  act,
  describe,
  expect,
  it,
  render,
  screen,
  userEvent,
  waitFor,
} from '@vtex/shoreline-test-utils'
import type { ReactNode } from 'react'

import { useAIContext } from '../../provider/ai-context'
import { useAIThread } from '../../../hooks/use-ai-thread'
import type { RuntimeSnapshot } from '../../../runtime/types'
import {
  MockRuntimeProvider,
  createScriptedTransport,
} from '../../../test-utils'
import type { AIThreadAdapter } from '../../../types/threads'
import type { AIMessagePart } from '../../../types/public'
import { AIMessages } from '../../messages'
import type { AIToolkit } from '../toolkit'

function toolPart(
  name: string,
  toolCallId: string,
  status: 'running' | 'complete' = 'complete',
  args: Record<string, unknown> = {}
): AIMessagePart {
  return { type: 'tool', name, args, status, metadata: { toolCallId } }
}

function snapshot(
  parts: AIMessagePart[],
  status: RuntimeSnapshot['status'] = 'ready'
): RuntimeSnapshot {
  return { parts, status }
}

function Probe() {
  const { canvas } = useAIContext()

  return (
    <div data-testid="canvas">
      {canvas.open ? (canvas.toolCallId ?? 'open') : 'closed'}
    </div>
  )
}

function Controls() {
  const { sendMessage, switchThread } = useAIThread()
  const { closeCanvas } = useAIContext()

  return (
    <>
      <button type="button" onClick={() => sendMessage({ text: 'go' })}>
        send
      </button>
      <button type="button" onClick={() => switchThread('saved')}>
        open saved
      </button>
      <button type="button" onClick={closeCanvas}>
        close canvas
      </button>
    </>
  )
}

function Harness(props: {
  tools: AIToolkit
  steps?: RuntimeSnapshot[]
  gate?: Promise<void>
  threads?: AIThreadAdapter
  children?: ReactNode
}) {
  const { tools, steps = [], gate, threads } = props

  return (
    <MockRuntimeProvider
      tools={tools}
      threads={threads}
      transport={createScriptedTransport(
        steps.length > 0 ? steps : [snapshot([])],
        { waitBeforeLast: gate }
      )}
    >
      <Controls />
      <Probe />
      <AIMessages />
    </MockRuntimeProvider>
  )
}

function gate() {
  let release!: () => void
  const promise = new Promise<void>((resolve) => {
    release = resolve
  })

  return { promise, release }
}

const canvasTools = (extra: Partial<AIToolkit['x']> = {}): AIToolkit => ({
  doc: { mode: 'canvas', render: () => null, defaultOpen: true, ...extra },
})

describe('tool rendering', () => {
  it('renders a widget tool with its props and actions', async () => {
    const seen: Array<Record<string, unknown>> = []
    const tools: AIToolkit = {
      ask: {
        render: (props) => {
          seen.push({ ...props })

          return <span>ask widget</span>
        },
      },
    }

    render(
      <Harness
        tools={tools}
        steps={[snapshot([toolPart('ask', 'c1', 'complete', { q: 'x' })])]}
      />
    )
    await userEvent.click(screen.getByText('send'))

    await screen.findByText('ask widget')
    const last = seen[seen.length - 1] as {
      toolCallId: string
      status: string
      args: { q: string }
      actions: object
    }

    expect(last.toolCallId).toBe('c1')
    expect(last.status).toBe('complete')
    expect(last.args.q).toBe('x')
    expect(last.actions).toBeDefined()
  })

  it('sends a message from actions.sendMessage', async () => {
    const tools: AIToolkit = {
      ask: {
        render: ({ actions }) => (
          <button
            type="button"
            onClick={() => actions.sendMessage({ text: 'Apply 5% off' })}
          >
            apply
          </button>
        ),
      },
    }

    render(
      <Harness tools={tools} steps={[snapshot([toolPart('ask', 'c1')])]} />
    )
    await userEvent.click(screen.getByText('send'))
    await userEvent.click(await screen.findByText('apply'))

    expect(await screen.findByText('Apply 5% off')).toBeTruthy()
  })

  it('renders the default trigger with the entry label for canvas tools', async () => {
    render(
      <Harness
        tools={{
          doc: { mode: 'canvas', label: 'Initiative', render: () => null },
        }}
        steps={[snapshot([toolPart('doc', 'c1')])]}
      />
    )
    await userEvent.click(screen.getByText('send'))

    expect(
      await screen.findByRole('button', { name: 'Open Initiative' })
    ).toBeTruthy()
  })

  it('auto-opens a defaultOpen canvas call during a live run', async () => {
    const { promise, release } = gate()

    render(
      <Harness
        tools={canvasTools()}
        steps={[
          snapshot([toolPart('doc', 'c1', 'running')], 'streaming'),
          snapshot([toolPart('doc', 'c1')]),
        ]}
        gate={promise}
      />
    )
    await userEvent.click(screen.getByText('send'))

    await waitFor(() =>
      expect(screen.getByTestId('canvas').textContent).toBe('c1')
    )
    await act(async () => release())
  })

  it('auto-opens a call that arrives already complete during a live run', async () => {
    const { promise, release } = gate()

    render(
      <Harness
        tools={canvasTools()}
        steps={[
          snapshot([toolPart('doc', 'c1', 'complete')], 'streaming'),
          snapshot([toolPart('doc', 'c1', 'complete')]),
        ]}
        gate={promise}
      />
    )
    await userEvent.click(screen.getByText('send'))

    await waitFor(() =>
      expect(screen.getByTestId('canvas').textContent).toBe('c1')
    )
    await act(async () => release())
  })

  it('does not auto-open calls loaded from history', async () => {
    const threads: AIThreadAdapter = {
      list: async () => [],
      load: async () => [
        {
          id: 'm1',
          createdAt: '2026-05-20T12:00:00.000Z',
          role: 'assistant',
          parts: [toolPart('doc', 'c1')],
        },
      ],
    }

    render(<Harness tools={canvasTools()} threads={threads} />)
    await userEvent.click(screen.getByText('open saved'))

    await screen.findByRole('button', { name: 'Open doc' })
    expect(screen.getByTestId('canvas').textContent).toBe('closed')
  })

  it('does not auto-open a history call when a later run starts', async () => {
    const threads: AIThreadAdapter = {
      list: async () => [],
      load: async () => [
        {
          id: 'm1',
          createdAt: '2026-05-20T12:00:00.000Z',
          role: 'assistant',
          parts: [toolPart('doc', 'c1')],
        },
      ],
    }
    const { promise, release } = gate()

    render(
      <Harness
        tools={canvasTools()}
        threads={threads}
        steps={[snapshot([{ type: 'text', text: 'hi' }])]}
        gate={promise}
      />
    )
    await userEvent.click(screen.getByText('open saved'))
    await screen.findByRole('button', { name: 'Open doc' })

    await userEvent.click(screen.getByText('send'))
    await screen.findByText('go')
    await act(async () => release())

    expect(screen.getByTestId('canvas').textContent).toBe('closed')
  })

  it('does not reopen a call the user closed', async () => {
    const { promise, release } = gate()

    render(
      <Harness
        tools={canvasTools()}
        steps={[
          snapshot([toolPart('doc', 'c1', 'running')], 'streaming'),
          snapshot([toolPart('doc', 'c1')]),
        ]}
        gate={promise}
      />
    )
    await userEvent.click(screen.getByText('send'))
    await waitFor(() =>
      expect(screen.getByTestId('canvas').textContent).toBe('c1')
    )

    await userEvent.click(screen.getByText('close canvas'))
    await act(async () => release())
    await screen.findByRole('button', { name: 'Open doc' })

    expect(screen.getByTestId('canvas').textContent).toBe('closed')
  })

  it('opens the latest defaultOpen call', async () => {
    const { promise, release } = gate()

    render(
      <Harness
        tools={canvasTools()}
        steps={[
          snapshot([toolPart('doc', 'c1', 'running')], 'streaming'),
          snapshot(
            [toolPart('doc', 'c1'), toolPart('doc', 'c2', 'running')],
            'streaming'
          ),
          snapshot([toolPart('doc', 'c1'), toolPart('doc', 'c2')]),
        ]}
        gate={promise}
      />
    )
    await userEvent.click(screen.getByText('send'))

    await waitFor(() =>
      expect(screen.getByTestId('canvas').textContent).toBe('c2')
    )
    await act(async () => release())
  })

  it('two calls to the same tool open and render independently', async () => {
    render(
      <Harness
        tools={{ doc: { mode: 'canvas', render: () => null } }}
        steps={[
          snapshot([
            toolPart('doc', 'c1', 'complete', { n: 1 }),
            toolPart('doc', 'c2', 'complete', { n: 2 }),
          ]),
        ]}
      />
    )
    await userEvent.click(screen.getByText('send'))

    const triggers = await screen.findAllByRole('button', { name: 'Open doc' })

    expect(triggers).toHaveLength(2)

    await userEvent.click(triggers[1])
    expect(screen.getByTestId('canvas').textContent).toBe('c2')

    await userEvent.click(triggers[0])
    expect(screen.getByTestId('canvas').textContent).toBe('c1')
  })

  it('routes an unknown tool to the CoT step or the fallback, as before', async () => {
    render(
      <Harness tools={{}} steps={[snapshot([toolPart('mystery', 'c1')])]} />
    )
    await userEvent.click(screen.getByText('send'))

    await waitFor(() =>
      expect(document.querySelector('[data-sl-ai-reasoning]')).toBeTruthy()
    )
  })

  it('regroups a tool when the toolkit gains its entry', async () => {
    const steps = [snapshot([toolPart('search', 'c1')])]
    const transport = createScriptedTransport(steps)
    const view = (tools: AIToolkit) => (
      <MockRuntimeProvider tools={tools} transport={transport}>
        <Controls />
        <AIMessages />
      </MockRuntimeProvider>
    )
    const empty: AIToolkit = {}
    const withSearch: AIToolkit = {
      search: { render: () => <span>search widget</span> },
    }
    const { rerender } = render(view(empty))

    await userEvent.click(screen.getByText('send'))
    await waitFor(() =>
      expect(document.querySelector('[data-sl-ai-reasoning]')).toBeTruthy()
    )
    expect(screen.queryByText('search widget')).toBeNull()

    rerender(view(withSearch))

    expect(await screen.findByText('search widget')).toBeTruthy()
  })

  it('passes an empty args object while the call starts', async () => {
    const seen: unknown[] = []

    render(
      <Harness
        tools={{
          ask: {
            render: (props) => {
              seen.push(props.args)

              return <span>ask widget</span>
            },
          },
        }}
        steps={[snapshot([toolPart('ask', 'c1', 'running')])]}
      />
    )
    await userEvent.click(screen.getByText('send'))

    await screen.findByText('ask widget')
    expect(seen[seen.length - 1]).toEqual({})
  })
})
