import {
  act,
  describe,
  expect,
  it,
  render,
  renderHook,
  waitFor,
} from '@vtex/shoreline-test-utils'
import { StrictMode } from 'react'
import type { ReactNode } from 'react'
import { vi } from 'vitest'

import { MockRuntimeProvider } from '../../test-utils'
import type { StreamTransport } from '../../runtime/types'
import type { AIThreadData } from '../../types/public'
import type { AIThreadAdapter } from '../../types/threads'
import { useAIStatus } from '../use-ai-status'
import { useAIThread } from '../use-ai-thread'
import { useAIThreadList } from '../use-ai-thread-list'

function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (reason: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })

  return { promise, resolve, reject }
}

const THREADS: AIThreadData[] = [
  { id: 'a', title: 'First', createdAt: '2026-01-01' },
  { id: 'b', title: 'Second', createdAt: '2026-01-02' },
]

function setup(adapter?: AIThreadAdapter) {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <MockRuntimeProvider threads={adapter}>{children}</MockRuntimeProvider>
  )

  return renderHook(
    () => ({ list: useAIThreadList(), thread: useAIThread() }),
    {
      wrapper,
    }
  )
}

describe('useAIThreadList', () => {
  it('loads the list once on mount', async () => {
    const list = vi.fn().mockResolvedValue(THREADS)
    const { result } = setup({ list })

    expect(result.current.list.isLoading).toBe(true)
    await waitFor(() => expect(result.current.list.threads).toEqual(THREADS))
    expect(result.current.list.isLoading).toBe(false)
    expect(list).toHaveBeenCalledTimes(1)
  })

  it('aborts the list and archive signals on unmount and ignores their rejection', async () => {
    const pending = deferred<AIThreadData[]>()
    const list = vi
      .fn()
      .mockResolvedValueOnce(THREADS)
      .mockReturnValueOnce(pending.promise)
    const archive = vi.fn(() => new Promise<void>(() => {}))
    const { result, unmount } = setup({ list, archive })

    await waitFor(() => expect(result.current.list.threads).toEqual(THREADS))

    await act(async () => {})
    void result.current.list.archiveThread('a')
    void result.current.list.refresh()

    const listSignal = (list.mock.calls[1] as unknown[])[0] as {
      signal: AbortSignal
    }
    const archiveSignal = (archive.mock.calls[0] as unknown[])[1] as {
      signal: AbortSignal
    }

    expect(listSignal.signal.aborted).toBe(false)
    unmount()
    expect(listSignal.signal.aborted).toBe(true)
    expect(archiveSignal.signal.aborted).toBe(true)
    pending.reject(new Error('aborted'))
  })

  it('loads the list under StrictMode when list honors the signal', async () => {
    const list = vi.fn(
      (options?: { signal?: AbortSignal }) =>
        new Promise<AIThreadData[]>((resolve, reject) => {
          options?.signal?.addEventListener('abort', () =>
            reject(new Error('aborted'))
          )
          setTimeout(() => resolve(THREADS), 0)
        })
    )
    const wrapper = ({ children }: { children: ReactNode }) => (
      <StrictMode>
        <MockRuntimeProvider threads={{ list }}>{children}</MockRuntimeProvider>
      </StrictMode>
    )
    const { result } = renderHook(() => useAIThreadList(), { wrapper })

    await waitFor(() => expect(result.current.threads).toEqual(THREADS))
    expect(list).toHaveBeenCalledTimes(2)
    expect(result.current.isLoading).toBe(false)
    expect(result.current.error).toBeNull()
  })

  it('returns an empty list with no error when there is no adapter', async () => {
    const { result } = setup()

    expect(result.current.list.threads).toEqual([])
    expect(result.current.list.isLoading).toBe(false)
    expect(result.current.list.error).toBeNull()
    await expect(result.current.list.refresh()).resolves.toBeUndefined()
  })

  it('refresh fetches again and shares one request while one is pending', async () => {
    const list = vi.fn().mockResolvedValue(THREADS)
    const { result } = setup({ list })

    await waitFor(() => expect(result.current.list.isLoading).toBe(false))

    const next = deferred<AIThreadData[]>()

    list.mockReturnValueOnce(next.promise)

    let first!: Promise<void>
    let second!: Promise<void>

    act(() => {
      first = result.current.list.refresh()
      second = result.current.list.refresh()
    })
    expect(list).toHaveBeenCalledTimes(2)

    await act(async () => {
      next.resolve([THREADS[0]])
      await Promise.all([first, second])
    })
    expect(result.current.list.threads).toEqual([THREADS[0]])
  })

  it('archiveThread marks the thread archived right away and keeps it after the server confirms', async () => {
    const pending = deferred<void>()
    const archive = vi.fn().mockReturnValue(pending.promise)
    const list = vi.fn().mockResolvedValue(THREADS)
    const { result } = setup({ list, archive })

    await waitFor(() => expect(result.current.list.threads).toHaveLength(2))

    let request!: Promise<void>

    act(() => {
      request = result.current.list.archiveThread('a')
    })
    expect(result.current.list.threads[0].archived).toBe(true)
    expect(result.current.list.threads[1].archived).toBeUndefined()

    await act(async () => {
      pending.resolve()
      await request
    })
    expect(archive).toHaveBeenCalledWith('a', {
      signal: expect.any(AbortSignal),
    })
    expect(result.current.list.threads[0].archived).toBe(true)
    expect(list).toHaveBeenCalledTimes(1)
  })

  it('archiveThread restores the thread and sets error thread_archive when archive rejects', async () => {
    const archive = vi.fn().mockRejectedValue(new Error('boom'))
    const { result } = setup({
      list: vi.fn().mockResolvedValue(THREADS),
      archive,
    })

    await waitFor(() => expect(result.current.list.threads).toHaveLength(2))

    await act(async () => {
      await expect(result.current.list.archiveThread('a')).rejects.toBeDefined()
    })
    expect(result.current.list.threads).toEqual(THREADS)
    expect(result.current.list.error).toEqual({
      type: 'thread_archive',
      message: 'boom',
    })
  })

  it('archiveThread rejects with a clear message when the adapter has no archive', async () => {
    const { result } = setup({ list: vi.fn().mockResolvedValue(THREADS) })

    await waitFor(() => expect(result.current.list.threads).toHaveLength(2))
    await expect(result.current.list.archiveThread('a')).rejects.toMatchObject({
      message: expect.stringMatching(/no archive method/),
    })
    expect(result.current.list.threads).toEqual(THREADS)
  })

  it('archiveThread called twice for the same id sends one request', async () => {
    const pending = deferred<void>()
    const archive = vi.fn().mockReturnValue(pending.promise)
    const { result } = setup({
      list: vi.fn().mockResolvedValue(THREADS),
      archive,
    })

    await waitFor(() => expect(result.current.list.threads).toHaveLength(2))

    let first!: Promise<void>
    let second!: Promise<void>

    act(() => {
      first = result.current.list.archiveThread('a')
      second = result.current.list.archiveThread('a')
    })
    expect(archive).toHaveBeenCalledTimes(1)

    await act(async () => {
      pending.resolve()
      await Promise.all([first, second])
    })
  })

  it('archiveThread for an unknown id rejects and leaves the list unchanged', async () => {
    const archive = vi.fn().mockResolvedValue(undefined)
    const { result } = setup({
      list: vi.fn().mockResolvedValue(THREADS),
      archive,
    })

    await waitFor(() => expect(result.current.list.threads).toHaveLength(2))
    await expect(
      result.current.list.archiveThread('zzz')
    ).rejects.toMatchObject({
      message: expect.stringMatching(/not in the list/),
    })
    expect(archive).not.toHaveBeenCalled()
    expect(result.current.list.threads).toEqual(THREADS)
  })

  it('sets error thread_list when list rejects', async () => {
    const { result } = setup({
      list: vi.fn().mockRejectedValue(new Error('down')),
    })

    await waitFor(() =>
      expect(result.current.list.error).toEqual({
        type: 'thread_list',
        message: 'down',
      })
    )
    expect(result.current.list.isLoading).toBe(false)
    expect(result.current.list.threads).toEqual([])
  })

  it('does not archive the active thread automatically switching away', async () => {
    const ACTIVE = 'storybook-conversation'
    const threads: AIThreadData[] = [
      { id: ACTIVE, title: 'Active', createdAt: '2026-01-03' },
      ...THREADS,
    ]
    const archive = vi.fn().mockResolvedValue(undefined)
    const { result } = setup({
      list: vi.fn().mockResolvedValue(threads),
      archive,
    })

    await waitFor(() => expect(result.current.list.threads).toHaveLength(3))
    act(() => result.current.thread.switchThread(ACTIVE))
    expect(result.current.thread.threadId).toBe(ACTIVE)

    await act(async () => {
      await result.current.list.archiveThread(ACTIVE)
    })
    expect(archive).toHaveBeenCalledWith(ACTIVE, {
      signal: expect.any(AbortSignal),
    })
    expect(result.current.list.threads[0].archived).toBe(true)
    expect(result.current.thread.threadId).toBe(ACTIVE)
  })

  it('does not re-render thread and status consumers when the list changes', async () => {
    const renders = { thread: 0, status: 0 }
    let api!: ReturnType<typeof useAIThreadList>

    function ThreadProbe() {
      useAIThread()
      renders.thread += 1

      return null
    }

    function StatusProbe() {
      useAIStatus()
      renders.status += 1

      return null
    }

    function ListConsumer() {
      api = useAIThreadList()

      return null
    }

    const adapter: AIThreadAdapter = {
      list: vi.fn().mockResolvedValue(THREADS),
      archive: vi.fn().mockResolvedValue(undefined),
    }

    render(
      <MockRuntimeProvider threads={adapter}>
        <ThreadProbe />
        <StatusProbe />
        <ListConsumer />
      </MockRuntimeProvider>
    )
    await waitFor(() => expect(api.threads).toHaveLength(2))

    const before = { ...renders }

    await act(async () => {
      await api.refresh()
    })
    await act(async () => {
      await api.archiveThread('a')
    })
    expect(api.threads[0].archived).toBe(true)
    expect(renders).toEqual(before)
  })
  it('does not re-render list consumers on debug snapshots', async () => {
    let listRenders = 0
    let thread!: ReturnType<typeof useAIThread>
    let status!: ReturnType<typeof useAIStatus>
    const toFinish = deferred<void>()
    const transport: StreamTransport = {
      async *run() {
        yield { parts: [{ type: 'text', text: 'a' }], status: 'streaming' }
        yield { parts: [{ type: 'text', text: 'ab' }], status: 'streaming' }
        yield { parts: [{ type: 'text', text: 'abc' }], status: 'streaming' }
        await toFinish.promise

        return { parts: [{ type: 'text', text: 'abc' }], status: 'ready' }
      },
    }

    function ListProbe() {
      useAIThreadList()
      listRenders += 1

      return null
    }

    function Sender() {
      thread = useAIThread()

      return null
    }

    function StatusReader() {
      status = useAIStatus()

      return null
    }

    render(
      <MockRuntimeProvider
        transport={transport}
        threads={{ list: vi.fn().mockResolvedValue(THREADS) }}
        debugStream
      >
        <ListProbe />
        <Sender />
        <StatusReader />
      </MockRuntimeProvider>
    )
    await waitFor(() => expect(listRenders).toBeGreaterThan(1))
    await act(async () => {})

    const before = listRenders

    act(() => thread.sendMessage({ text: 'hello' }))
    await waitFor(() => expect(status.status).toBe('streaming'))
    await act(async () => {
      toFinish.resolve()
    })
    await waitFor(() => expect(status.status).toBe('ready'))
    expect(listRenders).toBe(before)
  })

  describe('paging', () => {
    const P1: AIThreadData[] = [THREADS[0]]
    const P2: AIThreadData[] = [THREADS[1]]

    it('an array result is one page', async () => {
      const { result } = setup({ list: vi.fn().mockResolvedValue(THREADS) })

      await waitFor(() => expect(result.current.list.threads).toEqual(THREADS))
      expect(result.current.list.hasMore).toBe(false)
      expect(result.current.list.isLoadingMore).toBe(false)
    })

    it('a page with nextCursor sets hasMore and loadMore appends the next page', async () => {
      const list = vi
        .fn()
        .mockResolvedValueOnce({ threads: P1, nextCursor: 'c1' })
        .mockResolvedValueOnce({ threads: P2, nextCursor: null })
      const { result } = setup({ list })

      await waitFor(() => expect(result.current.list.hasMore).toBe(true))
      await act(async () => {
        await result.current.list.loadMore()
      })
      expect(list).toHaveBeenCalledTimes(2)
      expect(list.mock.calls[1][0]).toMatchObject({ cursor: 'c1' })
      expect(result.current.list.threads).toEqual([...P1, ...P2])
      expect(result.current.list.hasMore).toBe(false)
      expect(result.current.list.isLoadingMore).toBe(false)
    })

    it('loadMore is a no-op while a load, a loadMore or a refresh is in flight', async () => {
      const first = deferred<unknown>()
      const more = deferred<unknown>()
      const list = vi
        .fn()
        .mockReturnValueOnce(first.promise)
        .mockReturnValueOnce(more.promise)
        .mockReturnValueOnce(new Promise(() => {}))
      const { result } = setup({ list })

      // load in flight
      await act(async () => {
        await result.current.list.loadMore()
      })
      expect(list).toHaveBeenCalledTimes(1)

      await act(async () => {
        first.resolve({ threads: P1, nextCursor: 'c1' })
      })
      await waitFor(() => expect(result.current.list.hasMore).toBe(true))

      // loadMore in flight
      act(() => {
        void result.current.list.loadMore()
      })
      expect(list).toHaveBeenCalledTimes(2)
      expect(result.current.list.isLoadingMore).toBe(true)
      await act(async () => {
        await result.current.list.loadMore()
      })
      expect(list).toHaveBeenCalledTimes(2)
      await act(async () => {
        more.resolve({ threads: P2, nextCursor: 'c2' })
      })
      await waitFor(() => expect(result.current.list.isLoadingMore).toBe(false))

      // refresh in flight
      act(() => {
        void result.current.list.refresh()
      })
      expect(list).toHaveBeenCalledTimes(3)
      await act(async () => {
        await result.current.list.loadMore()
      })
      expect(list).toHaveBeenCalledTimes(3)
    })

    it('a failed loadMore sets the thread_list error and keeps the loaded threads', async () => {
      const list = vi
        .fn()
        .mockResolvedValueOnce({ threads: P1, nextCursor: 'c1' })
        .mockRejectedValueOnce(new Error('boom'))
      const { result } = setup({ list })

      await waitFor(() => expect(result.current.list.hasMore).toBe(true))
      await act(async () => {
        await result.current.list.loadMore()
      })
      expect(result.current.list.error).toMatchObject({
        type: 'thread_list',
        message: 'boom',
      })
      expect(result.current.list.threads).toEqual(P1)
      expect(result.current.list.hasMore).toBe(true)
      expect(result.current.list.isLoadingMore).toBe(false)
    })

    it('refresh aborts an in-flight loadMore and a stale page never appends', async () => {
      const more = deferred<unknown>()
      const list = vi
        .fn()
        .mockResolvedValueOnce({ threads: P1, nextCursor: 'c1' })
        .mockReturnValueOnce(more.promise)
        .mockResolvedValueOnce({ threads: [THREADS[0]], nextCursor: null })
      const { result } = setup({ list })

      await waitFor(() => expect(result.current.list.hasMore).toBe(true))
      act(() => {
        void result.current.list.loadMore()
      })

      const signal = (list.mock.calls[1][0] as { signal: AbortSignal }).signal

      await act(async () => {
        await result.current.list.refresh()
      })
      expect(signal.aborted).toBe(true)
      await act(async () => {
        more.resolve({ threads: P2, nextCursor: 'c9' })
      })
      expect(result.current.list.threads).toEqual([THREADS[0]])
      expect(result.current.list.hasMore).toBe(false)
      expect(result.current.list.isLoadingMore).toBe(false)
    })

    it('two loadMore calls back to back request the next cursor each time', async () => {
      const P3: AIThreadData[] = [
        { id: 'c', title: 'Third', createdAt: '2026-01-03' },
      ]
      const list = vi
        .fn()
        .mockResolvedValueOnce({ threads: P1, nextCursor: 'c1' })
        .mockResolvedValueOnce({ threads: P2, nextCursor: 'c2' })
        .mockResolvedValueOnce({ threads: P3, nextCursor: null })
      const { result } = setup({ list })

      await waitFor(() => expect(result.current.list.hasMore).toBe(true))

      const { loadMore } = result.current.list

      await act(async () => {
        await loadMore()
        await loadMore()
      })

      expect(list).toHaveBeenCalledTimes(3)
      expect(list.mock.calls[1][0]).toMatchObject({ cursor: 'c1' })
      expect(list.mock.calls[2][0]).toMatchObject({ cursor: 'c2' })
      expect(result.current.list.threads).toEqual([...P1, ...P2, ...P3])
      expect(result.current.list.hasMore).toBe(false)
    })

    it('refresh then loadMore requests the cursor of the refreshed list', async () => {
      const list = vi
        .fn()
        .mockResolvedValueOnce({ threads: P1, nextCursor: 'old' })
        .mockResolvedValueOnce({ threads: P1, nextCursor: 'new' })
        .mockResolvedValueOnce({ threads: P2, nextCursor: null })
      const { result } = setup({ list })

      await waitFor(() => expect(result.current.list.hasMore).toBe(true))

      const { refresh, loadMore } = result.current.list

      await act(async () => {
        await refresh().then(loadMore)
      })

      expect(list).toHaveBeenCalledTimes(3)
      expect(list.mock.calls[2][0]).toMatchObject({ cursor: 'new' })
      expect(result.current.list.threads).toEqual([...P1, ...P2])
    })

    it('thread metadata is kept', async () => {
      const withMeta = [
        { ...THREADS[0], metadata: { owner: 'ana', tags: ['x'] } },
      ]
      const { result } = setup({ list: vi.fn().mockResolvedValue(withMeta) })

      await waitFor(() =>
        expect(result.current.list.threads[0]?.metadata).toEqual({
          owner: 'ana',
          tags: ['x'],
        })
      )
    })
  })
})
