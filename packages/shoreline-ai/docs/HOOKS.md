# Hooks guide

> **Status:** experimental

Use inside `<AIProvider>`. Runtime setup: [RUNTIME.md](./RUNTIME.md). Provider props: [PROVIDER.md](./PROVIDER.md).

## `useAIThread()`

```ts
const {
  messages,
  threadId,
  isEmpty,
  isOpeningThread,
  error,
  sendMessage,
  stopGeneration,
  retryCancel,
  switchThread,
  createThread,
  loadMessages,
} = useAIThread()
```

| Member | Description |
|--------|-------------|
| `messages` | Current thread as `AIMessage[]` |
| `threadId` | Active persistence id |
| `isEmpty` | `true` when the active thread has no messages |
| `isOpeningThread` | `true` while `threads.load` of [`<AIProvider>`](./PROVIDER.md#threads-adapter) is loading the thread |
| `error` | `AIThreadError \| null`. `{ type: 'thread_open', message }` when `threads.load` rejects. It does not report run errors: use [`useAIStatus`](#useaistatus) |
| `sendMessage` | Append user message and start a run. Does nothing while a cancel waits for the backend (`canceling` or `cancel_failed`) |
| `stopGeneration` | Cancel active run (`abortSignal`). When the transport implements `cancelRun`, it also asks the backend to cancel and waits for the answer, see [Confirmed cancel](#confirmed-cancel) |
| `retryCancel` | Asks the backend to cancel again after a failed cancel (`cancel_failed`). Does nothing in any other status |
| `switchThread` | Cancels the active run, clears the thread, updates the thread id and loads it with `threads.load` |
| `createThread` | Cancels the active run, clears the thread, sets a new id and returns it |
| `loadMessages` | Replace thread content from `AIMessage[]` |

Thread layout (`AIThread*`, empty slot, footer): [THREAD.md](./THREAD.md).

### `sendMessage`

Text shorthand:

```ts
sendMessage({ text: 'Hello' })
```

Parts (text, file, image):

```ts
sendMessage({
  parts: [
    { type: 'text', text: 'Analyze this' },
    { type: 'file', uri: 'https://…', name: 'doc.pdf', mimeType: 'application/pdf' },
    { type: 'image', uri: 'data:image/png;base64,…', name: 'scan.png' },
  ],
})
```

With metadata for this message only. It is merged with the metadata of [`useAIMessageMetadata`](#useaimessagemetadata) and wins on a shared key:

```ts
sendMessage({ text: 'Show more', metadata: { source: 'suggestion' } })
```

### Multi-thread flow

With a `threads.load` method, switching is one call: the provider loads the history when you call `switchThread`, controlled or not:

```tsx
// <AIProvider threads={threads}>, with or without threadId
const { switchThread, isOpeningThread, error } = useAIThread()

switchThread(newId)
```

Without `threads.load`, load the history yourself:

```ts
switchThread(newId)
// fetch AIMessage[] for newId from your API
loadMessages(history)
```

`switchThread` cancels the active run (runs do not continue in the background), clears the thread and updates `threadId`. When the provider has a `threads.load`, it fetches the thread and fills it for you, so you do not call `loadMessages`. If you switch again before the load ends, the late result is ignored. `createThread` never calls `threads.load`, and neither does the id the provider creates when the first message is sent with no thread open. Without `threads.load`, fetch the history yourself and call `loadMessages`.

## `useAIMessageMetadata()`

Adds metadata to every message sent while the calling component is mounted, from the composer or from `sendMessage`. Use it for the context of a screen, such as the page a content editor is on:

```tsx
function ContentThread({ store, branch, page, locale }: ContentContext) {
  useAIMessageMetadata({ cms: { store, branch, page, locale } })

  return <AIThread>{/* … */}</AIThread>
}
```

- The value is read when a message is sent, so passing a new object on each render is fine.
- Unmounting the component stops it from applying.
- Merge rule: `{ ...first, …, ...last, ...sendMetadata }`, on top-level keys only. When several components call it, a later one wins on a shared key. The `metadata` of `sendMessage` wins over all of them, and a send that passes `cms` replaces the whole `cms` object.
- The transport receives the merged value as `input.metadata` (see [RUNTIME.md](./RUNTIME.md#streamtransport)), and the user message shows it as `metadata` in `useAIThread().messages`.
- Reloading an answer keeps the `metadata` of the `sendMessage` that asked it and reads the screen value again, so a reload after the screen changed sends the new context. Editing a message sends a new message, which carries only the screen value.

## `useAIComposer()`

```ts
const { text, disabled, attachments, setText, send, reset } = useAIComposer()
```

| Member | Description |
|--------|-------------|
| `text` | Current draft in the composer |
| `disabled` | `true` when send is not allowed (`!canSend`) |
| `attachments` | The files in the composer, as `readonly AIAttachment[]` |
| `setText` | Updates draft text |
| `send` | Sends the draft, same as the send button |
| `reset` | Clears draft text and attachments |

Use inside `<AIProvider>` with a mounted `AIComposer` tree.

Each attachment is an `AIAttachment`:

```ts
interface AIAttachment {
  id: string
  name: string
  type: 'image' | 'document' | 'file'
  contentType?: string
  status: 'uploading' | 'ready' | 'error'
  progress?: number // 0 to 1, set while uploading
  error?: string // set when status is 'error'
  file?: File // can be missing, check it before you use it
}
```

```tsx
const { attachments } = useAIComposer()
const hasError = attachments.some((item) => item.status === 'error')
```

A file in the `error` state does not block sending: the message goes out without it, see [COMPOSER.md](./COMPOSER.md#attachments).

## `useAIAttachment()`

```ts
const { attachment, remove, retry } = useAIAttachment()
```

| Member | Description |
|--------|-------------|
| `attachment` | The attachment of the chip, as an `AIAttachment` |
| `remove` | Takes the attachment out of the composer, same as the remove button of the default chip |
| `retry` | Adds the same file again. It is `undefined` unless the upload failed (`status: 'error'` and the file is still available) |

Use it inside the `children` render prop of `AIComposerAttachments`, in any component that the render prop renders. Outside an attachment it throws `useAIAttachment must be used inside AIComposerAttachments`.

`retry` removes the failed attachment and adds the same `File` again, so the limit set by `maxCount` is not exceeded. The new attachment has a new `id`. A file rejected for its size or because the composer is full has no `retry`: it would fail again. See [COMPOSER.md](./COMPOSER.md#errors) for a full example.

## `useAIStatus()`

```ts
const { status, isLoading, isStreaming, error } = useAIStatus()
```

`status` is one of:

| Status | When |
|---|---|
| `idle` | No messages and no run |
| `submitted` | A run is active and the assistant has sent no content yet |
| `streaming` | A run is active and the assistant has sent content |
| `error` | The last run failed and nothing is running |
| `canceling` | The user stopped the run and the backend has not confirmed the cancel yet. Only when the transport implements `cancelRun` |
| `cancel_failed` | The backend could not confirm the cancel. Only when the transport implements `cancelRun` |
| `ready` | Otherwise |

| Field | Value |
|---|---|
| `isLoading` | `true` for `submitted`, `streaming`, `canceling` and `cancel_failed` |
| `isStreaming` | `true` for `streaming` |
| `error` | `{ type: 'run', message }` after a failed run, `null` otherwise |

`error` is cleared when the next message is sent (a new run starts) or the thread changes. A run that the user cancels is not an error. `status` becomes `'error'` only from a run that failed in this session: messages loaded from history are treated as complete. A run fails when the transport throws or returns a final snapshot with `status: 'error'`, see [RUNTIME.md](./RUNTIME.md#failure).

```tsx
function RunStatus() {
  const { status, isLoading, error } = useAIStatus()

  if (error) return <p role="alert">{error.message}</p>

  return <span>{isLoading ? 'Working...' : status}</span>
}
```

### Confirmed cancel

When the transport implements `cancelRun` (see [RUNTIME.md](./RUNTIME.md#cancel)), `stopGeneration` stops the run at once and asks the backend to cancel it:

- `status` is `'canceling'` while the backend has not answered. When it confirms, the run ends as cancelled and `status` is `'ready'`.
- When the backend cannot confirm, `status` is `'cancel_failed'`. Call `retryCancel` (or `stopGeneration` again) to ask once more.
- In both states the thread stays busy: `isLoading` is `true`, `isStreaming` is `false`, and a new message cannot be sent. The partial assistant message stays as the last snapshot left it.
- `stopGeneration` while `'canceling'` does nothing.
- Switching or creating a thread ends the wait: the new thread starts with its own status and a late answer of the backend is ignored.
- `onRunEnd` of `AIProvider` is called once with `cancelled: true`: when the cancel is confirmed, or when a thread switch ends the wait. It is not called while `'cancel_failed'` waits for a retry.

No component draws a notice for `'cancel_failed'`: read the status and render your own.

```tsx
function CancelNotice() {
  const { status } = useAIStatus()
  const { retryCancel } = useAIThread()

  if (status !== 'cancel_failed') return null

  return (
    <p role="alert">
      The answer could not be stopped.{' '}
      <button type="button" onClick={retryCancel}>
        Try again
      </button>
    </p>
  )
}
```

> **Migration note.** `StreamStatus` has two new members, `'canceling'` and `'cancel_failed'`. They appear only when the transport implements `cancelRun`, so a transport without it sees the same values as before. An exhaustive `switch` on `StreamStatus` needs the two new cases to compile.

## `useAIThreadList()`

```ts
const {
  threads,
  isLoading,
  error,
  hasMore,
  isLoadingMore,
  loadMore,
  refresh,
  archiveThread,
} = useAIThreadList()
```

Reads the thread list of the nearest [`<AIProvider>`](./PROVIDER.md) from its `threads` adapter. Without an adapter or without `threads.list`, `threads` is `[]`, `isLoading` is `false`, `error` is `null` and `refresh` does nothing.

| Member | Description |
|--------|-------------|
| `threads` | `AIThreadData[]`. Archived threads stay in the list with `archived: true`: filter them if you want to hide them |
| `isLoading` | `true` while the list loads |
| `error` | `AIThreadError \| null`. `{ type: 'thread_list', message }` when `list` rejects. `{ type: 'thread_archive', message }` when an archive fails |
| `hasMore` | `true` when the last page came with a `nextCursor` |
| `isLoadingMore` | `true` while `loadMore` runs |
| `loadMore` | Loads the next page and appends it. Does nothing while a load, a `loadMore` or a `refresh` is running, or when `hasMore` is `false` |
| `refresh` | Loads the first page again and resets the cursor. Calls made while a load is running share the same request. It cancels a `loadMore` in flight and drops its page |
| `archiveThread` | Archives a thread by id |

- The list loads once when the provider mounts. Call `refresh` to load it again, for example after you create a thread.
- `threads.list` may return an array (one page, nothing more) or `{ threads, nextCursor }`. `loadMore` calls `list({ cursor: nextCursor })` and appends the page. The last page has no `nextCursor` (or `null`).
- If `loadMore` rejects, `error` is `{ type: 'thread_list', message }` and the threads already loaded stay. `hasMore` stays `true`, so you can try again.
- `AIThreadData.metadata` is data of your own: the package keeps it and never reads it.
- `archiveThread(id)` is optimistic: the thread shows `archived: true` at once. If `archive` rejects, the thread goes back to its previous state, `error` is set and the promise rejects with the original error.
- If the adapter has no `archive` method, `archiveThread` rejects with a clear message and the list does not change. It also rejects for an id that is not in the list.
- Calling `archiveThread` again for the same id while it runs shares the same request.
- `refresh` clears a previous archive error (and any list error) when it starts.
- The list is not loaded again after an archive. Call `refresh` if you want the server state.
- Archiving the active thread does not switch the thread. Call `switchThread` or `createThread` yourself if you want to.

```tsx
function History() {
  const { threads, isLoading, error, archiveThread } = useAIThreadList()
  const { switchThread } = useAIThread()

  if (isLoading) return <p>Loading...</p>

  return (
    <>
      {error ? <p role="alert">{error.message}</p> : null}
      <ul>
        {threads
          .filter((thread) => !thread.archived)
          .map((thread) => (
            <li key={thread.id}>
              <button type="button" onClick={() => switchThread(thread.id)}>
                {thread.title ?? thread.id}
              </button>
              <button
                type="button"
                onClick={() => archiveThread(thread.id).catch(() => {})}
              >
                Archive
              </button>
            </li>
          ))}
      </ul>
    </>
  )
}
```

The type of the returned value is exported as `AIThreadListState`.

## Message hooks

Message rendering and part overrides: [MESSAGES.md](./MESSAGES.md).

```ts
useAIMessageParts(messageId?: string)
useAIReasonings(messageId?: string)
useAITools(messageId?: string)
useAIResources(messageId?: string)
```

Omit `messageId` inside an `AIMessage*` component tree; pass `messageId` to read a specific message from elsewhere in the app.

| Hook | Returns | Scope |
|------|---------|-------|
| `useAIMessageParts` | `AIMessagePart[]` | All parts, normalized — **preferred** |
| `useAIReasonings` | `AIReasoningPart[]` | Reasoning parts only |
| `useAITools` | `AIToolPart[]` | Tool parts only |
| `useAIResources` | `AIResourcePart[]` | Resource parts only: files the user attached and resources your transport yields |

`useAIResources` returns the `resource` parts of the message, in message order. This includes the files the user attached to a user message (images too, with an `image/*` MIME type), which `useAIMessageParts` does not return, so filtering that hook is not the same thing.

### The current message

```ts
useAIMessage(): {
  id: string
  role: 'user' | 'assistant'
  status: 'running' | 'complete' | 'incomplete'
  createdAt?: string
}
```

Use it inside `AIMessageUser` or `AIMessageAssistant` (it throws elsewhere). `status` is `incomplete` when the message is not finished and not streaming: the run was cancelled or failed, or the message is waiting for a tool result; `createdAt` is an ISO string. Each field is read on its own, so streamed tokens do not re-render the caller. Key per-message app state by `id`, for example the votes of the thumbs in the actions bar ([MESSAGES.md](./MESSAGES.md#actions-bar)).

### Inside a custom part renderer

When overriding parts via `AIMessageParts` function children, prefer the second argument over hooks:

```ts
type AIMessagePartMeta = {
  index: number
  isStreaming: boolean
  placement: 'cot' | 'message'
  toolRegistration: AIToolDefinition | null
}
```

| Field | Description |
|-------|-------------|
| `index` | 0-based part position in the message |
| `isStreaming` | `true` while the part is actively updating |
| `placement` | `'cot'` inside the reasoning panel; `'message'` at message level |
| `toolRegistration` | The `AIToolDefinition` from the provider toolkit; `null` for a tool that is not in it |

```tsx
<AIMessageParts>
  {(part, meta) => {
    if (part.type === 'text' && meta.placement === 'message') {
      return <MyText text={part.text} streaming={meta.isStreaming} />
    }
    return null
  }}
</AIMessageParts>
```

Returning `null` falls through to the built-in renderer. See hybrid overrides in [MESSAGES.md](./MESSAGES.md#hybrid-override-hitl-or-single-tool).

### Reading a message by id

```tsx
function ToolSummary({ messageId }: { messageId: string }) {
  const tools = useAITools(messageId)
  return <span>{tools.length} tool calls</span>
}
```

### List the resources of a message

```tsx
function MessageAttachments({ messageId }: { messageId: string }) {
  const resources = useAIResources(messageId)

  return (
    <ul>
      {resources.map((r) => (
        <li key={r.uri}>{r.name}</li>
      ))}
    </ul>
  )
}
```
