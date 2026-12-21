/**
 * Runs the transport for each run and passes its snapshots to the chat.
 */

import type {
  ChatModelAdapter,
  ChatModelRunOptions,
  ChatModelRunResult,
  ThreadMessage,
  ThreadUserMessage,
} from '@assistant-ui/react'

import type { AIMessagePart } from '../types/public'
import { generateId } from '../utils/generate-id'
import { readErrorCode } from '../utils/to-ai-thread-error'
import type {
  BuiltRuntime,
  RuntimeRunInput,
  RuntimeSnapshot,
  StreamTransport,
} from './types'
import type { RunEnd, RunStart } from './run-observer'
import type { RuntimeChannel } from './runtime-core'
import {
  getLastThreadUserMessage,
  mapThreadMessagesToAIMessages,
  mapThreadUserMessageToAIMessage,
} from './bridge/map-from-assistant-ui'
import {
  mergeMetadata,
  readCustomMetadata,
  SEND_METADATA_KEY,
  toEngineMetadata,
} from './bridge/message-metadata'
import {
  mapAIMessagePartsToContentParts,
  mapStreamStatus,
} from './bridge/map-to-assistant-ui'

function resolveThreadId(channel: RuntimeChannel): string {
  const resolve = channel.threadIdResolver.current

  if (!resolve) {
    throw new Error('useRuntime: a run needs the runtime inside an AIProvider')
  }

  return resolve()
}

/**
 * True for an assistant message whose run failed. It keeps the error text for
 * the user, so it is not sent back to the transport as if the model said it.
 */
function isFailedAssistantMessage(message: ThreadMessage): boolean {
  return (
    message.role === 'assistant' &&
    message.status.type === 'incomplete' &&
    message.status.reason === 'error'
  )
}

/**
 * Merges the metadata of the mounted screens with the send's own, records it
 * for the user message and tells the readers. Returns the merged value.
 */
function recordRunMetadata(
  message: ThreadUserMessage,
  channel: RuntimeChannel
): Record<string, unknown> {
  const merged = mergeMetadata([
    ...[...channel.metadataSources].map((source) => source.current),
    readCustomMetadata(message.metadata?.custom, SEND_METADATA_KEY),
  ])

  if (Object.keys(merged).length > 0) {
    channel.messageMetadata.set(message.id, merged)
    channel.messageMetadataVersion.current += 1

    for (const listener of channel.messageMetadataListeners) listener()
  }

  return merged
}

function optionsToRunInput(
  options: ChatModelRunOptions,
  channel: RuntimeChannel
): RuntimeRunInput | null {
  const lastUser = getLastThreadUserMessage(options.messages)

  if (!lastUser) return null

  const metadata = recordRunMetadata(lastUser, channel)
  const recorded = channel.messageMetadata

  return {
    messages: mapThreadMessagesToAIMessages(
      options.messages.filter((message) => !isFailedAssistantMessage(message)),
      recorded
    ),
    trigger: {
      type: 'message',
      message: mapThreadUserMessageToAIMessage(lastUser, recorded),
    },
    metadata,
    abortSignal: options.abortSignal,
    runResponseId: options.unstable_assistantMessageId ?? generateId('asst'),
    threadId: resolveThreadId(channel),
  }
}

const ABORTED = Symbol('aborted')

/** One snapshot of the transport. `done` marks the final one. */
interface TransportStep {
  snapshot: RuntimeSnapshot
  done: boolean
}

/**
 * Reads the transport until it ends or `signal` aborts. On abort it ends at
 * once, without waiting for a transport stuck in a pull, and without
 * throwing, even if the transport throws afterwards. It always closes the
 * transport generator.
 */
async function* abortable(
  generator: AsyncGenerator<RuntimeSnapshot, RuntimeSnapshot>,
  signal: AbortSignal
): AsyncGenerator<TransportStep, void> {
  const aborted = new Promise<typeof ABORTED>((resolve) => {
    if (signal.aborted) {
      resolve(ABORTED)

      return
    }

    signal.addEventListener('abort', () => resolve(ABORTED), { once: true })
  })
  let finished = false
  let stuck = false

  try {
    while (!signal.aborted) {
      const result = await Promise.race([generator.next(), aborted])

      if (result === ABORTED || signal.aborted) {
        stuck = result === ABORTED

        return
      }

      yield { snapshot: result.value, done: result.done === true }

      if (result.done) {
        finished = true

        return
      }
    }
  } catch (error) {
    finished = true

    if (!signal.aborted) throw error
  } finally {
    if (!finished) {
      const closing = generator.return({ parts: [] }).catch(() => undefined)

      // A transport stuck in a pull closes only after that pull: do not wait.
      if (!stuck) await closing
    }
  }
}

function toErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

function textPart(text: string): AIMessagePart[] {
  return [{ type: 'text', text }]
}

/** What {@link streamTransportRun} needs to know about the run it reads. */
export interface TransportRunContext {
  /** Ends the run: the generator stops being read and is closed. */
  signal: AbortSignal
  /** Id of the run, which is the id of its assistant message. */
  runId: string
  threadId: string
  /** Id of the message the run answers. */
  userMessageId: string
}

