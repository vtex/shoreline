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
import { vi } from 'vitest'

import { useAIContext } from '../../provider/ai-context'
import { useAIThread } from '../../../hooks/use-ai-thread'
import type { RuntimeSnapshot } from '../../../runtime/types'
import {
  MockRuntimeProvider,
  createScriptedTransport,
} from '../../../test-utils'
import type { AIMessagePart } from '../../../types/public'
import { AIMessages } from '../../messages'
import { AICanvas } from '../ai-canvas'
import type { AIToolkit } from '../toolkit'

function toolPart(
  name: string,
  toolCallId: string,
  status: 'running' | 'complete' = 'complete',
  args: Record<string, unknown> = {},
  output?: unknown
): AIMessagePart {
  return { type: 'tool', name, args, status, output, metadata: { toolCallId } }
}

function snapshot(
  parts: AIMessagePart[],
  status: RuntimeSnapshot['status'] = 'ready'
): RuntimeSnapshot {
  return { parts, status }
}

function Controls(props: { open?: Record<string, unknown> }) {
  const { sendMessage } = useAIThread()
  const { openCanvas } = useAIContext()

  return (
    <>
      <button type="button" onClick={() => sendMessage({ text: 'go' })}>
        send
      </button>
      <button
        type="button"
        onClick={() => openCanvas(props.open as { toolName: string })}
      >
        open
      </button>
    </>
  )
}

function gate() {
  let release!: () => void
  const promise = new Promise<void>((resolve) => {
    release = resolve
  })

  return { promise, release }
}

function Harness(props: {
  tools: AIToolkit
  steps?: RuntimeSnapshot[]
  gate?: Promise<void>
  open?: Record<string, unknown>
}) {
  const { tools, steps = [snapshot([])], open } = props

  return (
    <MockRuntimeProvider
      tools={tools}
      transport={createScriptedTransport(steps, { waitBeforeLast: props.gate })}
    >
      <Controls open={open} />
      <AIMessages />
      <AICanvas />
    </MockRuntimeProvider>
  )
}

describe('AICanvas live part', () => {
  it('follows the call from running to complete', async () => {
    const { promise, release } = gate()
    const tools: AIToolkit = {
      doc: {
        mode: 'canvas',
        defaultOpen: true,
        render: ({ status, result }) => (
          <span>{status === 'running' ? 'running' : String(result)}</span>
        ),
      },
    }

    render(
      <Harness
        tools={tools}
        steps={[
          snapshot([toolPart('doc', 'c1', 'running')], 'streaming'),
          snapshot([toolPart('doc', 'c1', 'complete', {}, 'the result')]),
        ]}
        gate={promise}
      />
    )
    await userEvent.click(screen.getByText('send'))

    await waitFor(() =>
      expect(
        document.querySelector('[data-sl-ai-canvas-body]')?.textContent
      ).toBe('running')
    )
    await act(async () => release())

    await waitFor(() =>
      expect(
        document.querySelector('[data-sl-ai-canvas-body]')?.textContent
      ).toBe('the result')
    )
  })

  it('shows the result while the message is still streaming', async () => {
    const { promise, release } = gate()
    const tools: AIToolkit = {
      doc: {
        mode: 'canvas',
        defaultOpen: true,
        render: ({ status, result }) => (
          <span>{status === 'running' ? 'running' : String(result)}</span>
        ),
      },
    }
    const body = () =>
      document.querySelector('[data-sl-ai-canvas-body]')?.textContent

    render(
      <Harness
        tools={tools}
        steps={[
          snapshot([toolPart('doc', 'c1', 'running')], 'streaming'),
          snapshot(
            [
              toolPart('doc', 'c1', 'complete', {}, 'the result'),
              { type: 'text', text: 'more' },
            ],
            'streaming'
          ),
          snapshot([toolPart('doc', 'c1', 'complete', {}, 'the result')]),
        ]}
        gate={promise}
      />
    )
    await userEvent.click(screen.getByText('send'))

    await waitFor(() => expect(body()).toBe('the result'))
    expect(screen.getByText('more')).toBeTruthy()
    await act(async () => release())
  })

  it('renders stored args when the call is not in the thread', async () => {
    const seen: Array<Record<string, unknown>> = []
    const tools: AIToolkit = {
      doc: {
        mode: 'canvas',
        render: (props) => {
          seen.push({ ...props })

          return <span>doc body</span>
        },
      },
    }

    render(
      <Harness tools={tools} open={{ toolName: 'doc', args: { id: '42' } }} />
    )
    await userEvent.click(screen.getByText('open'))

    await screen.findByText('doc body')
    const last = seen[seen.length - 1] as {
      args: { id: string }
      status: string
    }

    expect(last.args.id).toBe('42')
    expect(last.status).toBe('complete')
  })

  it('renders nothing for a tool name missing from the toolkit', async () => {
    render(<Harness tools={{}} open={{ toolName: 'missing' }} />)
    await userEvent.click(screen.getByText('open'))

    expect(document.querySelector('[data-sl-ai-canvas]')).toBeNull()
  })

  it('keeps the canvas open when its tool throws and shows the fallback', async () => {
    const tools: AIToolkit = {
      doc: {
        mode: 'canvas',
        render: () => {
          throw new Error('boom')
        },
      },
    }
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})

    render(<Harness tools={tools} open={{ toolName: 'doc' }} />)
    await userEvent.click(screen.getByText('open'))

    await waitFor(() =>
      expect(document.querySelector('[data-sl-ai-canvas]')).toBeTruthy()
    )
    expect(await screen.findByText(/boom/)).toBeTruthy()
    spy.mockRestore()
  })

  it('labels the canvas with the entry label', async () => {
    render(
      <Harness
        tools={{
          doc: { mode: 'canvas', label: 'Initiative', render: () => null },
        }}
        open={{ toolName: 'doc' }}
      />
    )
    await userEvent.click(screen.getByText('open'))

    expect(
      await screen.findByRole('complementary', { name: 'Canvas: Initiative' })
    ).toBeTruthy()
  })
})
