import type { AIMessage, AIThreadData, AIThreadError } from './public'

/**
 * Options of a thread adapter call.
 *
 * @status experimental
 * @example
 * const load = (threadId: string, { signal }: AIThreadRequestOptions = {}) =>
 *   fetch(`/threads/${threadId}`, { signal })
 */
export interface AIThreadRequestOptions {
  /**
   * Aborted when the provider unmounts. For `load` it is also aborted when a
   * newer open supersedes the call and when the thread changes. Pass it to
   * `fetch` to cancel the request. The result or error of an aborted call is
   * ignored.
   */
  signal?: AbortSignal
}

/**
 * Thread operations backed by your server. Pass it to `AIProvider` as
 * `threads`. Keep the object stable between renders. Only `list` is required.
 *
 * @status experimental
 * @example
 * ```tsx
 * const threads = useMemo<AIThreadAdapter>(
 *   () => ({
 *     list: () => api.listThreads(),
 *     load: (threadId) => api.getMessages(threadId),
 *   }),
 *   []
 * )
 *
 * <AIProvider runtime={runtime} threads={threads}>
 *   <Thread />
 * </AIProvider>
 * ```
 */
export interface AIThreadAdapter {
  /** Lists the threads of the current user. */
  list(options?: AIThreadRequestOptions): Promise<AIThreadData[]>
  /** Returns the saved messages when a thread opens. */
  load?(
    threadId: string,
    options?: AIThreadRequestOptions
  ): Promise<AIMessage[]>
  /** Archives a thread. */
  archive?(threadId: string, options?: AIThreadRequestOptions): Promise<void>
}

/**
 * Value returned by `useAIThreadList`: the saved threads and the actions
 * to refresh or archive them.
 *
 * @status experimental
 * @example
 * const list: AIThreadListState = useAIThreadList()
 */
export interface AIThreadListState {
  threads: AIThreadData[]
  isLoading: boolean
  error: AIThreadError | null
  refresh: () => Promise<void>
  archiveThread: (threadId: string) => Promise<void>
}
