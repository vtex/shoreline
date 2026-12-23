/**
 * <AIProvider> — root provider for @vtex/shoreline-ai.
 */

import {
  type ComponentPropsWithoutRef,
  type ReactNode,
  forwardRef,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'

import { AssistantRuntimeProvider } from '@assistant-ui/react'

import type { RunObserver } from '../../runtime/run-observer'
import { getRuntimeCore } from '../../runtime/runtime-core'
import { loadThreadMessages } from '../../runtime/load-thread-messages'
import { resumeThreadRun } from '../../runtime/resume-run'
import type {
  AICanvasTarget,
  AIToolErrorHandler,
  AIRunEnd,
  AIThreadError,
} from '../../types/public'
import type { AIRuntime } from '../../types/runtime'
import type { AIThreadAdapter } from '../../types/threads'
import { generateThreadId } from '../../utils/generate-id'
import { toAIThreadError } from '../../utils/to-ai-thread-error'
import {
  AIStreamDebugScope,
  DEFAULT_DEBUG_MAX_RUNS,
  DEFAULT_DEBUG_MAX_STEPS,
  useStreamDebugObserver,
} from '../debug/stream-debug-context'
import {
  AIContext,
  AIThreadListContext,
  DEFAULT_CANVAS,
  type CanvasState,
} from './ai-context'
import type { AIToolkit } from '../tool-ui/toolkit'
import { AIToolsContext } from '../tool-ui/tools-context'
import { useThreadListState } from './use-thread-list-state'

/**
 * @status experimental
 * @example
 * ```tsx
 * const built = useMemo(() => createRuntimeBuilder().transport(transport).build(), [transport])
 * const runtime = useRuntime(built)
 *
 * <AIProvider runtime={runtime}>
 *   <Thread />
 * </AIProvider>
 * ```
 */
export interface AIProviderOptions {
  /** Runtime from `useRuntime(built)`. */
  runtime: AIRuntime
  /**
   * Active thread id. Pass it to control the thread yourself and update it in
   * `onThreadChange`. Omit it and the provider keeps the id.
   * @default undefined
   */
  threadId?: string | null
  /**
   * Called when the active thread id changes.
   * @default undefined
   */
  onThreadChange?: (id: string | null) => void
  /**
   * Thread operations backed by your server: `list`, `load` and `archive`.
   * `load` returns the saved messages when a thread opens. Keep the object
   * stable between renders (for example with `useMemo`).
   * @default undefined
   */
  threads?: AIThreadAdapter
  /**
   * Called once when a run fails. Use it for side effects such as a toast or
   * a log. Runs that the user cancels do not call it.
   * @default undefined
   */
  onRunError?: (error: AIThreadError) => void
  /**
   * Called once when a run ends: completed, failed or cancelled. When the
   * transport implements `cancelRun`, a run the user stops ends when the
   * backend confirms the cancel or when a thread switch ends the wait. The
   * provider does not refresh the thread list by itself, so call `refresh`
   * here if you want it. If your callback throws, the error is ignored.
   * @default undefined
   */
  onRunEnd?: (end: AIRunEnd) => void
  /**
   * Tool UIs by tool name. Each provider has its own toolkit. Keep it stable
   * between renders (for example with `defineAIToolkit` at module level).
   * @default undefined
   */
  tools?: AIToolkit
  /**
   * Called when a tool UI throws while it renders. A new callback does not
   * render the tool UIs again.
   * @default undefined
   */
  onToolError?: AIToolErrorHandler
  /**
   * Records every run so `useAIStreamDebug` and `AIStreamDebugPanel` can show
   * it. Turn it on only while debugging: when it is off nothing is recorded.
   * You can turn it on or off at any time: the thread is kept, and turning it
   * off drops the recorded runs. The recorded snapshots are stored as they
   * arrive, so the transport must not change a snapshot after it yields it.
   * @default false
   */
  debugStream?: boolean
  /**
   * Number of runs kept when `debugStream` is on. The oldest runs are
   * dropped first.
   * @default 20
   */
  debugMaxRuns?: number
  /**
   * Number of steps kept per run when `debugStream` is on. The oldest steps
   * are dropped first.
   * @default 1000
   */
  debugMaxSteps?: number
  /**
   * Your chat UI.
   * @default undefined
   */
  children?: ReactNode
}

/**
 * Props of `AIProvider`: `AIProviderOptions` plus the standard `div` props,
 * which go to the wrapping `div`. The ref goes to the same `div`.
 *
 * @status experimental
 * @example
 * const props: AIProviderProps = { runtime, children: null }
 */
export type AIProviderProps = AIProviderOptions &
  Omit<ComponentPropsWithoutRef<'div'>, keyof AIProviderOptions>

const EMPTY_TOOLKIT: AIToolkit = {}

/**
 * The resume of a run in a thread that just opened:
 * - `probing`: waiting for `resumeRun` of the transport.
 * - `running`: the resumed run is attached to the thread.
 * - `reloading`: the resumed run ended by itself and `threads.load` runs
 *   again to replace the messages.
 */
interface ResumeProbe {
  threadId: string
  controller: AbortController
  phase: 'probing' | 'running' | 'reloading'
  /** Id of the resumed run: the first run that starts after it attaches. */
  runId?: string
  /** True when another run started while the resumed run was running. */
  stale: boolean
}

/**
 * A stopped run whose cancel waits for `cancelRun` of the transport. The
 * object is the identity of the wait: a result that comes after the wait
 * was replaced or dropped is ignored.
 */
interface CancelWait {
  runId: string
  threadId: string
  /** Aborts when the thread changes or the provider unmounts. */
  controller: AbortController
  /** The end of the run, held until the cancel is confirmed or dropped. */
  heldEnd: AIRunEnd | null
}

const AIProviderInner = forwardRef<HTMLDivElement, AIProviderProps>(
  function AIProviderInner(props, ref) {
    const {
      runtime,
      children,
      threadId: threadIdProp,
      onThreadChange,
      threads,
      onRunError,
      onRunEnd,
      tools,
      onToolError,
      ...divProps
    } = props

    const debugObserver = useStreamDebugObserver()
    const threadList = useThreadListState(threads)
    const threadsRef = useRef(threads)
    threadsRef.current = threads

    const isControlled = threadIdProp !== undefined
    const [uncontrolledThreadId, setUncontrolledThreadId] = useState<
      string | null
    >(null)
    const threadId = isControlled
      ? (threadIdProp ?? null)
      : uncontrolledThreadId

    const [canvas, setCanvas] = useState<CanvasState>(DEFAULT_CANVAS)
    // Tool call ids that `claimAutoOpen` has handed out for this thread.
    const autoOpened = useRef<Set<string>>(new Set())
    const [isOpeningThread, setIsOpeningThread] = useState(false)
    const [error, setError] = useState<AIThreadError | null>(null)
    const [runError, setRunError] = useState<AIThreadError | null>(null)
    const onRunErrorRef = useRef(onRunError)
    onRunErrorRef.current = onRunError
    const onRunEndRef = useRef(onRunEnd)
    onRunEndRef.current = onRunEnd
    const onToolErrorRef = useRef(onToolError)
    onToolErrorRef.current = onToolError
    const hasOnToolError = onToolError !== undefined
    const onThreadChangeRef = useRef(onThreadChange)
    onThreadChangeRef.current = onThreadChange

    // The id of the active thread, also when the parent has not passed back
    // an id the provider sent it yet. A run reads it before the next render.
    const activeThreadId = useRef<string | null>(threadIdProp ?? null)

    // Ids sent with `onThreadChange` that the parent has not passed back as
    // `threadId` yet, oldest first. Used only when the id is controlled.
    const sentThreadIds = useRef<string[]>([])

    // The last `threadId` prop the controlled effect handled.
    const handledThreadIdProp = useRef<string | null | undefined>(undefined)

    // The open request that is still current. A result of an older one is
    // ignored.
    const openRequest = useRef<object | null>(null)

    // Aborts the `threads.load` call of the current open request.
    const openController = useRef<AbortController | null>(null)

    // The resume of the thread that opened last. Its controller aborts the
    // probe, the resumed run and the reload after it.
    const resumeProbe = useRef<ResumeProbe | null>(null)

    // The cancel that waits for the backend, if any.
    const cancelWait = useRef<CancelWait | null>(null)

    // The run this provider saw start and not end yet, as its observers
    // report it. A stop asks the backend to cancel only this run.
    const activeRun = useRef<{ runId: string; threadId: string } | null>(null)

    // The one place a run end is reported to the app.
    const reportRunEnd = useCallback((end: AIRunEnd) => {
      try {
        onRunEndRef.current?.(end)
      } catch {
        // A failing user callback must not break the run.
      }
    }, [])

    // Ends the wait for a cancel without a confirmation, when the thread
    // changes: its `cancelRun` is aborted, the run counts as cancelled and
    // its end is reported now.
    const dropCancelWait = useCallback(() => {
      const wait = cancelWait.current

      // The phase is shared by the providers of the runtime: only the one
      // that waits resets it.
      if (!wait) return

      cancelWait.current = null
      getRuntimeCore(runtime).cancel.setPhase('idle')
      wait.controller.abort()
      if (wait.heldEnd) reportRunEnd(wait.heldEnd)
    }, [runtime, reportRunEnd])

    // False after unmount, so a late `threads.load` result cannot write into
    // a runtime that outlives the provider. It is a flag and not a reset of
    // `openRequest`: under StrictMode the effects run twice and the controlled
    // effect below does not request the thread again.
    const isMounted = useRef(false)

    useEffect(() => {
      isMounted.current = true

      return () => {
        isMounted.current = false
      }
    }, [])

    // On unmount the wait for a cancel ends: its `cancelRun` is aborted and
    // the runtime, which can outlive the provider, is no longer busy.
    useEffect(
      () => () => {
        const wait = cancelWait.current

        if (!wait) return

        cancelWait.current = null
        wait.controller.abort()
        getRuntimeCore(runtime).cancel.setPhase('idle')
      },
      [runtime]
    )

    // Attaches the thread `id` to a run still going on in the backend, if
    // the transport has one. When the resumed run ends by itself, the
    // messages are replaced with a fresh `threads.load`. An abort (a stop, a
    // thread switch, another run, an unmount) does not reload.
    const resumeOpenThread = useCallback(
      (id: string) => {
        resumeProbe.current?.controller.abort()

        const controller = new AbortController()
        const probe: ResumeProbe = {
          threadId: id,
          controller,
          phase: 'probing',
          stale: false,
        }

        resumeProbe.current = probe

        const isCurrent = () =>
          resumeProbe.current === probe &&
          isMounted.current &&
          !controller.signal.aborted &&
          activeThreadId.current === id

        // The resumed run is over (and its reload, if any): its signal aborts
        // so a transport tied to it closes its connection. Idempotent.
        const settle = () => {
          if (resumeProbe.current === probe) resumeProbe.current = null
          controller.abort()
        }

        const run = async () => {
          let outcome: Awaited<ReturnType<typeof resumeThreadRun>>

          try {
            outcome = await resumeThreadRun(
              runtime,
              { threadId: id, abortSignal: controller.signal },
              {
                onAttach: () => {
                  probe.phase = 'running'
                },
              }
            )
          } catch (cause) {
            // The probe failed: reported as a failed run, the history stays.
            if (!isCurrent()) return

            settle()

            const failure = toAIThreadError('run', cause)

            setRunError(failure)

            try {
              onRunErrorRef.current?.(failure)
            } catch {
              // A failing user callback must not break the thread.
            }

            return
          }

          const load = threadsRef.current?.load

          // Only a run that ended by itself reloads. A failed run keeps its
          // parts on screen, and a run that started meanwhile owns them.
          if (outcome !== 'ended' || !load || probe.stale || !isCurrent()) {
            settle()
            return
          }

          probe.phase = 'reloading'

          let messages: Awaited<ReturnType<typeof load>>

          try {
            messages = await load(id, { signal: controller.signal })
          } catch (cause) {
            // An abort (a thread switch, a send) is not an error.
            if (!isCurrent()) return

            // The resumed message stays as it is.
            settle()
            setError(toAIThreadError('thread_open', cause))
            return
          }

          if (!isCurrent()) return

          settle()

          const { thread } = getRuntimeCore(runtime).engine

          if (thread.getState().isRunning) return

          thread.reset([])
          if (messages.length > 0) loadThreadMessages(runtime, messages)
        }

        void run()
      },
      [runtime]
    )

    // Clears the open state and, when `id` is set and there is a
    // `threads.load`, loads the messages of that thread. Then it resumes a
    // run in progress in that thread.
    const openThreadMessages = useCallback(
      (id: string | null) => {
        const load = threadsRef.current?.load

        setError(null)
        openController.current?.abort()
        openController.current = null
        resumeProbe.current?.controller.abort()
        resumeProbe.current = null

        if (!id || !load) {
          openRequest.current = null
          setIsOpeningThread(false)
          if (id) resumeOpenThread(id)
          return
        }

        const request = {}
        const controller = new AbortController()

        openRequest.current = request
        openController.current = controller
        setIsOpeningThread(true)

        load(id, { signal: controller.signal })
          .then((messages) => {
            if (openRequest.current !== request || !isMounted.current) return
            if (messages.length > 0) loadThreadMessages(runtime, messages)
            resumeOpenThread(id)
          })
          .catch((cause) => {
            if (openRequest.current !== request || !isMounted.current) return
            setError(toAIThreadError('thread_open', cause))
          })
          .finally(() => {
            if (openRequest.current !== request || !isMounted.current) return
            openRequest.current = null
            setIsOpeningThread(false)
          })
      },
      [runtime, resumeOpenThread]
    )

    // Aborts the pending `load` and the resume on unmount. Under StrictMode
    // the effects run twice: the remount opens the thread again, or probes
    // again, as its call was aborted.
    useEffect(() => {
      const probe = resumeProbe.current

      if (openRequest.current && openController.current?.signal.aborted) {
        openThreadMessages(activeThreadId.current)
      } else if (
        probe?.phase === 'probing' &&
        probe.controller.signal.aborted &&
        probe.threadId === activeThreadId.current
      ) {
        resumeOpenThread(probe.threadId)
      }

      return () => {
        openController.current?.abort()
        resumeProbe.current?.controller.abort()
      }
    }, [openThreadMessages, resumeOpenThread])

    // The one way the thread changes: it clears the run error and the
    // messages, then loads the new thread when `load` is set.
    const transition = useCallback(
      (next: string | null, options: { load: boolean }) => {
        activeThreadId.current = next
        // The wait for a cancel of the old thread ends; the new thread
        // starts with its own status.
        dropCancelWait()
        setRunError(null)
        setCanvas(DEFAULT_CANVAS)
        autoOpened.current.clear()
        getRuntimeCore(runtime).engine.thread.reset([])
        openThreadMessages(options.load ? next : null)
      },
      [runtime, openThreadMessages, dropCancelWait]
    )

    // Makes `id` the thread id of the provider and tells the parent. A
    // controlled parent passes it back as `threadId`, and the controlled
    // effect then knows the change is already done.
    const sendThreadId = useCallback(
      (id: string) => {
        activeThreadId.current = id

        if (isControlled) {
          sentThreadIds.current.push(id)
        } else {
          setUncontrolledThreadId(id)
        }

        onThreadChangeRef.current?.(id)
      },
      [isControlled]
    )

    const openThread = useCallback(
      (id: string) => {
        getRuntimeCore(runtime).engine.thread.cancelRun()

        if (id === activeThreadId.current) return

        transition(id, { load: true })
        sendThreadId(id)
      },
      [runtime, transition, sendThreadId]
    )

    // Asks the backend to cancel the run of `wait`. A result for a wait that
    // is no longer current is ignored.
    const requestCancel = useCallback(
      (wait: CancelWait) => {
        const { transport, cancel } = getRuntimeCore(runtime)

        if (!transport.cancelRun) return

        cancel.setPhase('canceling')

        let pending: Promise<void>

        try {
          pending = Promise.resolve(
            transport.cancelRun({
              threadId: wait.threadId,
              runResponseId: wait.runId,
              abortSignal: wait.controller.signal,
            })
          )
        } catch (cause) {
          pending = Promise.reject(cause)
        }

        const isCurrent = () => cancelWait.current === wait

        pending.then(
          () => {
            if (!isCurrent()) return

            cancelWait.current = null
            cancel.setPhase('idle')
            if (wait.heldEnd) reportRunEnd(wait.heldEnd)
          },
          () => {
            if (!isCurrent()) return

            cancel.setPhase('cancel_failed')
          }
        )
      },
      [runtime, reportRunEnd]
    )

    const retryCancel = useCallback(() => {
      const wait = cancelWait.current
      const { cancel } = getRuntimeCore(runtime)

      if (!wait || cancel.getPhase() !== 'cancel_failed') return

      requestCancel(wait)
    }, [runtime, requestCancel])

    // Without `cancelRun` on the transport, a stop ends the run at once.
    // With it, the run is stopped and the provider waits for the backend,
    // but only for a run of the open thread that the observers saw start.
    // A stop before that (the run is not read yet) or after it ended is a
    // plain local stop: it never cancels an older run in the backend.
    const stopRun = useCallback(() => {
      const { engine, transport, cancel } = getRuntimeCore(runtime)
      const phase = cancel.getPhase()

      if (phase === 'canceling') return

      if (phase === 'cancel_failed') {
        retryCancel()
        return
      }

      const run = activeRun.current

      if (
        !transport.cancelRun ||
        !run ||
        run.threadId !== activeThreadId.current
      ) {
        engine.thread.cancelRun()
        return
      }

      const wait: CancelWait = {
        runId: run.runId,
        threadId: run.threadId,
        controller: new AbortController(),
        heldEnd: null,
      }

      cancelWait.current = wait
      // `canceling` before the abort, so the end of the run is held.
      cancel.setPhase('canceling')
      engine.thread.cancelRun()
      requestCancel(wait)
    }, [runtime, retryCancel, requestCancel])

    const startThread = useCallback(() => {
      const id = generateThreadId()

      getRuntimeCore(runtime).engine.thread.cancelRun()
      transition(id, { load: false })
      sendThreadId(id)

      return id
    }, [runtime, transition, sendThreadId])

    // A run that starts with no thread open names the current thread: the
    // messages, the run and its error stay.
    useEffect(() => {
      const { threadIdResolver } = getRuntimeCore(runtime)
      const resolve = () => {
        if (activeThreadId.current) return activeThreadId.current

        const id = generateThreadId()

        sendThreadId(id)

        return id
      }

      threadIdResolver.current = resolve

      return () => {
        if (threadIdResolver.current === resolve) {
          threadIdResolver.current = null
        }
      }
    }, [runtime, sendThreadId])

    useEffect(() => {
      if (!isControlled) return

      const next = threadIdProp ?? null
      const previous = handledThreadIdProp.current

      if (previous === next) return

      handledThreadIdProp.current = next

      const sent = next === null ? -1 : sentThreadIds.current.indexOf(next)

      if (sent !== -1) {
        sentThreadIds.current.splice(0, sent + 1)
        return
      }

      // The first id opens the thread of a fresh provider: there is nothing
      // to clear yet.
      if (previous === undefined) {
        activeThreadId.current = next
        openThreadMessages(next)
        return
      }

      transition(next, { load: true })
    }, [isControlled, threadIdProp, openThreadMessages, transition])

    useEffect(() => {
      const { observers } = getRuntimeCore(runtime)
      const runThreads = new Map<string, string>()
      const observer: RunObserver = {
        onRunStart: (run) => {
          // Another run (a send, an edit, a reload) takes the thread: the
          // pending probe or reload of a resume is dropped. The resumed run
          // itself is the first run that starts in the `running` phase; a
          // run that starts beside it is left to the engine but stops the
          // reload after the resumed run.
          const probe = resumeProbe.current

          if (probe && probe.phase !== 'running') {
            probe.controller.abort()
            resumeProbe.current = null
          } else if (probe) {
            if (probe.runId === undefined) probe.runId = run.runId
            else if (probe.runId !== run.runId) probe.stale = true
          }

          runThreads.set(run.runId, run.threadId)
          activeRun.current = { runId: run.runId, threadId: run.threadId }
          setRunError(null)
          debugObserver?.onRunStart(run)
        },
        onSnapshot: (runId, snapshot) => {
          debugObserver?.onSnapshot(runId, snapshot)
        },
        onRunEnd: (runId, end) => {
          debugObserver?.onRunEnd(runId, end)

          const failure: AIThreadError | undefined =
            end.status === 'error' && !end.cancelled
              ? {
                  type: 'run',
                  message: end.error ?? 'The run failed.',
                  ...(end.errorCode !== undefined && { code: end.errorCode }),
                }
              : undefined

          if (failure) {
            setRunError(failure)

            try {
              onRunErrorRef.current?.(failure)
            } catch {
              // A failing user callback must not break the run.
            }
          }

          const threadId = runThreads.get(runId)

          runThreads.delete(runId)
          if (activeRun.current?.runId === runId) activeRun.current = null

          const runEnd: AIRunEnd = {
            threadId: threadId ?? activeThreadId.current ?? '',
            status: end.status === 'error' ? 'error' : 'ready',
            cancelled: end.cancelled,
            ...(failure && { error: failure }),
          }
          const wait = cancelWait.current

          // A run whose cancel waits for the backend ends when the cancel is
          // confirmed or the wait is dropped, not now.
          if (end.cancelled && wait?.runId === runId) {
            wait.heldEnd = runEnd
            return
          }

          reportRunEnd(runEnd)
        },
      }

      observers.add(observer)

      return () => {
        observers.delete(observer)
      }
    }, [runtime, debugObserver, reportRunEnd])

    const toolkit = tools ?? EMPTY_TOOLKIT
    const stableOnToolError = useCallback<AIToolErrorHandler>(
      (toolError, info) => onToolErrorRef.current?.(toolError, info),
      []
    )
    const toolsValue = useMemo(
      () => ({
        tools: toolkit,
        onToolError: hasOnToolError ? stableOnToolError : undefined,
      }),
      [toolkit, hasOnToolError, stableOnToolError]
    )

    const handleOpenCanvas = useCallback((target: AICanvasTarget) => {
      setCanvas({
        open: true,
        toolName: target.toolName,
        toolCallId: target.toolCallId ?? null,
        args: target.args,
        result: target.result,
        status: target.status,
      })
    }, [])

    const claimAutoOpen = useCallback((toolCallId: string) => {
      if (autoOpened.current.has(toolCallId)) return false

      autoOpened.current.add(toolCallId)

      return true
    }, [])

    const handleCloseCanvas = useCallback(() => {
      setCanvas(DEFAULT_CANVAS)
    }, [])

    const contextValue = useMemo(
      () => ({
        runtime,
        threadId,
        openThread,
        startThread,
        stopRun,
        retryCancel,
        isOpeningThread,
        error,
        runError,
        canvas,
        openCanvas: handleOpenCanvas,
        closeCanvas: handleCloseCanvas,
        claimAutoOpen,
      }),
      [
        runtime,
        threadId,
        openThread,
        startThread,
        stopRun,
        retryCancel,
        isOpeningThread,
        error,
        runError,
        canvas,
        handleOpenCanvas,
        handleCloseCanvas,
        claimAutoOpen,
      ]
    )

    return (
      <AIContext.Provider value={contextValue}>
        <AIThreadListContext.Provider value={threadList}>
          <AssistantRuntimeProvider runtime={getRuntimeCore(runtime).engine}>
            <AIToolsContext.Provider value={toolsValue}>
              <div {...divProps} ref={ref} data-sl-ai-provider="">
                {children}
              </div>
            </AIToolsContext.Provider>
          </AssistantRuntimeProvider>
        </AIThreadListContext.Provider>
      </AIContext.Provider>
    )
  }
)

/**
 * Wraps your chat UI. It connects the runtime to the hooks and the components,
 * and keeps the thread id, the canvas and the run error. Providers do not share
 * state, and a hook reads the nearest provider above it.
 *
 * @status experimental
 * @example
 * <AIProvider runtime={runtime} threads={threads}>
 *   <AIThread />
 * </AIProvider>
 */
export const AIProvider = forwardRef<HTMLDivElement, AIProviderProps>(
  function AIProvider(props, ref) {
    const {
      debugStream = false,
      debugMaxRuns = DEFAULT_DEBUG_MAX_RUNS,
      debugMaxSteps = DEFAULT_DEBUG_MAX_STEPS,
      children,
      ...rest
    } = props

    return (
      <AIStreamDebugScope
        enabled={debugStream}
        maxRuns={debugMaxRuns}
        maxSteps={debugMaxSteps}
      >
        <AIProviderInner ref={ref} {...rest}>
          {children}
        </AIProviderInner>
      </AIStreamDebugScope>
    )
  }
)