/** How a run read by {@link streamTransportRun} ended. */
export interface TransportRunResult {
  /** The end the observers received. */
  end: RunEnd
  /** True when the generator threw instead of returning a final snapshot. */
  threw: boolean
}

/**
 * Reads a transport generator for one run, live or resumed: tells the
 * observers when it starts, every snapshot and how it ends, records it as the
 * last run, and yields the updates of the assistant message. A throw of the
 * generator ends the run as failed and keeps the parts already received; it
 * is not rethrown. Returns how the run ended.
 */
export async function* streamTransportRun(
  generator: AsyncGenerator<RuntimeSnapshot, RuntimeSnapshot>,
  context: TransportRunContext,
  channel: RuntimeChannel
): AsyncGenerator<ChatModelRunResult, TransportRunResult> {
  const { signal, runId, threadId, userMessageId } = context

  const start: RunStart = {
    runId,
    threadId,
    userMessageId,
    startedAt: new Date().toISOString(),
  }

  channel.lastRun.current = { runId, threadId }

  for (const observer of channel.observers) observer.onRunStart(start)

  let lastEmittedParts: AIMessagePart[] | undefined
  let lastMessageId: string | undefined
  let emittedMessageId: string | undefined
  let final: RuntimeSnapshot | undefined
  let thrown: string | undefined
  let thrownCode: string | undefined

  /**
   * Reports every snapshot and gives the update for the chat, or `null`
   * when its parts are the array already shown. A failed final snapshot
   * is always given, so the message ends as failed.
   */
  const emit = (step: TransportStep): ChatModelRunResult | null => {
    const { snapshot, done } = step

    for (const observer of channel.observers) {
      observer.onSnapshot(runId, snapshot)
    }

    const failed = done && snapshot.status === 'error'
    const parts =
      failed && snapshot.parts.length === 0 && snapshot.errorMessage
        ? textPart(snapshot.errorMessage)
        : snapshot.parts

    if (snapshot.messageId !== undefined) lastMessageId = snapshot.messageId

    if (
      parts === lastEmittedParts &&
      lastMessageId === emittedMessageId &&
      !failed
    ) {
      return null
    }

    lastEmittedParts = parts
    emittedMessageId = lastMessageId

    const metadata = toEngineMetadata(
      lastMessageId === undefined ? undefined : { messageId: lastMessageId }
    )

    return {
      ...(metadata && { metadata }),
      content: mapAIMessagePartsToContentParts(parts, runId),
      status: done
        ? (mapStreamStatus(snapshot.status) ?? {
            type: 'complete' as const,
            reason: 'stop' as const,
          })
        : mapStreamStatus(snapshot.status),
    }
  }

  try {
    for await (const step of abortable(generator, signal)) {
      const update = emit(step)

      if (update) yield update

      if (step.done) final = step.snapshot
    }
  } catch (error) {
    thrown = toErrorMessage(error)
    thrownCode = readErrorCode(error)

    // Parts already received stay, as with a failed final snapshot.
    const kept = lastEmittedParts?.length ? lastEmittedParts : undefined

    yield {
      content: mapAIMessagePartsToContentParts(kept ?? textPart(thrown), runId),
      status: { type: 'incomplete' as const, reason: 'error' as const },
    }
  }

  const end: RunEnd =
    thrown !== undefined
      ? {
          status: 'error',
          error: thrown,
          ...(thrownCode !== undefined && { errorCode: thrownCode }),
          cancelled: false,
        }
      : final
        ? {
            status: final.status ?? 'ready',
            ...(final.status === 'error' && {
              error: final.errorMessage ?? 'The run failed',
              ...(final.errorCode !== undefined && {
                errorCode: final.errorCode,
              }),
            }),
            cancelled: false,
          }
        : { status: 'ready', cancelled: true }

  for (const observer of channel.observers) observer.onRunEnd(runId, end)

  return { end, threw: thrown !== undefined }
}

/**
 * Calls `run` of the transport on the first read, so a transport that
 * throws as it is called fails the run like one that throws while running.
 */
async function* deferRun(
  transport: StreamTransport,
  input: RuntimeRunInput
): AsyncGenerator<RuntimeSnapshot, RuntimeSnapshot> {
  return yield* transport.run(input)
}

export function createChatModelAdapterFromTransport(
  built: BuiltRuntime,
  channel: RuntimeChannel
): ChatModelAdapter {
  return {
    async *run(
      options: ChatModelRunOptions
    ): AsyncGenerator<ChatModelRunResult, void> {
      const input = optionsToRunInput(options, channel)

      if (!input) {
        yield {
          content: [{ type: 'text' as const, text: '' }],
          status: { type: 'complete' as const, reason: 'stop' as const },
        }

        return
      }

      yield* streamTransportRun(
        deferRun(built.transport, input),
        {
          signal: input.abortSignal,
          runId: input.runResponseId,
          threadId: input.threadId,
          userMessageId: input.trigger.message.id,
        },
        channel
      )
    },
  }
}
