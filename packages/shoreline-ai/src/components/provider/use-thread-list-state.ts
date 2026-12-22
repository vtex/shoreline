import { useCallback, useEffect, useMemo, useReducer, useRef } from 'react'

import type { AIThreadData, AIThreadError } from '../../types/public'
import type {
  AIThreadAdapter,
  AIThreadListState,
  AIThreadPage,
} from '../../types/threads'
import { toAIThreadError } from '../../utils/to-ai-thread-error'

interface ListState {
  threads: AIThreadData[]
  isLoading: boolean
  isLoadingMore: boolean
  nextCursor: string | null
  error: AIThreadError | null
}

type ListAction =
  | { type: 'load_start' }
  | { type: 'load_done'; threads: AIThreadData[]; nextCursor: string | null }
  | { type: 'load_failed'; error: AIThreadError }
  | { type: 'more_start' }
  | { type: 'more_done'; threads: AIThreadData[]; nextCursor: string | null }
  | { type: 'more_failed'; error: AIThreadError }
  | { type: 'archive_start'; id: string }
  | {
      type: 'archive_failed'
      id: string
      archived?: boolean
      error: AIThreadError
    }

function setArchived(
  threads: AIThreadData[],
  id: string,
  archived: boolean | undefined
): AIThreadData[] {
  return threads.map((thread) =>
    thread.id === id ? { ...thread, archived } : thread
  )
}

function toPage(result: AIThreadData[] | AIThreadPage): {
  threads: AIThreadData[]
  nextCursor: string | null
} {
  if (Array.isArray(result)) return { threads: result, nextCursor: null }

  return { threads: result.threads, nextCursor: result.nextCursor ?? null }
}

function reducer(state: ListState, action: ListAction): ListState {
  switch (action.type) {
    case 'load_start':
      return { ...state, isLoading: true, isLoadingMore: false, error: null }
    case 'load_done':
      return {
        threads: action.threads,
        isLoading: false,
        isLoadingMore: false,
        nextCursor: action.nextCursor,
        error: null,
      }
    case 'load_failed':
      return { ...state, isLoading: false, error: action.error }
    case 'more_start':
      return { ...state, isLoadingMore: true, error: null }
    case 'more_done':
      return {
        ...state,
        threads: [...state.threads, ...action.threads],
        isLoadingMore: false,
        nextCursor: action.nextCursor,
      }
    case 'more_failed':
      return { ...state, isLoadingMore: false, error: action.error }
    case 'archive_start':
      return { ...state, threads: setArchived(state.threads, action.id, true) }
    case 'archive_failed':
      return {
        ...state,
        threads: setArchived(state.threads, action.id, action.archived),
        error: action.error,
      }
  }
}

const NO_ADAPTER_STATE: ListState = {
  threads: [],
  isLoading: false,
  isLoadingMore: false,
  nextCursor: null,
  error: null,
}

/**
 * @internal Keeps the thread list, loads it on mount and handles archive.
 */
