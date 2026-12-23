import {
  act,
  describe,
  expect,
  fireEvent,
  it,
  render,
  screen,
  userEvent,
  waitFor,
} from '@vtex/shoreline-test-utils'
import { LocaleProvider } from '@vtex/shoreline'
import { Profiler, createRef, memo, type KeyboardEvent } from 'react'
import { vi } from 'vitest'

import { MockRuntimeProvider } from '../../../test-utils'
import { useAIStatus } from '../../../hooks/use-ai-status'
import { useAIThread } from '../../../hooks/use-ai-thread'
import type {
  RuntimeCancelInput,
  RuntimeSnapshot,
  StreamTransport,
} from '../../../runtime/types'

import {
  AIComposer,
  AIComposerAction,
  AIComposerActions,
  AIComposerCancel,
  AIComposerField,
  AIComposerFooter,
  AIComposerInput,
} from '..'

function deferred<T = void>() {
  let resolve: (value: T) => void = () => {}
  let reject: (cause: unknown) => void = () => {}
  const promise = new Promise<T>((onResolve, onReject) => {
    resolve = onResolve
    reject = onReject
  })

  return { promise, resolve, reject }
}

async function* endless(
  signal: AbortSignal
): AsyncGenerator<RuntimeSnapshot, RuntimeSnapshot> {
  yield { parts: [{ type: 'text', text: 'Hel' }], status: 'streaming' }
  await new Promise<void>((resolve) => {
    signal.addEventListener('abort', () => resolve())
  })

  return { parts: [], status: 'ready' }
}

function setup(
  options: {
    withCancelRun?: boolean
    cancelButton?: boolean
    prevent?: boolean
    onInputKeyDown?: (event: KeyboardEvent<HTMLTextAreaElement>) => void
  } = {}
) {
  const {
    withCancelRun = true,
    cancelButton = false,
    prevent = false,
    onInputKeyDown,
  } = options
  const calls: Array<ReturnType<typeof deferred<void>>> = []
  const cancelRun = vi.fn((_input: RuntimeCancelInput) => {
    const settle = deferred<void>()

    calls.push(settle)

    return settle.promise
  })
  const transport: StreamTransport = {
    run: (input) => endless(input.abortSignal),
    ...(withCancelRun && { cancelRun }),
  }
  const ref = createRef<HTMLButtonElement>()
  const onClick = vi.fn((event: { preventDefault: () => void }) => {
    if (prevent) event.preventDefault()
  })
  let thread: ReturnType<typeof useAIThread> | undefined

  function Probe() {
    thread = useAIThread()

    return <output data-testid="status">{useAIStatus().status}</output>
  }

  render(
    <LocaleProvider locale="en-US">
      <MockRuntimeProvider transport={transport}>
        <Probe />
        <AIComposer>
          <AIComposerField>
            <AIComposerInput onKeyDown={onInputKeyDown} />
            <AIComposerFooter>
              <AIComposerActions>
                {cancelButton ? (
                  <AIComposerCancel ref={ref} onClick={onClick} />
                ) : (
                  <AIComposerAction />
                )}
              </AIComposerActions>
            </AIComposerFooter>
          </AIComposerField>
        </AIComposer>
      </MockRuntimeProvider>
    </LocaleProvider>
  )

  async function start() {
    act(() => {
      thread?.sendMessage({ text: 'hi' })
    })
    await waitFor(() =>
      expect(screen.getByTestId('status')).toHaveTextContent('streaming')
    )
  }

  return { calls, cancelRun, ref, onClick, start }
}

const stopButton = () => screen.getByRole('button', { name: /stop/i })

