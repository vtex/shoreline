/**
 * Types for the stream transport, the attachment handler and the builder.
 *
 * @status experimental
 */

import type {
  AIMessage,
  AIMessagePart,
  AIResourcePart,
  StreamStatus,
} from '../types/public'

/**
 * What initiated a model run.
 *
 * @status experimental
 * @example
 * const text = input.trigger.message.parts.find((part) => part.type === 'text')
 */
export interface RuntimeRunTrigger {
  type: 'message'
  /** User message that started this run. */
  message: AIMessage
}

/**
 * Input passed to {@link StreamTransport.run} for each model run.
 *
 * @status experimental
 * @example
 * async *run({ messages, trigger, abortSignal, threadId }) {
 *   // call your backend with trigger.message and threadId
 * }
 */
export interface RuntimeRunInput {
  /** The whole thread, including the user message of this run. */
  messages: AIMessage[]
  /** What started the run. */
  trigger: RuntimeRunTrigger
  /** Aborts when the user cancels or switches thread. Stop your request on it. */
  abortSignal: AbortSignal
  /** Id of the assistant message this run creates. */
  runResponseId: string
  /**
   * Id of the thread the run belongs to. It comes from `AIProvider`: when no
   * thread is open, the provider creates the id before the run starts and
   * reports it with `onThreadChange`.
   */
  threadId: string
  /**
   * Metadata of this run: the metadata of every mounted
   * `useAIMessageMetadata`, merged with the `metadata` of `sendMessage`, which
   * wins. `trigger.message.metadata` holds the same value. `{}` when there is
   * none.
   */
  metadata: Record<string, unknown>
}

/**
 * The assistant message at one moment of a run. It replaces the previous
 * snapshot.
 *
 * @status experimental
 * @example
 * const snapshot: RuntimeSnapshot = {
 *   parts: [{ type: 'text', text: 'Hello' }],
 *   status: 'streaming',
 * }
 */
export interface RuntimeSnapshot {
  /** All parts of the assistant message so far. */
  parts: AIMessagePart[]
  /**
   * Status of the run. Return `'error'` in the final snapshot to fail the run.
   * `'canceling'` and `'cancel_failed'` come only from `cancelRun`, never
   * from a snapshot.
   * @default undefined
   */
  status?: Exclude<StreamStatus, 'canceling' | 'cancel_failed'>
  /**
   * Text shown in the message when the final snapshot has `status: 'error'`
   * and no parts. It is also the `message` of the run error.
   * @default undefined
   */
  errorMessage?: string
  /**
   * Machine-readable reason of a failed run, for example `'unauthorized'`.
   * It is the `code` of the run error. Used when the final snapshot has
   * `status: 'error'`.
   * @default undefined
   */
  errorCode?: string
  /**
   * Id the backend gave the assistant message. The last one you report is
   * `metadata.messageId` of the message. The in-memory `id` of a message is
   * not stable across sessions: key your data on `metadata.messageId`.
   * @default undefined
   */
  messageId?: string
  /**
   * Any data you want to see in the stream debug panel. The package only
   * stores it and never reads it. Do not change it after you yield it.
   * @default undefined
   */
  debug?: unknown
}

/**
 * Your backend. `run` is an async generator: `yield` a snapshot each time the
 * answer grows and `return` the final snapshot when it ends. Each snapshot
 * holds the whole assistant message so far, not only the new part.
 *
 * If `run` throws, the run fails: the assistant message shows the error text
 * and `useAIStatus` reports the `error` status. If the user cancels, the
 * package stops reading from the generator.
 *
 * @status experimental
 * @example
 * const transport: StreamTransport = {
 *   async *run({ trigger }) {
 *     yield { parts: [{ type: 'text', text: 'Thinking' }], status: 'streaming' }
 *
 *     return { parts: [{ type: 'text', text: 'Done' }], status: 'ready' }
 *   },
 * }
 */
export interface StreamTransport {
  run(input: RuntimeRunInput): AsyncGenerator<RuntimeSnapshot, RuntimeSnapshot>
  /**
   * Called with the id of a thread that opens, to ask whether a run is still
   * going on for it in your backend. Return a generator with the same shape
   * as `run` to attach to that run, or `null` when there is none. The
   * snapshots fill a new assistant message, after the last message of the
   * thread.
   * @default undefined
   */
  resumeRun?(
    input: RuntimeResumeInput
  ): Promise<AsyncGenerator<RuntimeSnapshot, RuntimeSnapshot> | null>
  /**
   * Called to cancel a run in your backend. Resolve when the cancel is
   * confirmed. Reject when it cannot be confirmed.
   * @default undefined
   */
  cancelRun?(input: RuntimeCancelInput): Promise<void>
}

/**
 * Input passed to {@link StreamTransport.resumeRun}.
 *
 * @status experimental
 * @example
 * async resumeRun({ threadId, abortSignal }) {
 *   const run = await findRunInProgress(threadId, { signal: abortSignal })
 *
 *   return run ? readRun(run, abortSignal) : null
 * }
 */
export interface RuntimeResumeInput {
  /** Id of the thread that was opened. */
  threadId: string
  /**
   * Aborts when the result is no longer needed: when the user sends,
   * switches thread or the provider unmounts while the probe is pending,
   * and once the resumed run is over (the user stops it or sends over it,
   * it fails, or it ends by itself). Stop your request and close your
   * connection on it.
   */
  abortSignal: AbortSignal
}

