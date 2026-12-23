import { type ReactNode, useMemo } from 'react'
import {
  act,
  describe,
  expect,
  it,
  render,
  waitFor,
} from '@vtex/shoreline-test-utils'
import { vi } from 'vitest'

import { AIProvider } from '../components/provider'
import { useAIStatus } from '../hooks/use-ai-status'
import { useAIThread } from '../hooks/use-ai-thread'
import { createRuntimeBuilder } from '../runtime/builder'
import { getRuntimeCore } from '../runtime/runtime-core'
import type { RuntimeCancelInput, StreamTransport } from '../runtime/types'
import { useRuntime } from '../runtime/use-runtime'
import type { AIThreadError } from '../types/public'
import type { AIRuntime } from '../types/runtime'

// The engine supports a single mount, so the providers do not mount it: the
// test mounts the real engine provider once, around both of them.
vi.mock('@assistant-ui/react', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@assistant-ui/react')>()),
  AssistantRuntimeProvider: (props: { children: ReactNode }) => props.children,
}))

const FAILING_TRANSPORT: StreamTransport = {
  // biome-ignore lint/correctness/useYield: the transport fails before any snapshot
  async *run() {
    throw new Error('boom')
  },
}

type EngineProvider = typeof import(
  '@assistant-ui/react'
).AssistantRuntimeProvider

function SharedRuntime(props: {
  EngineProvider: EngineProvider
  runtimeRef: { current: AIRuntime | null }
  onFirstError: (error: AIThreadError) => void
  onSecondError: (error: AIThreadError) => void
}) {
  const built = useMemo(
    () => createRuntimeBuilder().transport(FAILING_TRANSPORT).build(),
    []
  )
  const runtime = useRuntime(built)

  const { EngineProvider } = props

  props.runtimeRef.current = runtime

  return (
    <EngineProvider runtime={getRuntimeCore(runtime).engine}>
      <AIProvider runtime={runtime} onRunError={props.onFirstError} />
      <AIProvider runtime={runtime} onRunError={props.onSecondError} />
    </EngineProvider>
  )
}

describe('shared runtime', () => {
  it('reports a run to every provider that uses the runtime', async () => {
    const { AssistantRuntimeProvider } = await vi.importActual<
      typeof import('@assistant-ui/react')
    >('@assistant-ui/react')
    const runtimeRef: { current: AIRuntime | null } = { current: null }
    const onFirstError = vi.fn()
    const onSecondError = vi.fn()

    render(
      <SharedRuntime
        EngineProvider={AssistantRuntimeProvider}
        runtimeRef={runtimeRef}
        onFirstError={onFirstError}
        onSecondError={onSecondError}
      />
    )

    const runtime = runtimeRef.current

    if (!runtime) throw new Error('runtime was not created')

    act(() => {
      getRuntimeCore(runtime).engine.thread.append({
        role: 'user',
        content: [{ type: 'text', text: 'hello' }],
        startRun: true,
      })
    })

    await waitFor(() => expect(onFirstError).toHaveBeenCalledTimes(1))
    await waitFor(() => expect(onSecondError).toHaveBeenCalledTimes(1))
    expect(onFirstError).toHaveBeenCalledWith({ type: 'run', message: 'boom' })
    expect(onSecondError).toHaveBeenCalledWith({ type: 'run', message: 'boom' })
  })
})

describe('shared runtime cancel', () => {
  it('a thread change in another provider does not end the wait of the provider that cancels', async () => {
    const { AssistantRuntimeProvider } = await vi.importActual<
      typeof import('@assistant-ui/react')
    >('@assistant-ui/react')
    let confirm: () => void = () => {}
    const cancelRun = vi.fn(
      (_input: RuntimeCancelInput) =>
        new Promise<void>((resolve) => {
          confirm = resolve
        })
    )
    const transport: StreamTransport = {
      async *run(input) {
        yield { parts: [{ type: 'text', text: 'Hel' }], status: 'streaming' }
        await new Promise<void>((resolve) =>
          input.abortSignal.addEventListener('abort', () => resolve())
        )

        return { parts: [], status: 'ready' }
      },
      cancelRun,
    }
    const first: { current: ReturnType<typeof useAIThread> | null } = {
      current: null,
    }
    const second: { current: ReturnType<typeof useAIThread> | null } = {
      current: null,
    }
    const status = { current: '' }

    function FirstProbe() {
      first.current = useAIThread()
      status.current = useAIStatus().status

      return null
    }

    function SecondProbe() {
      second.current = useAIThread()

      return null
    }

    function Harness() {
      const built = useMemo(
        () => createRuntimeBuilder().transport(transport).build(),
        []
      )
      const runtime = useRuntime(built)

      return (
        <AssistantRuntimeProvider runtime={getRuntimeCore(runtime).engine}>
          <AIProvider runtime={runtime}>
            <FirstProbe />
          </AIProvider>
          <AIProvider runtime={runtime}>
            <SecondProbe />
          </AIProvider>
        </AssistantRuntimeProvider>
      )
    }

    render(<Harness />)

    // The run takes its thread from the provider mounted last.
    act(() => {
      second.current?.sendMessage({ text: 'hi' })
    })
    await waitFor(() => expect(status.current).toBe('streaming'))

    act(() => {
      second.current?.stopGeneration()
    })
    expect(status.current).toBe('canceling')

    act(() => {
      first.current?.createThread()
    })
    expect(status.current).toBe('canceling')

    await act(async () => {
      confirm()
    })
    await waitFor(() => expect(status.current).not.toBe('canceling'))
    expect(cancelRun).toHaveBeenCalledTimes(1)
  })
})
