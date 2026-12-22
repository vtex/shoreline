import {
  act,
  describe,
  expect,
  it,
  render,
  renderHook,
  screen,
  userEvent,
  waitFor,
} from '@vtex/shoreline-test-utils'
import { LocaleProvider } from '@vtex/shoreline'
import { useMemo, type ReactNode } from 'react'
import { expectTypeOf, vi } from 'vitest'

import { AIComposer, AIComposerInput } from '../components/composer'
import { AIProvider } from '../components/provider/ai-provider'
import { useAIComposer } from '../hooks/use-ai-composer'
import { useAIStatus } from '../hooks/use-ai-status'
import { useAIThread } from '../hooks/use-ai-thread'
import { createRuntimeBuilder } from '../runtime/builder'
import type {
  RuntimeCancelInput,
  RuntimeResumeInput,
  RuntimeRunInput,
  RuntimeSnapshot,
  StreamTransport,
} from '../runtime/types'
import { useRuntime } from '../runtime/use-runtime'
import type { AIMessage, AIRunEnd, AIThreadData } from '../types/public'
import type { AIThreadAdapter } from '../types/threads'

type CancelRun = NonNullable<StreamTransport['cancelRun']>
type ResumeRun = NonNullable<StreamTransport['resumeRun']>

const HISTORY: AIMessage[] = [
  {
    id: 'user-1',
    role: 'user',
    createdAt: '2026-01-01T00:00:00Z',
    parts: [{ type: 'text', text: 'hello' }],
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

function deferred<T = void>() {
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

/** A generator that yields `partial` and waits until `signal` aborts. */
async function* endless(
  partial: string,
  signal: AbortSignal
): AsyncGenerator<RuntimeSnapshot, RuntimeSnapshot> {
  yield { parts: text(partial), status: 'streaming' }
  await new Promise<void>((resolve) => {
    signal.addEventListener('abort', () => resolve())
  })

  return { parts: [], status: 'ready' }
}

/** A run that ends at once with a final snapshot. */
// biome-ignore lint/correctness/useYield: the run ends with its final snapshot
async function* completingRun(): AsyncGenerator<
  RuntimeSnapshot,
  RuntimeSnapshot
> {
  return { parts: text('done'), status: 'ready' }
}

/** `cancelRun` calls, each settled by the test. */
function cancelCalls() {
  const calls: Array<{
    input: RuntimeCancelInput
    settle: ReturnType<typeof deferred<void>>
  }> = []
  const cancelRun = vi.fn((input: RuntimeCancelInput) => {
    const settle = deferred<void>()

    calls.push({ input, settle })

    return settle.promise
  })

  return { calls, cancelRun }
}

interface SetupOptions {
  /** The run of the transport. Defaults to one that waits for the abort. */
  run?: StreamTransport['run']
  cancelRun?: CancelRun
  resumeRun?: ResumeRun
  threads?: AIThreadAdapter
  onRunEnd?: (end: AIRunEnd) => void
}

function setup(options: SetupOptions = {}) {
  const { run, cancelRun, resumeRun, threads, onRunEnd } = options
  const runs: RuntimeRunInput[] = []
  const transport: StreamTransport = {
    run(input) {
      runs.push(input)

      return run ? run(input) : endless('Hel', input.abortSignal)
    },
    ...(cancelRun && { cancelRun }),
    ...(resumeRun && { resumeRun }),
  }
  const seen: string[] = []

  function Harness({ children }: { children: ReactNode }) {
    const built = useMemo(
      () => createRuntimeBuilder().transport(transport).build(),
      []
    )
    const runtime = useRuntime(built)

    return (
      <AIProvider runtime={runtime} threads={threads} onRunEnd={onRunEnd}>
        {children}
      </AIProvider>
    )
  }

  const rendered = renderHook(
    () => {
      const status = useAIStatus()

      seen.push(status.status)

      return { status, thread: useAIThread(), composer: useAIComposer() }
    },
    {
      wrapper: ({ children }) => (
        <LocaleProvider locale="en-US">
          <Harness>{children}</Harness>
        </LocaleProvider>
      ),
    }
  )

  return { ...rendered, runs, seen }
}

type Result = ReturnType<typeof setup>['result']

async function sendAndStream(result: Result) {
  act(() => {
    result.current.thread.sendMessage({ text: 'hi' })
  })

  await waitFor(() => expect(result.current.status.status).toBe('streaming'))
}

function stop(result: Result) {
  act(() => {
    result.current.thread.stopGeneration()
  })
}

function lastText(result: Result): string | undefined {
  const { messages } = result.current.thread
  const last = messages[messages.length - 1]

  return last && textOf(last)
}

describe('AIProvider confirmed cancel', () => {
  it('without cancelRun, stopGeneration ends the run at once as today', async () => {
    const { result, seen, runs } = setup()

    await sendAndStream(result)
    stop(result)

    await waitFor(() => expect(result.current.status.status).toBe('ready'))
    expect(result.current.status.isLoading).toBe(false)
    expect(runs[0]?.abortSignal.aborted).toBe(true)
    expect(seen).not.toContain('canceling')
    expect(seen).not.toContain('cancel_failed')
  })

  it('with cancelRun, status is canceling and isLoading is true until it resolves, then ready', async () => {
    const { calls, cancelRun } = cancelCalls()
    const { result, runs } = setup({ cancelRun })

    await sendAndStream(result)
    stop(result)
    await flush()

    expect(result.current.status).toMatchObject({
      status: 'canceling',
      isLoading: true,
      isStreaming: false,
    })
    expect(runs[0]?.abortSignal.aborted).toBe(true)
    expect(cancelRun).toHaveBeenCalledTimes(1)
    expect(calls[0]?.input).toEqual({
      threadId: runs[0]?.threadId,
      runResponseId: runs[0]?.runResponseId,
      abortSignal: expect.any(AbortSignal),
    })
    expect(calls[0]?.input.abortSignal.aborted).toBe(false)
    expect(lastText(result)).toBe('Hel')

    await act(async () => {
      calls[0]?.settle.resolve()
    })

    await waitFor(() => expect(result.current.status.status).toBe('ready'))
    expect(result.current.status.isLoading).toBe(false)
    expect(lastText(result)).toBe('Hel')
  })

  it('a rejected cancelRun gives cancel_failed, keeps isLoading true and sending disabled', async () => {
    const { calls, cancelRun } = cancelCalls()
    const { result, runs } = setup({ cancelRun })

    await sendAndStream(result)
    stop(result)

    await act(async () => {
      calls[0]?.settle.reject(new Error('not confirmed'))
    })

    await waitFor(() =>
      expect(result.current.status.status).toBe('cancel_failed')
    )
    expect(result.current.status.isLoading).toBe(true)
    expect(result.current.status.isStreaming).toBe(false)
    expect(lastText(result)).toBe('Hel')

    act(() => {
      result.current.composer.setText('again')
    })
    expect(result.current.composer.disabled).toBe(true)

    const count = result.current.thread.messages.length

    act(() => {
      result.current.thread.sendMessage({ text: 'again' })
    })
    await flush()

    expect(runs).toHaveLength(1)
    expect(result.current.thread.messages).toHaveLength(count)
    expect(result.current.status.status).toBe('cancel_failed')
  })

  it('retryCancel calls cancelRun again and a resolve gives ready', async () => {
    const { calls, cancelRun } = cancelCalls()
    const { result } = setup({ cancelRun })

    // Not in `cancel_failed`: a no-op.
    act(() => {
      result.current.thread.retryCancel()
    })
    expect(cancelRun).not.toHaveBeenCalled()

    await sendAndStream(result)
    stop(result)

    await act(async () => {
      calls[0]?.settle.reject(new Error('not confirmed'))
    })
    await waitFor(() =>
      expect(result.current.status.status).toBe('cancel_failed')
    )

    act(() => {
      result.current.thread.retryCancel()
    })

    expect(cancelRun).toHaveBeenCalledTimes(2)
    expect(calls[1]?.input).toMatchObject({
      threadId: calls[0]?.input.threadId,
      runResponseId: calls[0]?.input.runResponseId,
    })
    expect(result.current.status.status).toBe('canceling')

    await act(async () => {
      calls[1]?.settle.resolve()
    })

    await waitFor(() => expect(result.current.status.status).toBe('ready'))
  })

  it('stopGeneration while canceling is a no-op', async () => {
    const { calls, cancelRun } = cancelCalls()
    const { result } = setup({ cancelRun })

    await sendAndStream(result)
    stop(result)
    stop(result)

    expect(cancelRun).toHaveBeenCalledTimes(1)

    await act(async () => {
      calls[0]?.settle.resolve()
    })
    await waitFor(() => expect(result.current.status.status).toBe('ready'))
  })

  it('stopGeneration while cancel_failed retries the cancel', async () => {
    const { calls, cancelRun } = cancelCalls()
    const { result } = setup({ cancelRun })

    await sendAndStream(result)
    stop(result)

    await act(async () => {
      calls[0]?.settle.reject(new Error('not confirmed'))
    })
    await waitFor(() =>
      expect(result.current.status.status).toBe('cancel_failed')
    )

    stop(result)

    expect(cancelRun).toHaveBeenCalledTimes(2)
    expect(result.current.status.status).toBe('canceling')
  })

  it('stopGeneration with nothing running does not call cancelRun', async () => {
    const { cancelRun } = cancelCalls()
    const { result } = setup({ cancelRun })

    stop(result)
    await flush()

    expect(cancelRun).not.toHaveBeenCalled()
    expect(result.current.status.status).toBe('idle')
  })

  it('switching thread during canceling or cancel_failed returns the status to the new thread own and does not leak', async () => {
    const { calls, cancelRun } = cancelCalls()
    const { result } = setup({ cancelRun })

    // `canceling`, then a switch: the wait ends, the new thread is idle.
    await sendAndStream(result)
    stop(result)
    await flush()
    expect(result.current.status.status).toBe('canceling')

    act(() => {
      result.current.composer.setText('draft')
    })
    expect(result.current.composer.disabled).toBe(true)

    act(() => {
      result.current.thread.switchThread('t2')
    })

    expect(calls[0]?.input.abortSignal.aborted).toBe(true)
    expect(result.current.status.status).toBe('idle')

    act(() => {
      result.current.composer.setText('draft')
    })
    expect(result.current.composer.disabled).toBe(false)

    // A run of the new thread is cancelled, and a late resolve of the old
    // cancel must not end that wait.
    await sendAndStream(result)
    stop(result)
    expect(cancelRun).toHaveBeenCalledTimes(2)
    expect(calls[1]?.input.threadId).toBe('t2')
    expect(result.current.status.status).toBe('canceling')

    await act(async () => {
      calls[0]?.settle.resolve()
    })
    expect(result.current.status.status).toBe('canceling')

    // `cancel_failed`, then a switch: the new thread is idle.
    await act(async () => {
      calls[1]?.settle.reject(new Error('not confirmed'))
    })
    await waitFor(() =>
      expect(result.current.status.status).toBe('cancel_failed')
    )

    let next = ''

    act(() => {
      next = result.current.thread.createThread()
    })

    expect(result.current.thread.threadId).toBe(next)
    expect(calls[1]?.input.abortSignal.aborted).toBe(true)
    expect(result.current.status).toMatchObject({
      status: 'idle',
      isLoading: false,
    })

    // The new thread can send again.
    await sendAndStream(result)
    expect(cancelRun).toHaveBeenCalledTimes(2)
  })

  it('a late reject of the cancel of the old thread does not touch the new thread', async () => {
    const { calls, cancelRun } = cancelCalls()
    const { result } = setup({ cancelRun })

    await sendAndStream(result)
    stop(result)
    await flush()

    act(() => {
      result.current.thread.switchThread('t2')
      result.current.composer.setText('draft')
    })
    expect(result.current.composer.disabled).toBe(false)

    await act(async () => {
      calls[0]?.settle.reject(new Error('aborted'))
    })
    await flush()

    expect(result.current.status.status).toBe('idle')
    expect(result.current.composer.disabled).toBe(false)
  })

  it('stopGeneration after a run completed does not call cancelRun', async () => {
    const { cancelRun } = cancelCalls()
    const { result, seen } = setup({ cancelRun, run: completingRun })

    act(() => {
      result.current.thread.sendMessage({ text: 'hi' })
    })
    await waitFor(() => expect(result.current.status.status).toBe('ready'))

    stop(result)
    await flush()

    expect(cancelRun).not.toHaveBeenCalled()
    expect(result.current.status.status).toBe('ready')
    expect(seen).not.toContain('canceling')
  })

  it('a stop before the new run is read never cancels the previous run', async () => {
    const { calls, cancelRun } = cancelCalls()
    let count = 0
    const { result, runs } = setup({
      cancelRun,
      run: (input) => {
        count += 1

        return count === 1 ? completingRun() : endless('Hel', input.abortSignal)
      },
    })

    act(() => {
      result.current.thread.sendMessage({ text: 'first' })
    })
    await waitFor(() => expect(result.current.status.status).toBe('ready'))

    act(() => {
      result.current.thread.sendMessage({ text: 'second' })
      result.current.thread.stopGeneration()
    })
    await flush()

    for (const call of calls) {
      expect(call.input.runResponseId).not.toBe(runs[0]?.runResponseId)
    }
    await waitFor(() =>
      expect(result.current.status.status).not.toBe('canceling')
    )
    expect(cancelRun).not.toHaveBeenCalled()

    // The engine drops a stop made before its run starts, as without
    // `cancelRun`. A stop once the run is read cancels that run only.
    await waitFor(() => expect(result.current.status.status).toBe('streaming'))
    stop(result)

    expect(cancelRun).toHaveBeenCalledTimes(1)
    expect(calls[0]?.input).toMatchObject({
      threadId: runs[1]?.threadId,
      runResponseId: runs[1]?.runResponseId,
    })

    await act(async () => {
      calls[0]?.settle.resolve()
    })
    await waitFor(() => expect(result.current.status.status).toBe('ready'))
  })

  it('a stop on a new thread before its run is read never cancels the run of the old thread', async () => {
    const { calls, cancelRun } = cancelCalls()
    const { result, runs } = setup({ cancelRun })

    await sendAndStream(result)

    const oldThreadId = runs[0]?.threadId

    act(() => {
      result.current.thread.switchThread('t2')
    })

    act(() => {
      result.current.thread.sendMessage({ text: 'second' })
      result.current.thread.stopGeneration()
    })
    await flush()

    for (const call of calls) {
      expect(call.input.threadId).not.toBe(oldThreadId)
      expect(call.input.runResponseId).not.toBe(runs[0]?.runResponseId)
    }
    await waitFor(() =>
      expect(result.current.status.status).not.toBe('canceling')
    )
    expect(cancelRun).not.toHaveBeenCalled()

    await waitFor(() => expect(result.current.status.status).toBe('streaming'))
    stop(result)

    expect(calls[0]?.input).toMatchObject({
      threadId: 't2',
      runResponseId: runs[1]?.runResponseId,
    })
  })

  it('the provider onRunEnd of a cancelled run fires once, when the cancel is confirmed, with cancelled: true', async () => {
    const { calls, cancelRun } = cancelCalls()
    const onRunEnd = vi.fn()
    const { result, runs } = setup({ cancelRun, onRunEnd })

    await sendAndStream(result)
    stop(result)
    await flush()

    expect(onRunEnd).not.toHaveBeenCalled()

    await act(async () => {
      calls[0]?.settle.resolve()
    })
    await waitFor(() => expect(onRunEnd).toHaveBeenCalledTimes(1))

    expect(onRunEnd).toHaveBeenCalledWith({
      threadId: runs[0]?.threadId,
      status: 'ready',
      cancelled: true,
    })

    await flush()
    expect(onRunEnd).toHaveBeenCalledTimes(1)
  })

  it('the provider onRunEnd does not fire while cancel_failed waits, and a thread switch fires it once', async () => {
    const { calls, cancelRun } = cancelCalls()
    const onRunEnd = vi.fn()
    const { result, runs } = setup({ cancelRun, onRunEnd })

    await sendAndStream(result)
    stop(result)

    await act(async () => {
      calls[0]?.settle.reject(new Error('not confirmed'))
    })
    await waitFor(() =>
      expect(result.current.status.status).toBe('cancel_failed')
    )
    await flush()

    expect(onRunEnd).not.toHaveBeenCalled()

    act(() => {
      result.current.thread.switchThread('t2')
    })

    expect(onRunEnd).toHaveBeenCalledTimes(1)
    expect(onRunEnd).toHaveBeenCalledWith({
      threadId: runs[0]?.threadId,
      status: 'ready',
      cancelled: true,
    })

    await flush()
    expect(onRunEnd).toHaveBeenCalledTimes(1)
  })

  it('a resumed run can be cancelled the same way', async () => {
    const { calls, cancelRun } = cancelCalls()
    const load = vi.fn(async () => HISTORY)
    const resumeSignals: AbortSignal[] = []
    const resumeRun = vi.fn(async (input: RuntimeResumeInput) => {
      resumeSignals.push(input.abortSignal)

      return endless('Resumed', input.abortSignal)
    })
    const threads: AIThreadAdapter = {
      list: async (): Promise<AIThreadData[]> => [],
      load,
    }
    const { result } = setup({ cancelRun, resumeRun, threads })

    act(() => {
      result.current.thread.switchThread('t1')
    })

    await waitFor(() => {
      expect(result.current.status.status).toBe('streaming')
      expect(lastText(result)).toBe('Resumed')
    })

    stop(result)

    expect(result.current.status.status).toBe('canceling')
    expect(cancelRun).toHaveBeenCalledTimes(1)

    const resumed = result.current.thread.messages.at(-1)

    expect(resumed?.role).toBe('assistant')
    expect(calls[0]?.input).toEqual({
      threadId: 't1',
      runResponseId: resumed?.id,
      abortSignal: expect.any(AbortSignal),
    })

    // The transport's own connection closes on the stop, before the
    // backend confirms the cancel.
    await waitFor(() => expect(resumeSignals[0]?.aborted).toBe(true))
    expect(result.current.status.status).toBe('canceling')

    await act(async () => {
      calls[0]?.settle.resolve()
    })
    await waitFor(() => expect(result.current.status.status).toBe('ready'))
    await flush()

    // A confirmed cancel does not reload: the partial message stays.
    expect(load).toHaveBeenCalledTimes(1)
    expect(result.current.thread.messages.map(textOf)).toEqual([
      'hello',
      'Resumed',
    ])
  })
})

describe('RuntimeSnapshot status', () => {
  it('cannot be one of the cancel statuses', () => {
    expectTypeOf<RuntimeSnapshot['status']>().toEqualTypeOf<
      'idle' | 'submitted' | 'streaming' | 'ready' | 'error' | undefined
    >()
  })
})

describe('AIComposer during a cancel', () => {
  it('does not send with Enter while the cancel is not confirmed', async () => {
    const user = userEvent.setup()
    const { calls, cancelRun } = cancelCalls()
    const runs: RuntimeRunInput[] = []
    const transport: StreamTransport = {
      run(input) {
        runs.push(input)

        return endless('Hel', input.abortSignal)
      },
      cancelRun,
    }
    const api: { current: ReturnType<typeof useAIThread> | null } = {
      current: null,
    }
    const statuses: { current: string } = { current: '' }

    function Probe() {
      api.current = useAIThread()
      statuses.current = useAIStatus().status

      return null
    }

    function Harness() {
      const built = useMemo(
        () => createRuntimeBuilder().transport(transport).build(),
        []
      )
      const runtime = useRuntime(built)

      return (
        <LocaleProvider locale="en-US">
          <AIProvider runtime={runtime}>
            <Probe />
            <AIComposer>
              <AIComposerInput placeholder="Ask" />
            </AIComposer>
          </AIProvider>
        </LocaleProvider>
      )
    }

    render(<Harness />)

    act(() => {
      api.current?.sendMessage({ text: 'hi' })
    })
    await waitFor(() => expect(statuses.current).toBe('streaming'))

    act(() => {
      api.current?.stopGeneration()
    })
    await act(async () => {
      calls[0]?.settle.reject(new Error('not confirmed'))
    })
    await waitFor(() => expect(statuses.current).toBe('cancel_failed'))

    await user.type(screen.getByPlaceholderText('Ask'), 'again{Enter}')
    await flush()

    expect(runs).toHaveLength(1)
    expect(statuses.current).toBe('cancel_failed')
  })
})