export function useThreadListState(
  adapter?: AIThreadAdapter
): AIThreadListState {
  const [state, dispatch] = useReducer(
    reducer,
    adapter?.list ? { ...NO_ADAPTER_STATE, isLoading: true } : NO_ADAPTER_STATE
  )

  const adapterRef = useRef(adapter)
  adapterRef.current = adapter
  const threadsRef = useRef(state.threads)
  threadsRef.current = state.threads
  const listRequest = useRef<Promise<void> | null>(null)
  const moreRequest = useRef<Promise<void> | null>(null)
  const moreController = useRef<AbortController | null>(null)
  // Written where a page is dispatched, not during render: a `loadMore`
  // right after a `refresh` or a `loadMore` resolves, before React renders,
  // must read the new cursor.
  const nextCursorRef = useRef(state.nextCursor)
  const archiveRequests = useRef(new Map<string, Promise<void>>())
  // Aborts the `list` and `archive` calls in flight on unmount.
  const controllers = useRef(new Set<AbortController>())

  const refresh = useCallback((): Promise<void> => {
    const list = adapterRef.current?.list

    if (!list) return Promise.resolve()
    if (listRequest.current) return listRequest.current

    // A newer first page makes the page being loaded stale.
    moreController.current?.abort()
    moreController.current = null
    moreRequest.current = null

    dispatch({ type: 'load_start' })

    const controller = new AbortController()

    controllers.current.add(controller)

    const request = list
      .call(adapterRef.current, { signal: controller.signal })
      .then((result) => {
        if (controller.signal.aborted) return

        const page = toPage(result)

        nextCursorRef.current = page.nextCursor
        dispatch({ type: 'load_done', ...page })
      })
      .catch((cause) => {
        if (controller.signal.aborted) return
        dispatch({
          type: 'load_failed',
          error: toAIThreadError('thread_list', cause),
        })
      })
      .finally(() => {
        controllers.current.delete(controller)
        if (listRequest.current === request) listRequest.current = null
      })

    listRequest.current = request

    return request
  }, [])

  const loadMore = useCallback((): Promise<void> => {
    const list = adapterRef.current?.list
    const cursor = nextCursorRef.current

    if (!list || cursor === null) return Promise.resolve()
    if (listRequest.current || moreRequest.current) return Promise.resolve()

    dispatch({ type: 'more_start' })

    const controller = new AbortController()

    controllers.current.add(controller)
    moreController.current = controller

    const request = list
      .call(adapterRef.current, { cursor, signal: controller.signal })
      .then((result) => {
        if (controller.signal.aborted) return

        const page = toPage(result)

        nextCursorRef.current = page.nextCursor
        dispatch({ type: 'more_done', ...page })
      })
      .catch((cause) => {
        if (controller.signal.aborted) return
        dispatch({
          type: 'more_failed',
          error: toAIThreadError('thread_list', cause),
        })
      })
      .finally(() => {
        controllers.current.delete(controller)
        if (moreRequest.current === request) {
          moreRequest.current = null
          moreController.current = null
        }
      })

    moreRequest.current = request

    return request
  }, [])

  const archiveThread = useCallback((id: string): Promise<void> => {
    const pending = archiveRequests.current.get(id)

    if (pending) return pending

    const archive = adapterRef.current?.archive

    if (!archive) {
      return Promise.reject(
        new Error(
          'Cannot archive a thread: the threads adapter has no archive method.'
        )
      )
    }

    const thread = threadsRef.current.find((item) => item.id === id)

    if (!thread) {
      return Promise.reject(
        new Error(`Cannot archive thread "${id}": it is not in the list.`)
      )
    }

    const previous = thread.archived

    dispatch({ type: 'archive_start', id })

    const controller = new AbortController()

    controllers.current.add(controller)

    const request = archive
      .call(adapterRef.current, id, { signal: controller.signal })
      .catch((cause) => {
        if (controller.signal.aborted) return

        const error = toAIThreadError('thread_archive', cause)

        dispatch({ type: 'archive_failed', id, archived: previous, error })

        throw cause
      })
      .finally(() => {
        controllers.current.delete(controller)
        if (archiveRequests.current.get(id) === request) {
          archiveRequests.current.delete(id)
        }
      })

    archiveRequests.current.set(id, request)

    return request
  }, [])

  useEffect(() => {
    void refresh()
  }, [refresh])

  useEffect(() => {
    const active = controllers.current

    return () => {
      for (const controller of active) controller.abort()
      active.clear()
      // Under StrictMode the remount must start fresh calls, not reuse the
      // aborted ones.
      listRequest.current = null
      moreRequest.current = null
      moreController.current = null
      archiveRequests.current.clear()
    }
  }, [])

  return useMemo(
    () => ({
      threads: state.threads,
      isLoading: state.isLoading,
      error: state.error,
      hasMore: state.nextCursor !== null,
      isLoadingMore: state.isLoadingMore,
      loadMore,
      refresh,
      archiveThread,
    }),
    [state, refresh, loadMore, archiveThread]
  )
}
