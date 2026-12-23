import {
  act,
  describe,
  expect,
  it,
  renderHook,
  waitFor,
} from '@vtex/shoreline-test-utils'
import { StrictMode, useMemo, type ReactNode } from 'react'
import { vi } from 'vitest'

import { AIProvider } from '../components/provider/ai-provider'
import { useAIStatus } from '../hooks/use-ai-status'
import { useAIThread } from '../hooks/use-ai-thread'
import { createRuntimeBuilder } from '../runtime/builder'
import { getRuntimeCore } from '../runtime/runtime-core'
import type {
  RuntimeResumeInput,
  RuntimeSnapshot,
  StreamTransport,
} from '../runtime/types'
import { useRuntime } from '../runtime/use-runtime'
import type { AIMessage, AIThreadData, AIThreadError } from '../types/public'
import type { AIRuntime } from '../types/runtime'
import type { AIThreadAdapter } from '../types/threads'

type ResumeRun = NonNullable<StreamTransport['resumeRun']>
type Resumed = AsyncGenerator<RuntimeSnapshot, RuntimeSnapshot>
type Load = NonNullable<AIThreadAdapter['load']>

const HISTORY: AIMessage[] = [
  {
    id: 'user-1',
    role: 'user',
    createdAt: '2026-01-01T00:00:00Z',
    parts: [{ type: 'text', text: 'hello' }],
  },
]

const SAVED: AIMessage[] = [
  ...HISTORY,
  {
    id: 'asst-saved',
    role: 'assistant',
    createdAt: '2026-01-01T00:00:01Z',
    parts: [{ type: 'text', text: 'Hello saved' }],
  },
]

const OTHER_HISTORY: AIMessage[] = [
  {
    id: 'other-1',
    role: 'user',
    createdAt: '2026-01-02T00:00:00Z',
    parts: [{ type: 'text', text: 'other thread' }],
  },
]

function text(value: string): RuntimeSnapshot['parts'] {
  return [{ type: 'text', text: value }]
}

function textOf(message: AIMessage): string {
  return message.parts
    .map((part) => (part.type === 'text' ? part.text : ''))
    .join('')
}

function deferred<T>() {
  let resolve: (value: T) => void = () => {}
  let reject: (cause: unknown) => void = () => {}
  const promise = new Promise<T>((onResolve, onReject) => {
    resolve = onResolve
    reject = onReject
  })

  return { promise, resolve, reject }
}

/** Lets pending promises and timers settle. */
async function flush() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0))
  })
}

/** A resumed run that yields `partial`, waits for `gate` and ends with `final`. */
function resumedRun(
  partial: string,
  gate: Promise<unknown>,
  final = partial
): Resumed {
  return (async function* () {
    yield { parts: text(partial), status: 'streaming' as const }
    await gate

    return { parts: text(final), status: 'ready' as const }
  })()
}

/** A resumed run that yields `partial` and waits until it is aborted. */
function endlessRun(partial: string, input: RuntimeResumeInput): Resumed {
  return (async function* () {
    yield { parts: text(partial), status: 'streaming' as const }
    await new Promise<void>((resolve) => {
      input.abortSignal.addEventListener('abort', () => resolve())
    })

    return { parts: [], status: 'ready' as const }
  })()
}

function threadsWith(load?: Load): AIThreadAdapter {
  return {
    list: async (): Promise<AIThreadData[]> => [],
    ...(load && { load }),
  }
}

interface SetupOptions {
  resumeRun: ResumeRun
  threads: AIThreadAdapter
  onRunError?: (error: AIThreadError) => void
  threadId?: string
  strict?: boolean
  /** Receives the runtime of the provider. */
  holder?: { runtime: AIRuntime | null }
}

function setup(options: SetupOptions) {
  const { resumeRun, threads, onRunError, threadId, strict, holder } = options
  const transport: StreamTransport = {
    async *run() {
      yield { parts: text('live'), status: 'streaming' }

      return { parts: text('live done'), status: 'ready' }
    },
    resumeRun,
  }

  function Harness({ children }: { children: ReactNode }) {
    const built = useMemo(
      () => createRuntimeBuilder().transport(transport).build(),
      []
    )
    const runtime = useRuntime(built)

    if (holder) holder.runtime = runtime

    const provider = (
      <AIProvider
        runtime={runtime}
        threads={threads}
        onRunError={onRunError}
        {...(threadId !== undefined && { threadId })}
      >
        {children}
      </AIProvider>
    )

    return strict ? <StrictMode>{provider}</StrictMode> : provider
  }

  return renderHook(() => ({ status: useAIStatus(), thread: useAIThread() }), {
    wrapper: Harness,
  })
}

