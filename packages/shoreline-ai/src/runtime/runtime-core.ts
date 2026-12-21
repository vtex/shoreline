/**
 * The object behind the public `AIRuntime`. Internal.
 */

import type { AssistantRuntime } from '@assistant-ui/react'
import invariant from 'tiny-invariant'

import type { AIRuntime } from '../types/runtime'
import type { AttachmentErrorReason } from './bridge/attachment-bridge'
import { type CancelStore, createCancelStore } from './cancel-store'
import type { RunObserver } from './run-observer'
import type { StreamTransport } from './types'

/**
 * State shared by the adapters, the provider and the hooks. It is created
 * before the engine because the adapters that the engine needs read it.
 */
export interface RuntimeChannel {
  /** Every provider that follows the runs of this runtime. */
  readonly observers: Set<RunObserver>
  /**
   * Gives the id of the thread a run belongs to, creating one when no thread
   * is open. Set by the provider that shows the thread; `null` without one.
   */
  readonly threadIdResolver: { current: (() => string) | null }
  /**
   * Why each failed attachment of the composer failed, by attachment id.
   * Written by the attachment adapter, read by the attachment chips.
   */
  readonly attachmentErrors: Map<string, AttachmentErrorReason>
  /**
   * The metadata of every mounted `useAIMessageMetadata`, in the order they
   * registered. Each ref holds the latest value.
   */
  readonly metadataSources: Set<{
    current: Record<string, unknown> | undefined
  }>
  /** Merged metadata of each user message, recorded when its run starts. */
  readonly messageMetadata: Map<string, Record<string, unknown>>
  /** Called after each write to `messageMetadata`. */
  readonly messageMetadataListeners: Set<() => void>
  /** Bumped on each write to `messageMetadata`. */
  readonly messageMetadataVersion: { current: number }
  /**
   * The run that started last, live or resumed: its run id (the id of its
   * assistant message) and its thread. `null` before the first run.
   */
  readonly lastRun: { current: { runId: string; threadId: string } | null }
  /**
   * The phase of a cancel that waits for `cancelRun` of the transport.
   * Written by the provider, read by `useAIStatus` and the send paths.
   */
  readonly cancel: CancelStore
}

/** The runtime returned by `useRuntime`. */
export interface RuntimeCore extends AIRuntime, RuntimeChannel {
  readonly engine: AssistantRuntime
  /** The transport the runtime was built with. */
  readonly transport: StreamTransport
}

export function createRuntimeChannel(): RuntimeChannel {
  return {
    observers: new Set(),
    threadIdResolver: { current: null },
    attachmentErrors: new Map(),
    metadataSources: new Set(),
    messageMetadata: new Map(),
    messageMetadataListeners: new Set(),
    messageMetadataVersion: { current: 0 },
    lastRun: { current: null },
    cancel: createCancelStore(),
  }
}

export function createRuntimeCore(
  engine: AssistantRuntime,
  channel: RuntimeChannel,
  transport: StreamTransport
): RuntimeCore {
  return { __shorelineRuntime: true, engine, transport, ...channel }
}

function isRuntimeCore(runtime: AIRuntime): runtime is RuntimeCore {
  return 'engine' in runtime && 'observers' in runtime
}

/** Gives the internals of a runtime created by `useRuntime`. */
export function getRuntimeCore(runtime: AIRuntime): RuntimeCore {
  invariant(
    isRuntimeCore(runtime),
    'AIProvider: pass the runtime returned by useRuntime'
  )

  return runtime
}
