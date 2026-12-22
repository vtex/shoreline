# Provider guide

> **Status:** experimental

`<AIProvider>` wraps your chat UI. It connects the runtime to the hooks and the components, and keeps the thread id, the open canvas and the run error. Create the runtime first, see [RUNTIME.md](./RUNTIME.md).

## `<AIProvider>`

```tsx
<AIProvider
  runtime={runtime}
  threadId={activeThreadId}
  onThreadChange={setActiveThreadId}
  threads={threads}
  onRunError={(error) => toast(error.message)}
  onRunEnd={() => refreshRef.current?.()}
  tools={tools}
  onToolError={(error, info) => log(info.toolName, error)}
>
  {children}
</AIProvider>
```

| Prop | Default | Purpose |
|------|---------|---------|
| `runtime` | required | From `useRuntime(built)` |
| `threadId` | `undefined` | Active thread id. Pass it to control the thread yourself |
| `onThreadChange` | `undefined` | Called when the active thread id changes |
| `threads` | `undefined` | Thread operations backed by your server, see [`threads`](#threads-adapter) |
| `onRunError` | `undefined` | Called once when a run fails, see [`onRunError`](#onrunerror) |
| `onRunEnd` | `undefined` | Called once when a run ends, see [`onRunEnd`](#onrunend) |
| `tools` | `undefined` | Tool UIs by tool name, from `defineAIToolkit`. Keep it stable, see [TOOL-UI.md](./TOOL-UI.md) |
| `onToolError` | `undefined` | Called with `(error, { toolName, toolCallId })` when a tool UI throws while it renders |
| `debugStream` | `false` | Records every run for the [debug panel](./DEBUG.md) |
| `debugMaxRuns` | `20` | Runs kept when `debugStream` is on |
| `debugMaxSteps` | `1000` | Steps kept per run when `debugStream` is on |

The provider also accepts the standard `div` props (`className`, `style`, `data-*`, `aria-*`) and a `ref`. They go to its wrapping `div`. That `div` has `display: contents`, so it does not take part in layout: its children lay out as if it was not there. Give a `className` or `style` that sets `display` only if you want the wrapper to be a box.

### Upgrade notes

- The wrapping `div` (`[data-sl-ai-provider]`) is `display: contents` now. Styles that sized it, and code that measured it through its `ref`, no longer work: the element has no box. To get the old behavior back, give it a `display`, for example `style={{ display: 'block' }}` or a `className` that sets one.
- `AIComposerCancel`, and Escape in `AIComposerInput`, go through `stopGeneration` now, so with `cancelRun` on the transport they wait for the backend to confirm the cancel (see [COMPOSER.md](./COMPOSER.md#send-and-stop)).
- The composer and `sendMessage` refuse to send while a cancel is not confirmed (`'canceling'` or `'cancel_failed'`).
- `StreamStatus` has two more values, `'canceling'` and `'cancel_failed'`: see [RUNTIME.md](./RUNTIME.md#cancel).

## `threads` adapter

Pass an `AIThreadAdapter` to connect the provider to your server:

```ts
interface AIThreadRequestOptions {
  signal?: AbortSignal
}

interface AIThreadListOptions extends AIThreadRequestOptions {
  cursor?: string
}

interface AIThreadPage {
  threads: AIThreadData[]
  nextCursor?: string | null
}

interface AIThreadAdapter {
  list(options?: AIThreadListOptions): Promise<AIThreadData[] | AIThreadPage>
  load?(threadId: string, options?: AIThreadRequestOptions): Promise<AIMessage[]>
  archive?(threadId: string, options?: AIThreadRequestOptions): Promise<void>
}
```

| Method | Used for |
|--------|----------|
| `list` | Required. The threads shown by [`useAIThreadList`](./HOOKS.md#useaithreadlist). Return an array for a single page, or `{ threads, nextCursor }` to page: `loadMore` calls it again with `{ cursor }` |
| `load` | Optional. Returns the saved messages when a thread opens |
| `archive` | Optional. Used by `archiveThread` of `useAIThreadList` |

```tsx
const threads = useMemo<AIThreadAdapter>(
  () => ({
    list: () => api.listThreads(),
    load: (threadId) => api.getMessages(threadId),
    archive: (threadId) => api.archiveThread(threadId),
  }),
  []
)

<AIProvider runtime={runtime} threadId={threadId} onThreadChange={setThreadId} threads={threads}>
  {children}
</AIProvider>
```

Rules:

- **Keep the adapter stable between renders** (for example with `useMemo` or a module constant). Create it once per provider.
- Provide only the methods your backend supports. When `archive` is missing, `archiveThread` rejects with a clear error. When `load` is missing, a thread opens empty.
- The provider calls `load` when you call `switchThread`, and when a controlled `threadId` prop changes to an id the provider did not send (see [Controlled and uncontrolled](#controlled-and-uncontrolled-thread-id)). The messages it returns replace the thread. While it runs, `useAIThread().isOpeningThread` is `true`. If it rejects, `useAIThread().error` is `{ type: 'thread_open', message }`. When you switch again before it resolves, the late result is ignored.
- Every method gets an optional `{ signal }`. The provider aborts the `load` signal when you switch to another thread and on unmount, and the `list` and `archive` signals on unmount. Pass it to `fetch` to cancel the request. A late result of an aborted call is ignored, and its rejection does not set an error. An `archiveThread` whose call is aborted by the unmount resolves, without an error.
- `list` loads once when the provider mounts, and again when you call `refresh` from `useAIThreadList`. An adapter that appears after the provider mounted is not loaded by itself: call `refresh`.

### Resuming a run when a thread opens

When the transport has `resumeRun`, the provider asks it for a run still going on in the backend each time a thread opens by id: after `load` resolves, or right after the thread opens when there is no `load`. It does not ask for a new empty thread. While it asks, the thread is not busy, and a send, a thread switch or an unmount drops the answer. A run it gets streams into the thread as a live run. When that run ends by itself, the provider calls `load` once more and replaces the messages with the saved history (if that call rejects, the resumed message stays and `useAIThread().error` is `{ type: 'thread_open', message }`); when the user stops it or switches thread, the partial message stays. A `resumeRun` that rejects is reported as a failed run (`onRunError`, `useAIStatus().error`) and the history stays. See [Resume a run](./RUNTIME.md#resume-a-run).

## `onRunError`

`onRunError(error)` is called once when a run fails, with `{ type: 'run', message }`. Use it for side effects such as a toast or a log. It is not called when the user cancels. If your callback throws, the error is ignored and the run is not affected. To show the error in the UI, read `useAIStatus().error` instead, see [HOOKS.md](./HOOKS.md#useaistatus).

## `onRunEnd`

`onRunEnd(end)` is called once when a run ends, for every outcome: completed, failed or cancelled. `end` is `{ threadId, status, cancelled, error? }`. `status` is `'error'` when the run failed and `'ready'` otherwise, also for a cancelled run. `cancelled` is true when the user or a thread switch stopped the run. `error` is the same `{ type: 'run', message, code? }` that `onRunError` gets, and is set only for a failed run that was not cancelled. `threadId` is the thread the run started on. When the transport implements `cancelRun`, a run the user stops ends when the backend confirms the cancel, or when a thread switch ends the wait; it is not reported while the cancel waits for a retry (see [RUNTIME.md](./RUNTIME.md#cancel)). It is called after `onRunError`. If your callback throws, the error is ignored and the run is not affected.

The provider does not refresh the thread list by itself. A run can create or reorder a thread on your server, so refresh it when you need to. `refresh` comes from `useAIThreadList`, which only works inside the provider, so bridge it to the component that renders the provider with a ref:

```tsx
function RefreshBridge(props: { refreshRef: { current?: () => Promise<void> } }) {
  const { refresh } = useAIThreadList()

  props.refreshRef.current = refresh

  return null
}

function Chat() {
  const refreshRef = useRef<(() => Promise<void>) | undefined>(undefined)

  return (
    <AIProvider
      runtime={runtime}
      threads={threads}
      onRunEnd={() => {
        refreshRef.current?.()
      }}
    >
      <RefreshBridge refreshRef={refreshRef} />
      {children}
    </AIProvider>
  )
}
```

## Controlled and uncontrolled thread id

The provider owns the thread id and creates new ids in the browser. Every thread change goes through the provider, in both modes:

| Change | Clears the messages and the run error | Calls `threads.load` | Calls `onThreadChange` |
|--------|------|------|------|
| `switchThread(id)` to another thread | Yes | Yes, once | Yes |
| `switchThread(id)` to the active thread | No (only stops the run) | No | No |
| `createThread()` | Yes | No: the server does not know the new id yet | Yes |
| First message with no thread open | No: the message and its run stay | No | Yes, before the run reaches the transport |
| Controlled only: the parent sets `threadId` to an id the provider did not send | Yes | Yes | No |

`switchThread(id)` to the thread that is already open stops the run in the browser only: it does not call `cancelRun` and does not call `resumeRun` again.

- **Controlled:** pass `threadId` and update it in `onThreadChange`. When you pass back the id the provider sent, nothing else happens: the change is already done. Any other new value of the prop opens that thread, also from `null` to a first id. The id passed on mount is loaded without clearing anything.
- **Uncontrolled:** omit `threadId`. The provider keeps the id and still calls `onThreadChange`.

When the first message is sent with no thread open, from `sendMessage` or from the composer, the provider creates the id, calls `onThreadChange(id)` and passes the id to the transport as `RuntimeRunInput.threadId`. So the transport always gets the real id. Without `threads.load`, fetch the messages yourself and call `loadMessages`, see [HOOKS.md](./HOOKS.md#multi-thread-flow).

## `useAIContext()`

```ts
const { runtime, threadId, canvas, openCanvas, closeCanvas } = useAIContext()
```

| Field | Purpose |
|-------|---------|
| `runtime` | The `AIRuntime` you passed. Opaque, do not call methods on it |
| `threadId` | Active thread id |
| `canvas` | Active canvas tool state |
| `openCanvas` / `closeCanvas` | Open the canvas with a target `{ toolName, toolCallId?, args?, result?, status? }`, or close it. Tool UIs get the same through `actions` |

The transport reads the thread id from `RuntimeRunInput.threadId`, see [RUNTIME.md](./RUNTIME.md#streamtransport). To change the thread, use [`useAIThread().switchThread`](./HOOKS.md#useaithread) and do not keep the id anywhere else.

## Nested and sibling providers

Each `<AIProvider>` is an independent instance. You can place two side by side or one inside the other.

```tsx
<AIProvider runtime={runtimeA}>
  <Chat />
</AIProvider>

<AIProvider runtime={runtimeB}>
  <Chat />
</AIProvider>
```

- A hook or a component reads the **nearest** provider above it. There is no inheritance: an inner provider cannot read the outer one.
- The thread id, the messages, the canvas, the run error, the thread list and the debug records are all per provider. A run in one provider does not change the status of another.
- Each provider needs its own runtime from its own `useRuntime` call. Do not share one runtime between two providers. If two providers share one anyway, a stop from the provider whose active thread is not the thread of the run is a plain local stop: it does not call `cancelRun`.
- **Shadowing pitfall:** inside an inner provider, `useAIThread`, `useAIStatus`, `useAIStreamDebug` and the rest always talk to the inner provider. Code that should talk to the outer one must be rendered outside the inner provider. This includes `debugStream`: the inner provider does not show the runs of the outer one, even when the outer one has it on.
- One provider has one active thread. It does not run several threads at once.

## Canvas

Place `<AICanvas />` in your layout for canvas-mode tools. The canvas follows the tool call by id, and switching or starting a thread closes it. See [TOOL-UI.md](./TOOL-UI.md#canvas-rules).
