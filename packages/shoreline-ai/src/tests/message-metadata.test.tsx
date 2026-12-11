import { useMemo, type ReactNode } from 'react'
import {
  act,
  describe,
  expect,
  it,
  render,
  renderHook,
  waitFor,
} from '@vtex/shoreline-test-utils'

import { AIProvider } from '../components/provider'
import { useAIContextInternal } from '../components/provider/ai-context'
import { useAIComposer } from '../hooks/use-ai-composer'
import { useAIMessageMetadata } from '../hooks/use-ai-message-metadata'
import { useAIThread } from '../hooks/use-ai-thread'
import { createRuntimeBuilder } from '../runtime/builder'
import { getRuntimeCore } from '../runtime/runtime-core'
import type { RuntimeRunInput, StreamTransport } from '../runtime/types'
import { useRuntime } from '../runtime/use-runtime'

interface Recorder {
  inputs: RuntimeRunInput[]
  hold?: Promise<void>
}

function recordingTransport(recorder: Recorder): StreamTransport {
  return {
    async *run(input) {
      recorder.inputs.push(input)

      if (recorder.hold) await recorder.hold

      yield { parts: [], status: 'streaming' }

      return { parts: [{ type: 'text', text: 'ok' }], status: 'ready' }
    },
  }
}

interface Handles {
  thread?: ReturnType<typeof useAIThread>
  composer?: ReturnType<typeof useAIComposer>
  context?: ReturnType<typeof useAIContextInternal>
}

function Provider(props: { children: ReactNode; recorder: Recorder }) {
  const built = useMemo(
    () =>
      createRuntimeBuilder()
        .transport(recordingTransport(props.recorder))
        .build(),
    [props.recorder]
  )
  const runtime = useRuntime(built)

  return <AIProvider runtime={runtime}>{props.children}</AIProvider>
}

function Probe(props: { handles: Handles }) {
  props.handles.thread = useAIThread()
  props.handles.composer = useAIComposer()
  props.handles.context = useAIContextInternal()

  return null
}

function Screen(props: { value: Record<string, unknown> | undefined }) {
  useAIMessageMetadata(props.value)

  return null
}

function setup(screens: Array<Record<string, unknown> | undefined> = []) {
  const recorder: Recorder = { inputs: [] }
  const handles: Handles = {}
  const tree = (values: Array<Record<string, unknown> | undefined>) => (
    <Provider recorder={recorder}>
      {values.map((value, index) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: fixed test list
        <Screen key={index} value={value} />
      ))}
      <Probe handles={handles} />
    </Provider>
  )
  const view = render(tree(screens))

  return {
    recorder,
    handles,
    rerender: (values: Array<Record<string, unknown> | undefined>) =>
      view.rerender(tree(values)),
  }
}

async function runEnded(handles: Handles, count: number) {
  await waitFor(() => {
    const last = handles.thread?.messages.at(-1)

    expect(handles.thread?.messages).toHaveLength(count)
    expect(last?.parts).toEqual([{ type: 'text', text: 'ok' }])
  })
}

describe('message metadata', () => {
  it('sends sendMessage metadata', async () => {
    const { recorder, handles } = setup()

    act(() => handles.thread?.sendMessage({ text: 'hi', metadata: { a: 1 } }))

    await waitFor(() => expect(recorder.inputs).toHaveLength(1))
    expect(recorder.inputs[0].metadata).toEqual({ a: 1 })
    expect(recorder.inputs[0].trigger.message.metadata).toEqual({ a: 1 })
  })

  it('sends the screen metadata from a composer send', async () => {
    const { recorder, handles } = setup([{ cms: { store: 's' } }])

    act(() => handles.composer?.setText('hi'))
    act(() => handles.composer?.send())

    await waitFor(() => expect(recorder.inputs).toHaveLength(1))
    expect(recorder.inputs[0].metadata).toEqual({ cms: { store: 's' } })
  })

  it('merges screen and send, send wins', async () => {
    const { recorder, handles } = setup([
      { a: 1, b: 1 },
      { b: 2, c: 2 },
    ])

    act(() => handles.thread?.sendMessage({ text: 'x', metadata: { c: 3 } }))

    await waitFor(() => expect(recorder.inputs).toHaveLength(1))
    expect(recorder.inputs[0].metadata).toEqual({ a: 1, b: 2, c: 3 })
  })

  it('sends the latest hook value', async () => {
    const { recorder, handles, rerender } = setup([{ v: 1 }])

    rerender([{ v: 2 }])
    act(() => handles.thread?.sendMessage({ text: 'x' }))

    await waitFor(() => expect(recorder.inputs).toHaveLength(1))
    expect(recorder.inputs[0].metadata).toEqual({ v: 2 })
  })

  it('stops applying after unmount', async () => {
    const { recorder, handles, rerender } = setup([{ v: 1 }])

    rerender([])
    act(() => handles.thread?.sendMessage({ text: 'x' }))

    await waitFor(() => expect(recorder.inputs).toHaveLength(1))
    expect(recorder.inputs[0].metadata).toEqual({})
    expect(recorder.inputs[0].trigger.message.metadata).toBeUndefined()
  })

  it('shows the recorded metadata before the first snapshot', async () => {
    const { recorder, handles } = setup([{ v: 1 }])
    let release = () => {}

    recorder.hold = new Promise<void>((resolve) => {
      release = resolve
    })

    act(() => handles.composer?.setText('hi'))
    act(() => handles.composer?.send())

    await waitFor(() => expect(recorder.inputs).toHaveLength(1))
    await waitFor(() =>
      expect(handles.thread?.messages[0]?.metadata).toEqual({ v: 1 })
    )

    await act(async () => release())
  })

  it('a reload keeps the send metadata and reads the screen value live', async () => {
    const { recorder, handles, rerender } = setup([{ page: 'a' }])

    act(() => handles.thread?.sendMessage({ text: 'x', metadata: { s: 1 } }))
    await runEnded(handles, 2)

    rerender([{ page: 'b' }])

    const runtime = handles.context?.runtime

    if (!runtime) throw new Error('no runtime')

    act(() => {
      getRuntimeCore(runtime).engine.thread.getMessageByIndex(1).reload()
    })

    await waitFor(() => expect(recorder.inputs).toHaveLength(2))
    expect(recorder.inputs[1].metadata).toEqual({ page: 'b', s: 1 })
    await waitFor(() =>
      expect(handles.thread?.messages[0]?.metadata).toEqual({
        page: 'b',
        s: 1,
      })
    )
  })

  it('earlier user messages in the run input carry their metadata', async () => {
    const { recorder, handles } = setup()

    act(() => handles.thread?.sendMessage({ text: 'one', metadata: { n: 1 } }))
    await runEnded(handles, 2)
    act(() => handles.thread?.sendMessage({ text: 'two', metadata: { n: 2 } }))

    await waitFor(() => expect(recorder.inputs).toHaveLength(2))
    expect(recorder.inputs[1].messages[0].metadata).toEqual({ n: 1 })
    expect(recorder.inputs[1].metadata).toEqual({ n: 2 })
  })

  it('throws outside AIProvider', () => {
    const threadError = captureError(() => useAIThread())
    const hookError = captureError(() => useAIMessageMetadata({}))

    expect(hookError).toBeDefined()
    expect(hookError?.message).toBe(threadError?.message)
  })
})

function captureError(hook: () => unknown): Error | undefined {
  try {
    renderHook(hook)
  } catch (error) {
    return error as Error
  }

  return undefined
}
