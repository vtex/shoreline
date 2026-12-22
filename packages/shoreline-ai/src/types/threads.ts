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
 * Options of `threads.list`.
 *
 * @status experimental
 * @example
 * const list = ({ cursor, signal }: AIThreadListOptions = {}) =>
 *   fetch(`/threads?cursor=${cursor ?? ''}`, { signal })
 */
export interface AIThreadListOptions extends AIThreadRequestOptions {
  /**
   * The `nextCursor` of the previous page. Absent for the first page.
   * @default undefined
   */
  cursor?: string
}

/**
 * One page of threads returned by `threads.list`.
 *
 * @status experimental
 * @example
 * const page: AIThreadPage = { threads: [], nextCursor: 'c1' }
 */
export interface AIThreadPage {
  /** The threads of this page, in the order the list shows them. */
  threads: AIThreadData[]
  /**
   * Cursor of the next page. Leave it out or pass `null` on the last page.
   * @default undefined
   */
  nextCursor?: string | null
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
  /**
   * Lists the threads of the current user. Return an array for one page with
   * no more, or `{ threads, nextCursor }` to let the list load more pages.
   */
  list(options?: AIThreadListOptions): Promise<AIThreadData[] | AIThreadPage>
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
  /** True when the adapter returned a `nextCursor`. */
  hasMore: boolean
  /** True while `loadMore` runs. */
  isLoadingMore: boolean
  /** Loads the next page and appends it. Does nothing while a load is running. */
  loadMore: () => Promise<void>
  refresh: () => Promise<void>
  archiveThread: (threadId: string) => Promise<void>
}
