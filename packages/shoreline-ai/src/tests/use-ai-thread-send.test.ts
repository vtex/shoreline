import { describe, expect, it, renderHook } from '@vtex/shoreline-test-utils'
import { vi } from 'vitest'

import { useAIThread } from '../hooks/use-ai-thread'

const append = vi.fn()
const cancelRun = vi.fn()

vi.mock('@assistant-ui/react', () => ({
  useAui: () => ({
    thread: { append, cancelRun, source: {} },
  }),
  useAuiState: () => [],
}))

vi.mock('../runtime/runtime-core', () => ({
  getRuntimeCore: () => ({
    messageMetadata: new Map(),
    messageMetadataListeners: new Set(),
    messageMetadataVersion: { current: 0 },
    cancel: { getPhase: () => 'idle' },
  }),
}))

vi.mock('../components/provider/ai-context', () => ({
  useAIContextInternal: () => ({
    threadId: 'thread-a',
    isOpeningThread: false,
    error: null,
  }),
}))

describe('useAIThread.sendMessage', () => {
  it('appends user message and starts the run', () => {
    const { result } = renderHook(() => useAIThread())

    result.current.sendMessage({ text: 'Hello' })

    expect(append).toHaveBeenCalledWith(
      expect.objectContaining({
        role: 'user',
        startRun: true,
        content: expect.arrayContaining([
          expect.objectContaining({ type: 'text', text: 'Hello' }),
        ]),
      })
    )
  })

  it('sends metadata on the message', () => {
    append.mockClear()
    const { result } = renderHook(() => useAIThread())

    result.current.sendMessage({ text: 'Hi', metadata: { a: 1 } })

    expect(append).toHaveBeenCalledWith(
      expect.objectContaining({
        metadata: { custom: { shorelineAISend: { a: 1 } } },
      })
    )
  })

  it('appends without metadata when none is given', () => {
    append.mockClear()
    const { result } = renderHook(() => useAIThread())

    result.current.sendMessage({ text: 'Hi' })

    expect(append.mock.calls[0][0]).not.toHaveProperty('metadata')
  })
})