/**
 * Input passed to {@link StreamTransport.cancelRun}.
 *
 * @status experimental
 * @example
 * async cancelRun({ threadId, abortSignal }) {
 *   await fetch(`/threads/${threadId}/cancel`, { method: 'POST', signal: abortSignal })
 * }
 */
export interface RuntimeCancelInput {
  /** Id of the thread whose run is cancelled. */
  threadId: string
  /**
   * Id of the assistant message of the run, made by the package for a live
   * run and for a resumed one. It is informational: if your backend cancels
   * by its own run id, keep that id in the transport, keyed by `threadId`.
   */
  runResponseId: string
  /** Aborts when the wait for the cancel is no longer needed. */
  abortSignal: AbortSignal
}

/**
 * A file the user added to the composer and that is not sent yet.
 *
 * @status experimental
 * @example
 * async send(pending: PendingAttachment) {
 *   return { type: 'resource', uri: await upload(pending.file), name: pending.name }
 * }
 */
export interface PendingAttachment {
  /** Id of the attachment in the composer. */
  id: string
  /** The file the user picked. */
  file: File
  /** File name. */
  name: string
  /** MIME type of the file. It is empty when the browser does not know it. */
  contentType: string
}

/**
 * Where an attachment call happens. The second argument of
 * {@link AttachmentHandler.add}, {@link AttachmentHandler.send} and
 * {@link AttachmentHandler.remove}.
 *
 * @status experimental
 * @example
 * async *add(file, { threadId }) {
 *   await upload(file, `/threads/${threadId}/files`)
 *   yield { progress: 1, status: 'ready' }
 * }
 */
export interface AttachmentContext {
  /**
   * Id of the thread the file belongs to. When no thread is open, a new one
   * is created as the file is added, and `onThreadChange` reports it.
   */
  threadId: string
}

/**
 * One step of an upload, yielded by {@link AttachmentHandler.add}.
 *
 * @status experimental
 * @example
 * yield { progress: 0.5, status: 'uploading' } satisfies AttachmentUploadState
 */
export interface AttachmentUploadState {
  /** Upload progress from 0 to 1. */
  progress: number
  /** `uploading` while sending, `ready` when done, `error` when it failed. */
  status: 'uploading' | 'ready' | 'error'
  /**
   * Message shown on the chip when `status` is `error`.
   * @default undefined
   */
  error?: string
}

/**
 * Handles file uploads. Pass it to `createRuntimeBuilder().attachments()`.
 *
 * `add` yields upload states: the composer shows the progress and, on an
 * `error` state, a chip the user can remove. `send` runs when the message is
 * sent and returns the resource the transport receives. `remove` runs when
 * the user removes a file that was added.
 *
 * @status experimental
 * @example
 * const handler: AttachmentHandler = {
 *   accept: 'image/*,.pdf',
 *   maxSize: 5 * 1024 * 1024,
 *   maxCount: 3,
 *   async *add(file) {
 *     yield { progress: 0.5, status: 'uploading' }
 *     yield { progress: 1, status: 'ready' }
 *   },
 *   async send(pending) {
 *     return {
 *       type: 'resource',
 *       uri: await upload(pending.file),
 *       name: pending.name,
 *       mimeType: pending.contentType,
 *       size: pending.file.size,
 *     }
 *   },
 *   async remove() {},
 * }
 */
export interface AttachmentHandler {
  /**
   * File types the picker offers and the composer accepts, as in the HTML
   * `accept` attribute (for example `image/*,.pdf`).
   * @default '*'
   */
  accept?: string
  /**
   * Largest file size in bytes. A larger file shows an error chip and is
   * not uploaded.
   * @default undefined
   */
  maxSize?: number
  /**
   * Most files the composer holds at once. Files beyond it show an error
   * chip and are not uploaded.
   * @default undefined
   */
  maxCount?: number
  /**
   * Starts the upload of a picked file. Yield `uploading` states with the
   * progress, then a `ready` state. Yield an `error` state to fail without
   * throwing. If it throws, the chip also shows an error.
   */
  add(
    file: File,
    context: AttachmentContext
  ): AsyncIterable<AttachmentUploadState>
  /**
   * Called when the message is sent. Return the resource that the transport
   * receives in `trigger.message.parts`.
   */
  send(
    pending: PendingAttachment,
    context: AttachmentContext
  ): Promise<AIResourcePart>
  /**
   * Called when the user removes a file that was added and not yet sent.
   * Use it to delete the uploaded file.
   */
  remove(pending: PendingAttachment, context: AttachmentContext): Promise<void>
}

/**
 * Result of `build()`. Pass it to `useRuntime`.
 *
 * @status experimental
 * @example
 * const built: BuiltRuntime = createRuntimeBuilder().transport(myTransport).build()
 */
export interface BuiltRuntime {
  /** Transport set with `transport()`. */
  transport: StreamTransport
  /**
   * Handler set with `attachments()`. Without it the composer has no uploads.
   * @default undefined
   */
  attachmentHandler?: AttachmentHandler
}

/**
 * Builder returned by `createRuntimeBuilder`. `build()` needs a transport.
 *
 * @status experimental
 * @example
 * const builder: RuntimeBuilder = createRuntimeBuilder()
 */
export interface RuntimeBuilder<HasTransport extends boolean = false> {
  /** Sets the backend. Required before `build()`. */
  transport(transport: StreamTransport): RuntimeBuilder<true>
  /** Turns on file uploads in the composer. */
  attachments(handler: AttachmentHandler): RuntimeBuilder<HasTransport>
  /** Returns the result to pass to `useRuntime`. */
  build(this: RuntimeBuilder<true>): BuiltRuntime
}
