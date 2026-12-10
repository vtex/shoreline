import { describe, expect, it } from 'vitest'

import { createRuntimeBuilder } from '../runtime/builder'
import { mapThreadUserMessageToAIMessage } from '../runtime/bridge/map-from-assistant-ui'
import type {
  RuntimeRunInput,
  RuntimeSnapshot,
  StreamTransport,
} from '../runtime/types'
import {
  mapAIMessagePartsToContentParts,
  mapAIMessagesToThreadMessages,
} from '../runtime/bridge/map-to-assistant-ui'
import type { AIMessage, AIMessagePart } from '../types/public'

function mockTransport(snapshots: RuntimeSnapshot[]): StreamTransport {
  return {
    async *run(_input: RuntimeRunInput) {
      for (const snapshot of snapshots) {
        yield snapshot
      }

      return snapshots[snapshots.length - 1] ?? { parts: [] }
    },
  }
}

describe('createRuntimeBuilder', () => {
  it('requires transport before build', () => {
    expect(() => createRuntimeBuilder().build()).toThrow(/transport/)
  })

  it('builds runtime with transport plugin', () => {
    const built = createRuntimeBuilder()
      .transport(
        mockTransport([
          { parts: [{ type: 'text', text: 'hello' }], status: 'streaming' },
          { parts: [{ type: 'text', text: 'hello world' }], status: 'ready' },
        ])
      )
      .build()

    expect(built.transport).toBeDefined()
  })
})

describe('mapAIMessagePartsToContentParts', () => {
  it('maps text and tool parts for Assistant-UI', () => {
    const mapped = mapAIMessagePartsToContentParts(
      [
        { type: 'text', text: 'Hi' },
        {
          type: 'tool',
          name: 'search',
          args: { q: 'x' },
          status: 'complete',
          metadata: { toolCallId: 'tc-1' },
        },
      ],
      'msg-1'
    )

    expect(mapped[0]).toEqual({ type: 'text', text: 'Hi' })
    expect(mapped[1]).toMatchObject({
      type: 'tool-call',
      toolCallId: 'tc-1',
      toolName: 'search',
    })
  })

  it('maps reasoning and resource parts', () => {
    const mapped = mapAIMessagePartsToContentParts(
      [
        { type: 'reasoning', text: 'thinking…', status: 'complete' },
        {
          type: 'resource',
          uri: 'vtex-artifact://1',
          name: 'doc.pdf',
          mimeType: 'application/pdf',
        },
        {
          type: 'resource',
          uri: 'data:image/png;base64,x',
          name: 'photo.png',
          mimeType: 'image/png',
        },
      ],
      'msg-1'
    )

    expect(mapped[0]).toMatchObject({ type: 'reasoning', text: 'thinking…' })
    expect(mapped[1]).toMatchObject({
      type: 'file',
      data: 'vtex-artifact://1',
      filename: 'doc.pdf',
      mimeType: 'application/pdf',
    })
    expect(mapped[2]).toMatchObject({
      type: 'image',
      image: 'data:image/png;base64,x',
      filename: 'photo.png',
    })
  })

  it('maps tool without toolCallId using a per-message index fallback', () => {
    const mapped = mapAIMessagePartsToContentParts(
      [
        {
          type: 'tool',
          name: 'search',
          args: {},
          status: 'error',
          error: { message: 'fail' },
        },
      ],
      'msg-1'
    )

    expect(mapped[0]).toMatchObject({
      type: 'tool-call',
      toolCallId: 'tool-msg-1-search-0',
      isError: true,
    })
  })

  it('gives tools without toolCallId different ids in different messages', () => {
    const search: AIMessagePart = {
      type: 'tool',
      name: 'search',
      args: {},
      status: 'complete',
    }
    const [first] = mapAIMessagePartsToContentParts([search], 'msg-1')
    const [second] = mapAIMessagePartsToContentParts([search], 'msg-2')

    expect(first).toMatchObject({ type: 'tool-call' })
    expect(second).toMatchObject({ type: 'tool-call' })
    expect((first as { toolCallId: string }).toolCallId).not.toBe(
      (second as { toolCallId: string }).toolCallId
    )
  })

  it('gives history messages without toolCallId different ids', () => {
    const message = (id: string): AIMessage => ({
      id,
      role: 'assistant',
      createdAt: '2026-01-01T00:00:00.000Z',
      parts: [{ type: 'tool', name: 'search', args: {}, status: 'complete' }],
    })
    const [a, b] = mapAIMessagesToThreadMessages([message('a'), message('b')])
    const idOf = (m: typeof a) =>
      (m.content as Array<{ toolCallId?: string }>)[0].toolCallId

    expect(idOf(a)).toBe('tool-a-search-0')
    expect(idOf(b)).toBe('tool-b-search-0')
  })
})

describe('mapThreadUserMessageToAIMessage', () => {
  it('maps text, file, and image content parts', () => {
    const message = mapThreadUserMessageToAIMessage({
      id: 'u1',
      role: 'user',
      createdAt: new Date('2026-01-01'),
      content: [
        { type: 'text', text: 'Hello' },
        {
          type: 'file',
          data: 'blob:file',
          mimeType: 'application/pdf',
          filename: 'a.pdf',
        },
        { type: 'image', image: 'data:image/png;base64,x', filename: 'x.png' },
      ],
      attachments: [],
      metadata: { custom: {} },
    })

    expect(message.parts).toEqual([
      { type: 'text', text: 'Hello' },
      {
        type: 'resource',
        uri: 'blob:file',
        name: 'a.pdf',
        mimeType: 'application/pdf',
      },
      {
        type: 'resource',
        uri: 'data:image/png;base64,x',
        name: 'x.png',
        mimeType: 'image/*',
      },
    ])
  })
})
