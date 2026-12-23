import { createContext, useContext } from 'react'
import invariant from 'tiny-invariant'

import type {
  AICanvasTarget,
  AIThreadError,
  ToolStatus,
} from '../../types/public'
import type { AIRuntime } from '../../types/runtime'
import type { AIThreadListState } from '../../types/threads'

interface CanvasState {
  open: boolean
  toolCallId: string | null
  toolName: string | null
  args?: unknown
  result?: unknown
  status?: ToolStatus
}

/** Public AI provider context. */
export interface AIContextValue {
  runtime: AIRuntime
  threadId: string | null
  canvas: CanvasState
  openCanvas: (target: AICanvasTarget) => void
  closeCanvas: () => void
}

/** @internal Used by the hooks to change the thread. */
export interface AIContextValueInternal extends AIContextValue {
  /**
   * Stops the run and opens the thread `id`: clears the messages and loads
   * them with `threads.load`. Does nothing more when `id` is already open.
   */
  openThread: (id: string) => void
  /** Stops the run and opens a new, empty thread. Returns its id. */
  startThread: () => string
  /**
   * Stops the active run. With `cancelRun` on the transport it also asks
   * the backend to cancel it and waits for the answer; while that wait is
   * pending it does nothing, and after a failed cancel it retries.
   */
  stopRun: () => void
  /** Asks the backend to cancel again after a failed cancel. */
  retryCancel: () => void
  isOpeningThread: boolean
  error: AIThreadError | null
  /** Error of the last run, or `null` when it did not fail. */
  runError: AIThreadError | null
  /**
   * Returns `true` the first time it sees `toolCallId` and `false` after
   * that, until the thread changes. Used to open a `defaultOpen` canvas once.
   */
  claimAutoOpen: (toolCallId: string) => boolean
}

const DEFAULT_CANVAS: CanvasState = {
  open: false,
  toolCallId: null,
  toolName: null,
}

export const AIContext = createContext<AIContextValueInternal | null>(null)

export function useAIContextInternal(): AIContextValueInternal {
  const context = useContext(AIContext)

  invariant(context, 'useAIContext must be used within an <AIProvider>')

  return context
}

export const AIThreadListContext = createContext<AIThreadListState | null>(null)

export function useAIThreadListContext(): AIThreadListState {
  const context = useContext(AIThreadListContext)

  invariant(context, 'useAIThreadList must be used within an <AIProvider>')

  return context
}

/**
 * Access AI provider state (runtime, thread id, canvas).
 *
 * @status experimental
 * @example
 * const { threadId, canvas, closeCanvas } = useAIContext()
 */
export function useAIContext(): AIContextValue {
  const { runtime, threadId, canvas, openCanvas, closeCanvas } =
    useAIContextInternal()

  return { runtime, threadId, canvas, openCanvas, closeCanvas }
}

export { DEFAULT_CANVAS }
export type { CanvasState }
