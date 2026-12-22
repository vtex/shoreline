import {
  act,
  describe,
  expect,
  it,
  renderHook,
  waitFor,
} from '@vtex/shoreline-test-utils'
import { useMemo, type ReactNode } from 'react'
import { vi } from 'vitest'

import { AIProvider } from '../../components/provider/ai-provider'
import { useAIStatus } from '../../hooks/use-ai-status'
import { useAIThread } from '../../hooks/use-ai-thread'
import type { AIMessage, AIThreadData } from '../../types/public'
import type { AIRuntime } from '../../types/runtime'
import type { AIThreadAdapter } from '../../types/threads'
import { createRuntimeBuilder } from '../builder'
import { resumeThreadRun } from '../resume-run'
import type { RunObserver } from '../run-observer'
import { getRuntimeCore } from '../runtime-core'
import type { RuntimeSnapshot, StreamTransport } from '../types'
import { useRuntime } from '../use-runtime'

const HISTORY: AIMessage[] = [
  {
    id: 'user-1',
    role: 'user',
    createdAt: '2026-01-01T00:00:00Z',
    parts: [{ type: 'text', text: 'hello' }],
  },
]

function threadsWith(history: AIMessage[]): AIThreadAdapter {
  return {
    list: async (): Promise<AIThreadData[]> => [],
    load: async () => history,
  }
}

function text(value: string): RuntimeSnapshot['parts'] {
  return [{ type: 'text', text: value }]
}

function textOf(message: AIMessage | undefined): string {
  return (message?.parts ?? [])
    .map((part) => (part.type === 'text' ? part.text : ''))
    .join('')
}

/** A transport whose `run` is never used by these tests. */
function transportWith(
  resumeRun?: StreamTransport['resumeRun']
): StreamTransport {
  return {
    // biome-ignore lint/correctness/useYield: not used
    async *run() {
      return { parts: [], status: 'ready' }
    },
    ...(resumeRun && { resumeRun }),
  }
}

/**
 * Opens the thread `t1` with `history` and gives its runtime. The probe the
 * provider makes when the thread opens resolves `null`, so each test drives
 * `resumeThreadRun` by itself.
 */
async function setup(transport: StreamTransport, history = HISTORY) {
  const threads = threadsWith(history)

  const holder: { runtime: AIRuntime | null } = { runtime: null }
  const gate = { open: false }
  const { resumeRun } = transport
  const gated: StreamTransport = {
    ...transport,
    ...(resumeRun && {
      resumeRun: (input) =>
        gate.open ? resumeRun.call(transport, input) : Promise.resolve(null),
    }),
  }

  function Harness({ children }: { children: ReactNode }) {
    const built = useMemo(
      () => createRuntimeBuilder().transport(gated).build(),
      []
    )
    const runtime = useRuntime(built)

    holder.runtime = runtime

    return (
      <AIProvider runtime={runtime} threadId="t1" threads={threads}>
        {children}
      </AIProvider>
    )
  }

  const rendered = renderHook(
    () => ({ status: useAIStatus(), thread: useAIThread() }),
    { wrapper: Harness }
  )

  await waitFor(() =>
    expect(rendered.result.current.thread.messages).toHaveLength(history.length)
  )
  // The provider probes right after the history is applied.
  await act(async () => {})

  gate.open = true

  const runtime = holder.runtime as AIRuntime
  const observer: RunObserver = {
    onRunStart: vi.fn(),
    onSnapshot: vi.fn(),
    onRunEnd: vi.fn(),
  }

  getRuntimeCore(runtime).observers.add(observer)

  return { ...rendered, runtime, observer }
}

function lastMessage(messages: AIMessage[]): AIMessage | undefined {
  return messages[messages.length - 1]
}

/** Status of the last message as the thread keeps it. */
function lastStatus(runtime: AIRuntime) {
  const { messages } = getRuntimeCore(runtime).engine.thread.getState()

  return messages[messages.length - 1]?.status
}

