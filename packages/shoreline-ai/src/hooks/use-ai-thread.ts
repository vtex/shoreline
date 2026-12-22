/**
 * Thread-level operations and message access.
 *
 * @status experimental
 */

import { useAui, useAuiState } from '@assistant-ui/react'
import { useCallback, useMemo, useSyncExternalStore } from 'react'

import { useAIContextInternal } from '../components/provider/ai-context'
import { loadThreadMessages } from '../runtime/load-thread-messages'
import { mapThreadMessageToAIMessage } from '../runtime/bridge/map-from-assistant-ui'
import { SEND_METADATA_KEY } from '../runtime/bridge/message-metadata'
import { getRuntimeCore } from '../runtime/runtime-core'
import { mapAIMessageInputToContent } from '../runtime/map-message-input'
import type { AIMessage, AIMessageInput, AIThreadError } from '../types/public'
import { useStopGeneration } from './use-stop-generation'

/**
 * Returns the messages of the active thread and the actions to send, stop,
 * switch, create and load threads. `isOpeningThread` and `error` come from
 * `threads.load` of `AIProvider`.
 *
 * When the transport implements `cancelRun`, `stopGeneration` also asks the
 * backend to cancel the run and the status is `'canceling'` until it answers.
 * While it waits a new `stopGeneration` does nothing; after a failed cancel
 * (`'cancel_failed'`) it retries, like `retryCancel`. `retryCancel` does
 * nothing in any other status. `sendMessage` does nothing while a cancel is
 * not confirmed.
 *
 * @status experimental
 * @example
 * const { messages, sendMessage, switchThread } = useAIThread()
 *
 * sendMessage({ text: 'Hello' })
 */
export function useAIThread(): {
  messages: AIMessage[]
  threadId: string | null
  isOpeningThread: boolean
  error: AIThreadError | null
  isEmpty: boolean
  sendMessage: (input: AIMessageInput) => void
  stopGeneration: () => void
  retryCancel: () => void
  switchThread: (threadId: string) => void
  createThread: () => string
  loadMessages: (messages: AIMessage[]) => void
} {
  const {
    threadId,
    openThread: switchThread,
    startThread: createThread,
    retryCancel,
    runtime,
    isOpeningThread,
    error,
  } = useAIContextInternal()
  const aui = useAui()
  const threadMessages = useAuiState((s) =>
    aui.thread.source ? s.thread.messages : []
  )

  const {
    messageMetadata,
    messageMetadataListeners,
    messageMetadataVersion,
    cancel,
  } = getRuntimeCore(runtime)
  const metadataVersion = useSyncExternalStore(
    useCallback(
      (notify: () => void) => {
        messageMetadataListeners.add(notify)

        return () => {
          messageMetadataListeners.delete(notify)
        }
      },
      [messageMetadataListeners]
    ),
    () => messageMetadataVersion.current,
    // The same value on the server, so a server render does not fail.
    () => messageMetadataVersion.current
  )

  const messages: AIMessage[] = useMemo(
    () =>
      threadMessages.map((message) =>
        mapThreadMessageToAIMessage(message, messageMetadata)
      ),
    // biome-ignore lint/correctness/useExhaustiveDependencies: re-map when metadata is recorded
    [threadMessages, messageMetadata, metadataVersion]
  )

  const isEmpty = threadMessages.length === 0

  const sendMessage = useCallback(
    (input: AIMessageInput) => {
      // The thread stays busy while a cancel waits for the backend.
      if (!aui.thread.source || cancel.getPhase() !== 'idle') return

      const content = mapAIMessageInputToContent(input)

      aui.thread.append({
        role: 'user',
        content,
        ...(input.metadata && {
          metadata: { custom: { [SEND_METADATA_KEY]: input.metadata } },
        }),
        startRun: true,
      })
    },
    [aui, cancel]
  )

  const stopGeneration = useStopGeneration()

  const loadMessages = useCallback(
    (history: AIMessage[]) => {
      loadThreadMessages(runtime, history)
    },
    [runtime]
  )

  return {
    messages,
    threadId,
    isOpeningThread,
    error,
    isEmpty,
    sendMessage,
    stopGeneration,
    retryCancel,
    switchThread,
    createThread,
    loadMessages,
  }
}
