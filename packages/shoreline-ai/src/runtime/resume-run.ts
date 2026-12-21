/**
 * Attaches the thread to a run that is still going on in the backend.
 */

import type {
  ChatModelRunOptions,
  ChatModelRunResult,
} from '@assistant-ui/react'

import type { AIRuntime } from '../types/runtime'
import { generateId } from '../utils/generate-id'
import { streamTransportRun } from './create-chat-model-adapter'
import type { RunEnd } from './run-observer'
import { getRuntimeCore } from './runtime-core'
import type { RuntimeResumeInput, RuntimeSnapshot } from './types'

/**
 * How {@link resumeThreadRun} settled: `'none'` when there was nothing to
 * resume, `'ended'` when the resumed run ended by itself (a final snapshot or
 * a throw), `'aborted'` when it was stopped before (the signal, a cancel or a
 * thread switch).
 */
export type ResumeOutcome = 'none' | 'ended' | 'aborted'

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
 * resolves `'ended'`. Rejects when `resumeRun` of the transport rejects.
 */
export async function resumeThreadRun(
  runtime: AIRuntime,
  input: RuntimeResumeInput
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
  const messages = thread.getState().messages
  const parentId = messages[messages.length - 1]?.id ?? null
  const userMessageId =
    [...messages].reverse().find((message) => message.role === 'user')?.id ?? ''
  let read = false
  let end: RunEnd | undefined

  async function* stream(
    options: ChatModelRunOptions
  ): AsyncGenerator<ChatModelRunResult, void> {
    read = true

    const stop = anySignal([options.abortSignal, input.abortSignal])

    try {
      end = yield* streamTransportRun(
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
    // an abort that only came from `input` is marked here.
    if (input.abortSignal.aborted && !options.abortSignal.aborted) {
      yield { status: { type: 'incomplete', reason: 'cancelled' } }
    }
  }

  try {
    // The engine returns the promise of the run, though its type says void.
    await (thread.resumeRun({ parentId, stream }) as unknown)
  } finally {
    if (!read) closeUnread(generator)
  }

  return end?.cancelled === false ? 'ended' : 'aborted'
}