describe('resumeThreadRun', () => {
  it("returns 'none' without calling the engine when the transport has no resumeRun", async () => {
    const { runtime } = await setup(transportWith())
    const { engine } = getRuntimeCore(runtime)
    const resume = vi.spyOn(engine.thread, 'resumeRun')

    const outcome = await resumeThreadRun(runtime, {
      threadId: 't1',
      abortSignal: new AbortController().signal,
    })

    expect(outcome).toBe('none')
    expect(resume).not.toHaveBeenCalled()
  })

  it("returns 'none' when resumeRun resolves null", async () => {
    const resumeRun = vi.fn(async () => null)
    const { runtime, result } = await setup(transportWith(resumeRun))
    const { engine } = getRuntimeCore(runtime)
    const resume = vi.spyOn(engine.thread, 'resumeRun')

    const outcome = await resumeThreadRun(runtime, {
      threadId: 't1',
      abortSignal: new AbortController().signal,
    })

    expect(outcome).toBe('none')
    expect(resumeRun).toHaveBeenCalledWith(
      expect.objectContaining({ threadId: 't1' })
    )
    expect(resume).not.toHaveBeenCalled()
    expect(result.current.thread.messages).toHaveLength(1)
  })

  it('streams the resumed snapshots into the thread as a run', async () => {
    let release: () => void = () => {}
    const gate = new Promise<void>((resolve) => {
      release = resolve
    })
    const transport = transportWith(async () =>
      (async function* () {
        yield { parts: text('Hel'), status: 'streaming' as const }
        await gate

        return { parts: text('Hello'), status: 'ready' as const }
      })()
    )
    const { runtime, result, observer } = await setup(transport)

    let outcome: Promise<string> = Promise.resolve('')

    act(() => {
      outcome = resumeThreadRun(runtime, {
        threadId: 't1',
        abortSignal: new AbortController().signal,
      })
    })

    await waitFor(() => {
      expect(result.current.status.isLoading).toBe(true)
      expect(textOf(lastMessage(result.current.thread.messages))).toBe('Hel')
    })
    expect(getRuntimeCore(runtime).engine.thread.getState().isRunning).toBe(
      true
    )

    await act(async () => {
      release()
      await outcome
    })

    await expect(outcome).resolves.toBe('ended')

    const last = lastMessage(result.current.thread.messages)

    expect(result.current.thread.messages).toHaveLength(2)
    expect(last?.role).toBe('assistant')
    expect(textOf(last)).toBe('Hello')
    expect(result.current.status.status).toBe('ready')
    expect(observer.onRunStart).toHaveBeenCalledTimes(1)
    expect(observer.onRunStart).toHaveBeenCalledWith(
      expect.objectContaining({ threadId: 't1' })
    )
    expect(observer.onSnapshot).toHaveBeenCalledTimes(2)
    expect(observer.onRunEnd).toHaveBeenCalledTimes(1)
    expect(observer.onRunEnd).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({ status: 'ready', cancelled: false })
    )
  })

  it('the resumed assistant message gets a runtime id', async () => {
    const transport = transportWith(async () =>
      (async function* () {
        yield { parts: text('a'), status: 'streaming' as const }

        return {
          parts: text('ab'),
          status: 'ready' as const,
          messageId: 'backend-1',
        }
      })()
    )
    const { runtime, result, observer } = await setup(transport)

    await act(async () => {
      await resumeThreadRun(runtime, {
        threadId: 't1',
        abortSignal: new AbortController().signal,
      })
    })

    const last = lastMessage(result.current.thread.messages)
    const runId = vi.mocked(observer.onRunStart).mock.calls[0][0].runId

    expect(last?.id).toBe(runId)
    expect(last?.id).not.toBe('backend-1')
    expect(last?.id).not.toBe('user-1')
    expect(last?.metadata?.messageId).toBe('backend-1')
    expect(getRuntimeCore(runtime).lastRun.current).toEqual({
      runId,
      threadId: 't1',
    })
  })

  it("aborting the signal ends the run and returns 'aborted'", async () => {
    const controller = new AbortController()
    const transport = transportWith(async () =>
      (async function* () {
        yield { parts: text('partial'), status: 'streaming' as const }
        await new Promise(() => {})

        return { parts: [], status: 'ready' as const }
      })()
    )
    const { runtime, result, observer } = await setup(transport)

    let outcome: Promise<string> = Promise.resolve('')

    act(() => {
      outcome = resumeThreadRun(runtime, {
        threadId: 't1',
        abortSignal: controller.signal,
      })
    })

    await waitFor(() =>
      expect(textOf(lastMessage(result.current.thread.messages))).toBe(
        'partial'
      )
    )

    await act(async () => {
      controller.abort()
      await outcome
    })

    await expect(outcome).resolves.toBe('aborted')
    expect(result.current.status.isLoading).toBe(false)
    expect(textOf(lastMessage(result.current.thread.messages))).toBe('partial')
    expect(lastStatus(runtime)).toEqual(
      expect.objectContaining({ type: 'incomplete', reason: 'cancelled' })
    )
    expect(observer.onRunEnd).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({ cancelled: true })
    )
  })

  it("stopGeneration during a resumed run returns 'aborted'", async () => {
    const transport = transportWith(async () =>
      (async function* () {
        yield { parts: text('partial'), status: 'streaming' as const }
        await new Promise(() => {})

        return { parts: [], status: 'ready' as const }
      })()
    )
    const { runtime, result } = await setup(transport)

    let outcome: Promise<string> = Promise.resolve('')

    act(() => {
      outcome = resumeThreadRun(runtime, {
        threadId: 't1',
        abortSignal: new AbortController().signal,
      })
    })

    await waitFor(() => expect(result.current.status.isLoading).toBe(true))

    await act(async () => {
      result.current.thread.stopGeneration()
      await outcome
    })

    await expect(outcome).resolves.toBe('aborted')
    expect(lastStatus(runtime)).toEqual(
      expect.objectContaining({ type: 'incomplete', reason: 'cancelled' })
    )
  })

  it("a final error snapshot returns 'ended'", async () => {
    const transport = transportWith(async () =>
      (async function* () {
        yield { parts: text('half'), status: 'streaming' as const }

        return {
          parts: text('half'),
          status: 'error' as const,
          errorMessage: 'bad gateway',
        }
      })()
    )
    const { runtime, result } = await setup(transport)

    let outcome: Promise<string> = Promise.resolve('')

    await act(async () => {
      outcome = resumeThreadRun(runtime, {
        threadId: 't1',
        abortSignal: new AbortController().signal,
      })
      await outcome
    })

    await expect(outcome).resolves.toBe('ended')
    await waitFor(() =>
      expect(result.current.status.error?.message).toBe('bad gateway')
    )
  })

  it("a throwing generator returns 'failed' with the received parts kept", async () => {
    const transport = transportWith(async () =>
      (async function* () {
        yield { parts: text('half'), status: 'streaming' as const }
        throw new Error('stream lost')
      })()
    )
    const { runtime, result, observer } = await setup(transport)

    let outcome: Promise<string> = Promise.resolve('')

    await act(async () => {
      outcome = resumeThreadRun(runtime, {
        threadId: 't1',
        abortSignal: new AbortController().signal,
      })
      await outcome
    })

    await expect(outcome).resolves.toBe('failed')
    expect(textOf(lastMessage(result.current.thread.messages))).toBe('half')
    expect(lastStatus(runtime)).toEqual(
      expect.objectContaining({ type: 'incomplete', reason: 'error' })
    )
    expect(observer.onRunEnd).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({ status: 'error', error: 'stream lost' })
    )
    await waitFor(() => {
      expect(result.current.status.status).toBe('error')
      expect(result.current.status.error?.message).toBe('stream lost')
    })
  })

  it('a throwing generator keeps the messageId reported before the throw', async () => {
    const transport = transportWith(async () =>
      (async function* () {
        yield {
          parts: text('half'),
          status: 'streaming' as const,
          messageId: 'backend-1',
        }
        throw new Error('stream lost')
      })()
    )
    const { runtime, result } = await setup(transport)

    await act(async () => {
      await resumeThreadRun(runtime, {
        threadId: 't1',
        abortSignal: new AbortController().signal,
      })
    })

    const last = lastMessage(result.current.thread.messages)

    expect(textOf(last)).toBe('half')
    expect(lastStatus(runtime)).toEqual(
      expect.objectContaining({ type: 'incomplete', reason: 'error' })
    )
    expect(last?.metadata?.messageId).toBe('backend-1')
  })

  it('rejects when resumeRun rejects', async () => {
    const transport = transportWith(async () => {
      throw new Error('probe failed')
    })
    const { runtime } = await setup(transport)

    let message = ''

    try {
      await resumeThreadRun(runtime, {
        threadId: 't1',
        abortSignal: new AbortController().signal,
      })
    } catch (error) {
      message = (error as Error).message
    }

    expect(message).toBe('probe failed')
  })

  it('drops a generator that arrives after the signal aborted', async () => {
    const controller = new AbortController()
    const transport = transportWith(async () => {
      controller.abort()

      return (async function* () {
        yield { parts: text('late'), status: 'streaming' as const }

        return { parts: [], status: 'ready' as const }
      })()
    })
    const { runtime, result } = await setup(transport)

    const outcome = await resumeThreadRun(runtime, {
      threadId: 't1',
      abortSignal: controller.signal,
    })

    expect(outcome).toBe('aborted')
    expect(result.current.thread.messages).toHaveLength(1)
  })

  it('attaches the resumed message after the last message of the thread', async () => {
    const history: AIMessage[] = [
      ...HISTORY,
      {
        id: 'asst-0',
        role: 'assistant',
        createdAt: '2026-01-01T00:00:01Z',
        parts: [{ type: 'text', text: 'earlier answer' }],
      },
    ]
    const transport = transportWith(async () =>
      // biome-ignore lint/correctness/useYield: ends right away
      (async function* () {
        return { parts: text('resumed'), status: 'ready' as const }
      })()
    )
    const { runtime, result } = await setup(transport, history)

    await act(async () => {
      await resumeThreadRun(runtime, {
        threadId: 't1',
        abortSignal: new AbortController().signal,
      })
    })

    const { engine } = getRuntimeCore(runtime)
    const messages = engine.thread.getState().messages
    const resumed = messages[messages.length - 1]

    expect(result.current.thread.messages.map(textOf)).toEqual([
      'hello',
      'earlier answer',
      'resumed',
    ])
    expect(engine.thread.getMessageById(resumed.id).getState().parentId).toBe(
      'asst-0'
    )
  })

  it('does not resume while a live run owns the thread', async () => {
    let releaseProbe: () => void = () => {}
    const probe = new Promise<void>((resolve) => {
      releaseProbe = resolve
    })
    let releaseRun: () => void = () => {}
    const live = new Promise<void>((resolve) => {
      releaseRun = resolve
    })
    const resumed = (async function* () {
      yield { parts: text('resumed'), status: 'streaming' as const }

      return { parts: text('resumed'), status: 'ready' as const }
    })()
    const close = vi.spyOn(resumed, 'return')
    const transport: StreamTransport = {
      async *run() {
        yield { parts: text('live'), status: 'streaming' }
        await live

        return { parts: text('live done'), status: 'ready' }
      },
      async resumeRun() {
        await probe

        return resumed
      },
    }
    const { runtime, result, observer } = await setup(transport)

    let outcome: Promise<string> = Promise.resolve('')

    act(() => {
      outcome = resumeThreadRun(runtime, {
        threadId: 't1',
        abortSignal: new AbortController().signal,
      })
    })
    act(() => {
      result.current.thread.sendMessage({ text: 'again' })
    })
    await waitFor(() =>
      expect(textOf(lastMessage(result.current.thread.messages))).toBe('live')
    )

    await act(async () => {
      releaseProbe()
      await outcome
    })

    await expect(outcome).resolves.toBe('aborted')
    expect(close).toHaveBeenCalled()
    expect(observer.onRunStart).toHaveBeenCalledTimes(1)

    await act(async () => {
      releaseRun()
    })
    await waitFor(() => expect(result.current.status.status).toBe('ready'))
    expect(result.current.thread.messages.map(textOf)).toEqual([
      'hello',
      'again',
      'live done',
    ])
  })

  it('calls onAttach once before the run starts, and not for a dropped probe', async () => {
    const order: string[] = []
    const transport = transportWith(async () =>
      // biome-ignore lint/correctness/useYield: ends right away
      (async function* () {
        return { parts: text('done'), status: 'ready' as const }
      })()
    )
    const { runtime, observer } = await setup(transport)

    vi.mocked(observer.onRunStart).mockImplementation(() => {
      order.push('start')
    })

    await act(async () => {
      await resumeThreadRun(
        runtime,
        { threadId: 't1', abortSignal: new AbortController().signal },
        { onAttach: () => order.push('attach') }
      )
    })

    expect(order).toEqual(['attach', 'start'])

    const aborted = new AbortController()
    const onAttach = vi.fn()

    aborted.abort()

    const outcome = await resumeThreadRun(
      runtime,
      { threadId: 't1', abortSignal: aborted.signal },
      { onAttach }
    )

    expect(outcome).toBe('aborted')
    expect(onAttach).not.toHaveBeenCalled()
  })

  it('a late abort does not relabel a run that already ended', async () => {
    const controller = new AbortController()
    const transport = transportWith(async () =>
      // biome-ignore lint/correctness/useYield: ends right away
      (async function* () {
        return { parts: text('done'), status: 'ready' as const }
      })()
    )
    const { runtime, observer } = await setup(transport)

    vi.mocked(observer.onRunEnd).mockImplementation(() => controller.abort())

    let outcome: Promise<string> = Promise.resolve('')

    await act(async () => {
      outcome = resumeThreadRun(runtime, {
        threadId: 't1',
        abortSignal: controller.signal,
      })
      await outcome
    })

    await expect(outcome).resolves.toBe('ended')
    expect(lastStatus(runtime)?.type).toBe('complete')
  })
})
