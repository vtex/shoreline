import type { ThreadMessage, ThreadUserMessage } from '@assistant-ui/react'
import { useMemo, type ReactNode } from 'react'
import {
  act,
  describe,
  expect,
  it,
  renderHook,
  waitFor,
} from '@vtex/shoreline-test-utils'

import { AIProvider } from '../../../components/provider/ai-provider'
import { useAIThread } from '../../../hooks/use-ai-thread'
import { createMockStreamTransport } from '../../../test-utils'
import type { AIMessage } from '../../../types/public'
import { createRuntimeBuilder } from '../../builder'
import { useRuntime } from '../../use-runtime'
import {
  mapThreadMessageToAIMessage,
  mapThreadUserMessageToAIMessage,
} from '../map-from-assistant-ui'
import { mergeMetadata } from '../message-metadata'

function Wrapper({ children }: { children: ReactNode }) {
  const built = useMemo(
    () =>
      createRuntimeBuilder()
        .transport(createMockStreamTransport({ delayMs: 0 }))
        .build(),
    []
  )
  const runtime = useRuntime(built)

  return <AIProvider runtime={runtime}>{children}</AIProvider>
}

const at = '2026-01-01T00:00:00.000Z'

function userMessage(custom: Record<string, unknown>): ThreadUserMessage {
  return {
    id: 'u1',
    role: 'user',
    createdAt: new Date(at),
    content: [{ type: 'text', text: 'hi' }],
    attachments: [],
    metadata: { custom },
  } as unknown as ThreadUserMessage
}

describe('message metadata', () => {
  it('round-trips metadata for every role', async () => {
    const history: AIMessage[] = [
      {
        id: 'u1',
        role: 'user',
        createdAt: at,
        parts: [{ type: 'text', text: 'hi' }],
        metadata: { cms: { store: 's', branch: 'b' } },
      },
      {
        id: 'a1',
        role: 'assistant',
        createdAt: at,
        parts: [{ type: 'text', text: 'hello' }],
        metadata: { a: 1 },
      },
      {
        id: 's1',
        role: 'system',
        createdAt: at,
        parts: [{ type: 'text', text: 'rules' }],
        metadata: { s: true },
      },
    ]
    const { result } = renderHook(() => useAIThread(), { wrapper: Wrapper })

    act(() => result.current.loadMessages(history))

    await waitFor(() => expect(result.current.messages).toHaveLength(3))
    expect(result.current.messages.map((m) => m.metadata)).toEqual([
      { cms: { store: 's', branch: 'b' } },
      { a: 1 },
      { s: true },
    ])
  })

  it('leaves metadata undefined when none was given', async () => {
    const history: AIMessage[] = [
      {
        id: 'u1',
        role: 'user',
        createdAt: at,
        parts: [{ type: 'text', text: 'hi' }],
      },
      {
        id: 'a1',
        role: 'assistant',
        createdAt: at,
        parts: [{ type: 'text', text: 'hello' }],
      },
    ]
    const { result } = renderHook(() => useAIThread(), { wrapper: Wrapper })

    act(() => result.current.loadMessages(history))

    await waitFor(() => expect(result.current.messages).toHaveLength(2))
    expect(result.current.messages.map((m) => m.metadata)).toEqual([
      undefined,
      undefined,
    ])
  })

  it('ignores engine-owned custom keys', () => {
    const message = userMessage({ quote: { text: 'x' } })

    expect(mapThreadUserMessageToAIMessage(message).metadata).toBeUndefined()
  })

  it('does not expose engine metadata on assistant messages', () => {
    const message = {
      id: 'a1',
      role: 'assistant',
      createdAt: new Date(at),
      content: [{ type: 'text', text: 'hello' }],
      status: { type: 'complete', reason: 'stop' },
      metadata: { custom: {}, steps: [], timing: {} },
    } as unknown as ThreadMessage

    expect(mapThreadMessageToAIMessage(message).metadata).toBeUndefined()
  })

  it('prefers the recorded value, then the message value, then the send value', () => {
    expect(
      mapThreadUserMessageToAIMessage(
        userMessage({ shorelineAISend: { s: 1 } })
      ).metadata
    ).toEqual({ s: 1 })

    const both = userMessage({
      shorelineAI: { m: 1 },
      shorelineAISend: { s: 1 },
    })

    expect(mapThreadUserMessageToAIMessage(both).metadata).toEqual({ m: 1 })
    expect(
      mapThreadUserMessageToAIMessage(both, new Map([['u1', { r: 1 }]]))
        .metadata
    ).toEqual({ r: 1 })
  })

  it('merges shallowly in order', () => {
    expect(mergeMetadata([{ a: 1, b: 1 }, undefined, { b: 2 }])).toEqual({
      a: 1,
      b: 2,
    })
    expect(mergeMetadata([{ cms: { a: 1 } }, { cms: { b: 2 } }])).toEqual({
      cms: { b: 2 },
    })
  })
})