describe('AIComposerCancel', () => {
  it('the cancel button calls stopGeneration, not the engine directly', async () => {
    const user = userEvent.setup()
    const { cancelRun, start } = setup()

    await start()
    await user.click(stopButton())

    await waitFor(() =>
      expect(screen.getByTestId('status')).toHaveTextContent('canceling')
    )
    expect(cancelRun).toHaveBeenCalledTimes(1)
  })

  it('without cancelRun a click ends the run at once', async () => {
    const user = userEvent.setup()
    const { start } = setup({ withCancelRun: false })

    await start()
    await user.click(stopButton())

    await waitFor(() =>
      expect(screen.getByTestId('status')).toHaveTextContent('ready')
    )
  })

  it('is disabled with aria-busy while the status is canceling', async () => {
    const user = userEvent.setup()
    const { start } = setup()

    await start()
    await user.click(stopButton())

    await waitFor(() => expect(stopButton()).toBeDisabled())
    expect(stopButton()).toHaveAttribute('aria-busy', 'true')
  })

  it('stays enabled in cancel_failed and a click retries', async () => {
    const user = userEvent.setup()
    const { calls, cancelRun, start } = setup()

    await start()
    await user.click(stopButton())
    await waitFor(() => expect(calls).toHaveLength(1))
    await act(async () => {
      calls[0].reject(new Error('down'))
    })
    await waitFor(() =>
      expect(screen.getByTestId('status')).toHaveTextContent('cancel_failed')
    )

    expect(stopButton()).toBeEnabled()
    expect(stopButton()).toHaveAttribute('aria-busy', 'false')

    await user.click(stopButton())

    await waitFor(() => expect(cancelRun).toHaveBeenCalledTimes(2))
    await waitFor(() =>
      expect(screen.getByTestId('status')).toHaveTextContent('canceling')
    )
  })

  it('AIComposerAction shows the cancel button for canceling and cancel_failed', async () => {
    const user = userEvent.setup()
    const { calls, start } = setup()

    await start()
    await user.click(stopButton())
    await waitFor(() =>
      expect(screen.getByTestId('status')).toHaveTextContent('canceling')
    )
    expect(document.querySelector('[data-sl-ai-composer-cancel]')).toBeTruthy()
    expect(screen.queryByRole('button', { name: /send/i })).toBeNull()

    await act(async () => {
      calls[0].reject(new Error('down'))
    })
    await waitFor(() =>
      expect(screen.getByTestId('status')).toHaveTextContent('cancel_failed')
    )
    expect(document.querySelector('[data-sl-ai-composer-cancel]')).toBeTruthy()
    expect(screen.queryByRole('button', { name: /send/i })).toBeNull()
  })

  it('a standalone cancel button is disabled while idle and enabled while streaming', async () => {
    const { start } = setup({ cancelButton: true })

    expect(stopButton()).toBeDisabled()

    await start()

    expect(stopButton()).toBeEnabled()
  })

  it('composes a user onClick with the built-in one and forwards the ref', async () => {
    const user = userEvent.setup()
    const { cancelRun, onClick, ref, start } = setup({ cancelButton: true })

    await start()

    expect(ref.current).toBe(stopButton())

    await user.click(stopButton())

    expect(onClick).toHaveBeenCalledTimes(1)
    await waitFor(() => expect(cancelRun).toHaveBeenCalledTimes(1))
    expect(onClick.mock.invocationCallOrder[0]).toBeLessThan(
      cancelRun.mock.invocationCallOrder[0]
    )
  })

  it('does not stop when the user onClick prevents the default', async () => {
    const user = userEvent.setup()
    const { cancelRun, onClick, start } = setup({
      cancelButton: true,
      prevent: true,
    })

    await start()
    await user.click(stopButton())

    expect(onClick).toHaveBeenCalledTimes(1)
    expect(cancelRun).not.toHaveBeenCalled()
    expect(screen.getByTestId('status')).toHaveTextContent('streaming')
  })

  it('Escape in the input during a run goes through the confirmed cancel', async () => {
    const user = userEvent.setup()
    const { cancelRun, start } = setup()

    await start()
    await user.click(screen.getByRole('textbox'))
    await user.keyboard('{Escape}')

    await waitFor(() =>
      expect(screen.getByTestId('status')).toHaveTextContent('canceling')
    )
    expect(cancelRun).toHaveBeenCalledTimes(1)

    await user.keyboard('{Escape}')

    expect(cancelRun).toHaveBeenCalledTimes(1)
    expect(screen.getByTestId('status')).toHaveTextContent('canceling')
  })

  it('without cancelRun Escape in the input ends the run at once', async () => {
    const user = userEvent.setup()
    const { start } = setup({ withCancelRun: false })

    await start()
    await user.click(screen.getByRole('textbox'))
    await user.keyboard('{Escape}')

    await waitFor(() =>
      expect(screen.getByTestId('status')).toHaveTextContent('ready')
    )
  })

  it('a consumer onKeyDown that prevents the default keeps Escape from stopping the run', async () => {
    const user = userEvent.setup()
    const onInputKeyDown = vi.fn((event: KeyboardEvent) => {
      if (event.key === 'Escape') event.preventDefault()
    })
    const { cancelRun, start } = setup({ onInputKeyDown })

    await start()
    await user.click(screen.getByRole('textbox'))
    await user.keyboard('{Escape}')
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20))
    })

    expect(onInputKeyDown).toHaveBeenCalled()
    expect(cancelRun).not.toHaveBeenCalled()
    expect(screen.getByTestId('status')).toHaveTextContent('streaming')
  })

  it('Escape during an IME composition does not stop the run', async () => {
    const { cancelRun, start } = setup()

    await start()

    const notPrevented = fireEvent.keyDown(screen.getByRole('textbox'), {
      key: 'Escape',
      isComposing: true,
    })

    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20))
    })

    expect(notPrevented).toBe(true)
    expect(cancelRun).not.toHaveBeenCalled()
    expect(screen.getByTestId('status')).toHaveTextContent('streaming')
  })

  it('Escape while the thread is idle does nothing special', async () => {
    const { cancelRun } = setup()

    const notPrevented = fireEvent.keyDown(screen.getByRole('textbox'), {
      key: 'Escape',
    })

    expect(notPrevented).toBe(true)
    expect(cancelRun).not.toHaveBeenCalled()
    expect(screen.getByTestId('status')).toHaveTextContent('idle')
  })

  it('does not re-render while streamed messages change', async () => {
    const gate = deferred<void>()
    const transport: StreamTransport = {
      async *run(input) {
        yield { parts: [{ type: 'text', text: 'Hel' }], status: 'streaming' }
        await gate.promise
        yield { parts: [{ type: 'text', text: 'Hello' }], status: 'streaming' }
        yield {
          parts: [{ type: 'text', text: 'Hello there' }],
          status: 'streaming',
        }
        await new Promise<void>((resolve) => {
          input.abortSignal.addEventListener('abort', () => resolve())
        })

        return { parts: [], status: 'ready' }
      },
    }
    const onRender = vi.fn()
    let thread: ReturnType<typeof useAIThread> | undefined

    function Probe() {
      thread = useAIThread()

      return (
        <output data-testid="text">
          {thread.messages
            .flatMap((message) =>
              message.parts.map((part) => ('text' in part ? part.text : ''))
            )
            .join('')}
        </output>
      )
    }

    // memo keeps the parents out: only the button's own subscriptions count.
    const Isolated = memo(function Isolated() {
      return (
        <Profiler id="cancel" onRender={onRender}>
          <AIComposerCancel />
        </Profiler>
      )
    })

    render(
      <LocaleProvider locale="en-US">
        <MockRuntimeProvider transport={transport}>
          <Probe />
          <AIComposer>
            <Isolated />
          </AIComposer>
        </MockRuntimeProvider>
      </LocaleProvider>
    )

    act(() => {
      thread?.sendMessage({ text: 'hi' })
    })
    await waitFor(() =>
      expect(screen.getByTestId('text')).toHaveTextContent('hiHel')
    )
    await waitFor(() => expect(stopButton()).toBeEnabled())

    const renders = onRender.mock.calls.length

    await act(async () => {
      gate.resolve()
    })
    await waitFor(() =>
      expect(screen.getByTestId('text')).toHaveTextContent('hiHello there')
    )

    expect(onRender).toHaveBeenCalledTimes(renders)
    expect(stopButton()).toBeEnabled()
  })
})