describe('AIProvider resumes a run when a thread opens', () => {
  it('resumes after load when the transport has a run in progress', async () => {
    const gate = deferred<void>()
    const calls: string[] = []
    const load = vi.fn(async () => {
      calls.push('load')

      return HISTORY
    })
    const resumeRun = vi.fn(async (input: RuntimeResumeInput) => {
      calls.push(`resume:${input.threadId}`)

      return resumedRun('Hel', gate.promise)
    })
    const { result } = setup({ resumeRun, threads: threadsWith(load) })

    act(() => {
      result.current.thread.switchThread('t1')
    })

    await waitFor(() => {
      expect(result.current.status.status).toBe('streaming')
      expect(result.current.thread.messages.map(textOf)).toEqual([
        'hello',
        'Hel',
      ])
    })
    expect(calls).toEqual(['load', 'resume:t1'])

    await act(async () => {
      gate.resolve()
    })
  })

  it('replaces the messages with a reload when the resumed run ends by itself', async () => {
    const gate = deferred<void>()
    const load = vi
      .fn<Load>()
      .mockResolvedValueOnce(HISTORY)
      .mockResolvedValueOnce(SAVED)
    const signals: AbortSignal[] = []
    const resumeRun = vi.fn(async (input: RuntimeResumeInput) => {
      signals.push(input.abortSignal)

      return resumedRun('Hel', gate.promise, 'Hello')
    })
    const { result } = setup({ resumeRun, threads: threadsWith(load) })

    act(() => {
      result.current.thread.switchThread('t1')
    })
    await waitFor(() => expect(result.current.status.status).toBe('streaming'))

    await act(async () => {
      gate.resolve()
    })

    await waitFor(() =>
      expect(result.current.thread.messages.map(textOf)).toEqual([
        'hello',
        'Hello saved',
      ])
    )
    await flush()

    expect(load).toHaveBeenCalledTimes(2)
    expect(load).toHaveBeenLastCalledWith('t1', expect.anything())
    // The resumed run is over: its signal aborts.
    expect(signals[0].aborted).toBe(true)
    expect(result.current.thread.messages.map((message) => message.id)).toEqual(
      ['user-1', 'asst-saved']
    )
    expect(result.current.status.status).toBe('ready')
  })

  it('does not reload when the resumed run is aborted by a cancel', async () => {
    const load = vi.fn(async () => HISTORY)
    const signals: AbortSignal[] = []
    const resumeRun = vi.fn(async (input: RuntimeResumeInput) => {
      signals.push(input.abortSignal)

      return endlessRun('partial', input)
    })
    const { result } = setup({ resumeRun, threads: threadsWith(load) })

    act(() => {
      result.current.thread.switchThread('t1')
    })
    await waitFor(() => expect(result.current.status.status).toBe('streaming'))

    act(() => {
      result.current.thread.stopGeneration()
    })
    await waitFor(() => expect(result.current.status.isLoading).toBe(false))
    await flush()

    expect(signals[0].aborted).toBe(true)
    expect(load).toHaveBeenCalledTimes(1)
    expect(result.current.thread.messages.map(textOf)).toEqual([
      'hello',
      'partial',
    ])
  })

  it('does not reload when the resumed run is aborted by a thread switch', async () => {
    const load = vi.fn(async (id: string) =>
      id === 't1' ? HISTORY : OTHER_HISTORY
    )
    const signals: AbortSignal[] = []
    const resumeRun = vi.fn(async (input: RuntimeResumeInput) => {
      signals.push(input.abortSignal)

      return input.threadId === 't1' ? endlessRun('partial', input) : null
    })
    const { result } = setup({ resumeRun, threads: threadsWith(load) })

    act(() => {
      result.current.thread.switchThread('t1')
    })
    await waitFor(() => expect(result.current.status.status).toBe('streaming'))

    act(() => {
      result.current.thread.switchThread('t2')
    })
    await waitFor(() =>
      expect(result.current.thread.messages.map(textOf)).toEqual([
        'other thread',
      ])
    )
    await flush()

    expect(signals[0].aborted).toBe(true)
    expect(load.mock.calls.map(([id]) => id)).toEqual(['t1', 't2'])
    expect(result.current.status.isLoading).toBe(false)
    expect(result.current.thread.messages.map(textOf)).toEqual(['other thread'])
  })

  it('does not reload when the resumed run fails', async () => {
    const load = vi.fn(async () => HISTORY)
    const signals: AbortSignal[] = []
    const resumeRun = vi.fn(async (input: RuntimeResumeInput) => {
      signals.push(input.abortSignal)

      return (async function* () {
        yield { parts: text('half'), status: 'streaming' as const }
        throw new Error('stream lost')
      })()
    })
    const { result } = setup({ resumeRun, threads: threadsWith(load) })

    act(() => {
      result.current.thread.switchThread('t1')
    })
    await waitFor(() => expect(result.current.status.status).toBe('error'))
    await flush()

    expect(signals[0].aborted).toBe(true)
    expect(load).toHaveBeenCalledTimes(1)
    expect(result.current.thread.messages.map(textOf)).toEqual([
      'hello',
      'half',
    ])
  })

  it('a new empty thread does not call resumeRun', async () => {
    const load = vi.fn(async () => HISTORY)
    const resumeRun = vi.fn(async () => null)
    const { result } = setup({ resumeRun, threads: threadsWith(load) })

    act(() => {
      result.current.thread.createThread()
    })
    await flush()

    expect(result.current.thread.threadId).not.toBeNull()
    expect(resumeRun).not.toHaveBeenCalled()
    expect(load).not.toHaveBeenCalled()
  })

  it('resumeRun resolving null leaves the thread idle', async () => {
    const load = vi.fn(async () => HISTORY)
    const resumeRun = vi.fn(async () => null)
    const { result } = setup({ resumeRun, threads: threadsWith(load) })

    act(() => {
      result.current.thread.switchThread('t1')
    })
    await waitFor(() => expect(resumeRun).toHaveBeenCalledTimes(1))
    await flush()

    expect(result.current.status.isLoading).toBe(false)
    expect(result.current.status.status).toBe('ready')
    expect(result.current.status.error).toBeNull()
    expect(result.current.thread.messages.map(textOf)).toEqual(['hello'])
    expect(load).toHaveBeenCalledTimes(1)
  })

  it('sending during the probe aborts it and drops its result', async () => {
    const load = vi.fn(async () => HISTORY)
    const probe = deferred<Resumed | null>()
    let input: RuntimeResumeInput | undefined
    const resumeRun = vi.fn((received: RuntimeResumeInput) => {
      input = received

      return probe.promise
    })
    const { result } = setup({ resumeRun, threads: threadsWith(load) })

    act(() => {
      result.current.thread.switchThread('t1')
    })
    await waitFor(() => expect(resumeRun).toHaveBeenCalledTimes(1))
    expect(result.current.status.isLoading).toBe(false)

    act(() => {
      result.current.thread.sendMessage({ text: 'again' })
    })
    await waitFor(() => expect(result.current.status.status).toBe('ready'))
    expect(input?.abortSignal.aborted).toBe(true)

    const late = resumedRun('late', Promise.resolve())
    const close = vi.spyOn(late, 'return')

    await act(async () => {
      probe.resolve(late)
    })
    await flush()

    expect(close).toHaveBeenCalled()
    expect(result.current.status.isLoading).toBe(false)
    expect(result.current.thread.messages.map(textOf)).toEqual([
      'hello',
      'again',
      'live done',
    ])
    expect(load).toHaveBeenCalledTimes(1)
  })

  it('a resumeRun that rejects sets the run error, calls onRunError, and keeps the history', async () => {
    const load = vi.fn(async () => HISTORY)
    const onRunError = vi.fn()
    const resumeRun = vi.fn(async () => {
      throw Object.assign(new Error('probe failed'), { code: 'unavailable' })
    })
    const { result } = setup({
      resumeRun,
      threads: threadsWith(load),
      onRunError,
    })

    act(() => {
      result.current.thread.switchThread('t1')
    })
    await waitFor(() => expect(result.current.status.status).toBe('error'))

    const expected = {
      type: 'run',
      message: 'probe failed',
      code: 'unavailable',
    }

    expect(result.current.status.error).toEqual(expected)
    expect(result.current.status.isLoading).toBe(false)
    expect(onRunError).toHaveBeenCalledTimes(1)
    expect(onRunError).toHaveBeenCalledWith(expected)
    expect(result.current.thread.error).toBeNull()
    expect(result.current.thread.messages.map(textOf)).toEqual(['hello'])
  })

  it('a load that resolves after the thread changed renders nothing from the old thread and resumeRun is not called for it', async () => {
    const first = deferred<AIMessage[]>()
    const load = vi.fn((id: string) =>
      id === 't1' ? first.promise : Promise.resolve(OTHER_HISTORY)
    )
    const resumeRun = vi.fn(async () => null)
    const { result } = setup({ resumeRun, threads: threadsWith(load) })

    act(() => {
      result.current.thread.switchThread('t1')
    })
    act(() => {
      result.current.thread.switchThread('t2')
    })
    await waitFor(() =>
      expect(result.current.thread.messages.map(textOf)).toEqual([
        'other thread',
      ])
    )

    await act(async () => {
      first.resolve(HISTORY)
    })
    await flush()

    expect(result.current.thread.messages.map(textOf)).toEqual(['other thread'])
    expect(resumeRun).toHaveBeenCalledTimes(1)
    expect(resumeRun).toHaveBeenCalledWith(
      expect.objectContaining({ threadId: 't2' })
    )
  })

  it('without threads.load resumes right after the thread opens and keeps the resumed message', async () => {
    const resumeRun = vi.fn(async () =>
      resumedRun('Hel', Promise.resolve(), 'Hello')
    )
    const { result } = setup({ resumeRun, threads: threadsWith() })

    act(() => {
      result.current.thread.switchThread('t1')
    })
    await waitFor(() =>
      expect(result.current.thread.messages.map(textOf)).toEqual(['Hello'])
    )
    await flush()

    expect(resumeRun).toHaveBeenCalledWith(
      expect.objectContaining({ threadId: 't1' })
    )
    expect(result.current.status.status).toBe('ready')
    expect(result.current.thread.messages.map(textOf)).toEqual(['Hello'])
  })

  it('resumes under StrictMode after the unmount aborted the first probe', async () => {
    // One entry per resumed run that was read, true when its signal was
    // live then. The signal of the read run aborts later, when it is over.
    const live: boolean[] = []
    const resumeRun = vi.fn(async (input: RuntimeResumeInput) =>
      input.abortSignal.aborted
        ? null
        : (async function* () {
            live.push(!input.abortSignal.aborted)
            yield { parts: text('Hi'), status: 'streaming' as const }

            return { parts: text('Hi'), status: 'ready' as const }
          })()
    )
    const { result } = setup({
      resumeRun,
      threads: threadsWith(),
      threadId: 't1',
      strict: true,
    })

    await waitFor(() =>
      expect(result.current.thread.messages.map(textOf)).toEqual(['Hi'])
    )
    expect(resumeRun).toHaveBeenCalledTimes(2)
    expect(live).toEqual([true])
  })

  it('shows submitted until the resumed run sends content, then streaming', async () => {
    const first = deferred<void>()
    const gate = deferred<void>()
    const load = vi.fn(async () => HISTORY)
    const resumeRun = vi.fn(async () =>
      (async function* () {
        await first.promise
        yield { parts: text('Hel'), status: 'streaming' as const }
        await gate.promise

        return { parts: text('Hel'), status: 'ready' as const }
      })()
    )
    const { result } = setup({ resumeRun, threads: threadsWith(load) })

    act(() => {
      result.current.thread.switchThread('t1')
    })
    await waitFor(() => expect(result.current.status.status).toBe('submitted'))

    await act(async () => {
      first.resolve()
    })
    await waitFor(() => expect(result.current.status.status).toBe('streaming'))

    await act(async () => {
      gate.resolve()
    })
  })

  it('a reload that rejects sets the thread_open error and keeps the resumed message', async () => {
    const load = vi
      .fn<Load>()
      .mockResolvedValueOnce(HISTORY)
      .mockRejectedValueOnce(new Error('saved history unavailable'))
    const resumeRun = vi.fn(async () =>
      resumedRun('Hel', Promise.resolve(), 'Hello')
    )
    const { result } = setup({ resumeRun, threads: threadsWith(load) })

    act(() => {
      result.current.thread.switchThread('t1')
    })
    await waitFor(() =>
      expect(result.current.thread.error).toEqual({
        type: 'thread_open',
        message: 'saved history unavailable',
      })
    )

    expect(load).toHaveBeenCalledTimes(2)
    expect(result.current.thread.messages.map(textOf)).toEqual([
      'hello',
      'Hello',
    ])
  })

  it('a reload aborted by a thread switch sets no error', async () => {
    let reloadSignal: AbortSignal | undefined
    let t1Calls = 0
    const load = vi.fn<Load>((id, options) => {
      if (id !== 't1') return Promise.resolve(OTHER_HISTORY)

      t1Calls += 1

      if (t1Calls === 1) return Promise.resolve(HISTORY)

      reloadSignal = options?.signal

      return new Promise<AIMessage[]>((_resolve, reject) => {
        options?.signal?.addEventListener('abort', () =>
          reject(new Error('aborted'))
        )
      })
    })
    const resumeRun = vi.fn(async (input: RuntimeResumeInput) =>
      input.threadId === 't1'
        ? resumedRun('Hel', Promise.resolve(), 'Hello')
        : null
    )
    const { result } = setup({ resumeRun, threads: threadsWith(load) })

    act(() => {
      result.current.thread.switchThread('t1')
    })
    await waitFor(() => expect(t1Calls).toBe(2))

    act(() => {
      result.current.thread.switchThread('t2')
    })
    await waitFor(() =>
      expect(result.current.thread.messages.map(textOf)).toEqual([
        'other thread',
      ])
    )
    await flush()

    expect(reloadSignal?.aborted).toBe(true)
    expect(result.current.thread.error).toBeNull()
  })

  it('does not replace the messages when another run started during the reload', async () => {
    const reload = deferred<AIMessage[]>()
    let reloadSignal: AbortSignal | undefined
    const load = vi
      .fn<Load>()
      .mockResolvedValueOnce(HISTORY)
      .mockImplementationOnce((_id, options) => {
        reloadSignal = options?.signal

        return reload.promise
      })
    const resumeRun = vi.fn(async () =>
      resumedRun('Hel', Promise.resolve(), 'Hello')
    )
    const { result } = setup({ resumeRun, threads: threadsWith(load) })

    act(() => {
      result.current.thread.switchThread('t1')
    })
    await waitFor(() => expect(load).toHaveBeenCalledTimes(2))

    act(() => {
      result.current.thread.sendMessage({ text: 'again' })
    })
    await waitFor(() =>
      expect(result.current.thread.messages.map(textOf)).toEqual([
        'hello',
        'Hello',
        'again',
        'live done',
      ])
    )
    expect(reloadSignal?.aborted).toBe(true)

    await act(async () => {
      reload.resolve(SAVED)
    })
    await flush()

    expect(result.current.thread.messages.map(textOf)).toEqual([
      'hello',
      'Hello',
      'again',
      'live done',
    ])
    expect(result.current.thread.error).toBeNull()
  })

  it('a send during the resumed run stops it, so nothing is loaded again', async () => {
    const gate = deferred<void>()
    const load = vi
      .fn<Load>()
      .mockResolvedValueOnce(HISTORY)
      .mockResolvedValue(SAVED)
    const signals: AbortSignal[] = []
    const resumeRun = vi.fn(async (input: RuntimeResumeInput) => {
      signals.push(input.abortSignal)

      return resumedRun('Hel', gate.promise, 'Hello')
    })
    const { result } = setup({ resumeRun, threads: threadsWith(load) })

    act(() => {
      result.current.thread.switchThread('t1')
    })
    await waitFor(() => expect(result.current.status.status).toBe('streaming'))

    act(() => {
      result.current.thread.sendMessage({ text: 'again' })
    })
    await waitFor(() =>
      expect(result.current.thread.messages.map(textOf)).toContain('again')
    )
    // The send ends the resumed run, so its signal aborts.
    await waitFor(() => expect(signals[0].aborted).toBe(true))

    await act(async () => {
      gate.resolve()
    })
    await waitFor(() => expect(result.current.status.isLoading).toBe(false))
    await flush()

    expect(load).toHaveBeenCalledTimes(1)
    expect(result.current.thread.messages.map(textOf)).not.toContain(
      'Hello saved'
    )
  })

  it('does not reload when another run started beside the resumed run', async () => {
    const gate = deferred<void>()
    const holder: { runtime: AIRuntime | null } = { runtime: null }
    const load = vi
      .fn<Load>()
      .mockResolvedValueOnce(HISTORY)
      .mockResolvedValue(SAVED)
    const resumeRun = vi.fn(async () =>
      resumedRun('Hel', gate.promise, 'Hello')
    )
    const { result } = setup({
      resumeRun,
      threads: threadsWith(load),
      holder,
    })

    act(() => {
      result.current.thread.switchThread('t1')
    })
    await waitFor(() => expect(result.current.status.status).toBe('streaming'))

    // The engine stops the run in flight when another starts. This reports
    // a start it did not stop, to check that the reload is still skipped.
    act(() => {
      const { observers } = getRuntimeCore(holder.runtime as AIRuntime)

      for (const observer of observers) {
        observer.onRunStart({
          runId: 'other-run',
          threadId: 't1',
          userMessageId: 'user-1',
          startedAt: new Date().toISOString(),
        })
      }
    })

    await act(async () => {
      gate.resolve()
    })
    await waitFor(() => expect(result.current.status.isLoading).toBe(false))
    await flush()

    expect(load).toHaveBeenCalledTimes(1)
    expect(result.current.thread.messages.map(textOf)).toEqual([
      'hello',
      'Hello',
    ])
  })
})
