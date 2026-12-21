/**
 * Attaches the thread to a run that is still going on in the backend.
 */

import type {
  ChatModelRunOptions,
  ChatModelRunResult,
} from '@assistant-ui/react'

import type { AIRuntime } from '../types/runtime'
import { generateId } from '../utils/generate-id'
import {
  streamTransportRun,
  type TransportRunResult,
} from './create-chat-model-adapter'
import { getRuntimeCore } from './runtime-core'
import type { RuntimeResumeInput, RuntimeSnapshot } from './types'

/**
 * How {@link resumeThreadRun} settled:
 * - `'none'`: there was nothing to resume.
 * - `'ended'`: the generator returned a final snapshot (`ready` or `error`).
 * - `'failed'`: the generator threw. The run ended as failed with the parts
 *   already received kept.
 * - `'aborted'`: the run was stopped before it ended (the signal, a user
 *   stop, a thread switch), the thread was already running, or the stream
 *   was never read.
 */
export type ResumeOutcome = 'none' | 'ended' | 'failed' | 'aborted'

/** A signal that aborts when any of `signals` aborts. Call `dispose` after use. */
function anySignal(signals: AbortSignal[]): {
  signal: AbortSignal
  dispose: () => void
} {
  const controller = new AbortController()
  const abort = () => controller.abort()

  for (const signal of signals) {
    if (signal.aborted) {
      abort()
      break
    }

    signal.addEventListener('abort', abort, { once: true })
  }

  return {
    signal: controller.signal,
    dispose: () => {
      for (const signal of signals) signal.removeEventListener('abort', abort)
    },
  }
}

function closeUnread(
  generator: AsyncGenerator<RuntimeSnapshot, RuntimeSnapshot>
): void {
  generator.return({ parts: [] }).catch(() => undefined)
}

/**
 * Asks the transport for a run in progress in `input.threadId` and, when it
 * gives one, streams it into the open thread as a run: the thread is busy,
 * the snapshots fill a new assistant message after the last message, and the
 * observers follow it as any run. The assistant message id is made by the
 * runtime. A generator that throws ends the run as failed (parts kept) and
 * resolves `'failed'`. Nothing is resumed while the thread is already
 * running. Rejects only when `resumeRun` of the transport rejects.
 *
 * `options.onAttach` is called once, right before the run attaches to the
 * thread (after the probe gave a generator that is not dropped). A caller
 * uses it to tell its own run start from the start of another run.
 */
export async function resumeThreadRun(
  runtime: AIRuntime,
  input: RuntimeResumeInput,
  options: { onAttach?: () => void } = {}
): Promise<ResumeOutcome> {
  const core = getRuntimeCore(runtime)
  const { transport, engine } = core

  if (!transport.resumeRun) return 'none'

  const resumed = await transport.resumeRun(input)

  if (!resumed) return 'none'

  const generator: AsyncGenerator<RuntimeSnapshot, RuntimeSnapshot> = resumed

  // A late result of a probe that was aborted is dropped.
  if (input.abortSignal.aborted) {
    closeUnread(generator)

    return 'aborted'
  }

  const thread = engine.thread

  // A run that started during the probe (a send, an edit, a reload) owns
  // the thread: two runs at once would break it.
  if (thread.getState().isRunning) {
    closeUnread(generator)

    return 'aborted'
  }

  const messages = thread.getState().messages
  const parentId = messages[messages.length - 1]?.id ?? null
  const userMessageId =
    [...messages].reverse().find((message) => message.role === 'user')?.id ?? ''
  let read = false
  let result: TransportRunResult | undefined

  async function* stream(
    options: ChatModelRunOptions
  ): AsyncGenerator<ChatModelRunResult, void> {
    read = true

    const stop = anySignal([options.abortSignal, input.abortSignal])

    try {
      result = yield* streamTransportRun(
        generator,
        {
          signal: stop.signal,
          runId: options.unstable_assistantMessageId ?? generateId('asst'),
          threadId: input.threadId,
          userMessageId,
        },
        core
      )
    } finally {
      stop.dispose()
    }

    // The engine marks the message cancelled when its own signal aborts;
    // an abort that only came from `input` is marked here. A run that ended
    // by itself keeps its status, even if the signal aborts afterwards.
    if (
      result?.end.cancelled &&
      input.abortSignal.aborted &&
      !options.abortSignal.aborted
    ) {
      yield { status: { type: 'incomplete', reason: 'cancelled' } }
    }
  }

  options.onAttach?.()

  try {
    // The engine returns the promise of the run, though its type says void.
    await (thread.resumeRun({ parentId, stream }) as unknown)
  } finally {
    if (!read) closeUnread(generator)
  }

  if (!result || result.end.cancelled) return 'aborted'

  return result.threw ? 'failed' : 'ended'
}
