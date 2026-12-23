# Runtime guide

> **Status:** experimental

Write a **`StreamTransport`** for your backend. It is where your UI protocol is implemented: the most complex piece, written once. Then join it with **`createRuntimeBuilder`**, create the runtime with **`useRuntime`** and wrap your app in [**`<AIProvider>`**](./PROVIDER.md).

## How the pieces connect

```mermaid
flowchart LR
  transport["StreamTransport (required)"] --> builder["createRuntimeBuilder()"]
  handler["AttachmentHandler (optional)"] --> builder
  builder --> useRuntime["useRuntime(built)"]
  useRuntime --> provider["AIProvider runtime={runtime}"]
  threads["threads adapter (optional)"] --> provider
  provider --> ui["Hooks and components"]
```

## Concepts

| Concept | Role |
|---------|------|
| `AIMessage` / `AIMessagePart` | The message model: text, reasoning, tool and resource parts |
| `StreamTransport` | Your backend. It yields snapshots of the assistant message |
| `AttachmentHandler` | Optional. Uploads the files the user adds in the composer |
| `createRuntimeBuilder` | Joins the transport and the optional attachment handler |
| `useRuntime` | Creates the runtime to pass to `<AIProvider>` |
| `AIRuntime` | What `useRuntime` returns. Opaque: you only pass it to `<AIProvider>` |

## Quick start

```tsx
import { useMemo } from 'react'
import {
  AIProvider,
  createRuntimeBuilder,
  useRuntime,
  type StreamTransport,
} from '@vtex/shoreline-ai'

const echoTransport: StreamTransport = {
  async *run({ trigger }) {
    const text = trigger.message.parts.find((part) => part.type === 'text')
    const userText = text?.type === 'text' ? text.text : ''

    yield {
      parts: [{ type: 'text', text: `Echo: ${userText}` }],
      status: 'streaming',
    }

    return {
      parts: [{ type: 'text', text: `Echo: ${userText}` }],
      status: 'ready',
    }
  },
}

function ChatRoot({ children }: { children: React.ReactNode }) {
  const built = useMemo(
    () => createRuntimeBuilder().transport(echoTransport).build(),
    []
  )
  const runtime = useRuntime(built)

  return <AIProvider runtime={runtime}>{children}</AIProvider>
}
```

## A realistic transport

A real backend streams its answer in small events. This transport calls an endpoint, reads server-sent events and turns them into snapshots. The event names (`reasoning-delta`, `text-delta`, `error`, `done`) belong to this example: use the ones your backend sends.

What to notice:

- `abortSignal` goes to `fetch`, so a cancel stops the request.
- Every snapshot holds **all** parts so far, rebuilt from the text received until now, with the reasoning first.
- A failed request throws. An error event ends the run with `status: 'error'` and an `errorMessage`. Both reach `useAIStatus().error` and `onRunError`.
- `debug: event` puts the raw event in the [debug panel](./DEBUG.md).
- `threadId` tells the backend which conversation the run belongs to.
- `metadata` holds what the screen and the send added to the message; send it with the question when your backend needs it.

```ts
import type { AIMessagePart, StreamTransport } from '@vtex/shoreline-ai'

type ServerEvent =
  | { type: 'reasoning-delta'; text: string }
  | { type: 'text-delta'; text: string }
  | { type: 'error'; message: string }
  | { type: 'done' }

/** Reads `data: {json}` events from a server-sent events body. */
async function* readEvents(
  body: ReadableStream<Uint8Array>
): AsyncGenerator<ServerEvent> {
  const reader = body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''

  while (true) {
    const { done, value } = await reader.read()

    if (done) break

    buffer += decoder.decode(value, { stream: true })

    const chunks = buffer.split('\n\n')

    buffer = chunks.pop() ?? ''

    for (const chunk of chunks) {
      const line = chunk.split('\n').find((l) => l.startsWith('data: '))

      if (line) yield JSON.parse(line.slice('data: '.length)) as ServerEvent
    }
  }
}

export function createSseTransport(url: string): StreamTransport {
  return {
    async *run({ trigger, threadId, abortSignal }) {
      const first = trigger.message.parts.find((p) => p.type === 'text')
      const question = first?.type === 'text' ? first.text : ''

      const response = await fetch(url, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ threadId, question }),
        signal: abortSignal,
      })

      if (!response.ok || !response.body) {
        throw new Error(`The request failed with status ${response.status}`)
      }

      let reasoning = ''
      let text = ''

      // Every snapshot holds all the parts so far, in the order they started.
      const toParts = (ended: boolean): AIMessagePart[] => {
        const parts: AIMessagePart[] = []

        if (reasoning) {
          // Reasoning is done as soon as the answer starts.
          const done = ended || text !== ''

          parts.push({
            type: 'reasoning',
            text: reasoning,
            status: done ? 'complete' : 'streaming',
          })
        }

        if (text) parts.push({ type: 'text', text })

        return parts
      }

      for await (const event of readEvents(response.body)) {
        if (event.type === 'error') {
          return {
            parts: toParts(true),
            status: 'error',
            errorMessage: event.message,
          }
        }

        if (event.type === 'done') break

        if (event.type === 'reasoning-delta') reasoning += event.text
        else text += event.text

        // `debug` is the raw event: it shows up in the debug panel.
        yield { parts: toParts(false), status: 'streaming', debug: event }
      }

      return { parts: toParts(true), status: 'ready' }
    },
  }
}
```

Use it like any other transport:

```tsx
const built = useMemo(
  () => createRuntimeBuilder().transport(createSseTransport('/api/chat')).build(),
  []
)
```

## `createRuntimeBuilder()`

```ts
const built = createRuntimeBuilder()
  .transport(myStreamTransport)
  .attachments(myAttachmentHandler) // optional
  .build()
```

| Method | Purpose |
|--------|---------|
| `.transport(transport)` | Sets your backend. Required: `.build()` throws without it |
| `.attachments(handler)` | Turns on file uploads in the composer. See [`AttachmentHandler`](#attachmenthandler) |
| `.build()` | Returns the value to pass to `useRuntime` |

Keep `built` stable between renders (for example with `useMemo`), so the runtime is not created again on every render.

## `StreamTransport`

```ts
interface StreamTransport {
  run(input: RuntimeRunInput): AsyncGenerator<RuntimeSnapshot, RuntimeSnapshot>
  // Optional, see "Resume and cancel a run in the backend"
  resumeRun?(
    input: RuntimeResumeInput
  ): Promise<AsyncGenerator<RuntimeSnapshot, RuntimeSnapshot> | null>
  cancelRun?(input: RuntimeCancelInput): Promise<void>
}

interface RuntimeRunTrigger {
  type: 'message'
  message: AIMessage // the user message that started the run
}

interface RuntimeRunInput {
  messages: AIMessage[] // the whole thread, including the user message
  trigger: RuntimeRunTrigger
  abortSignal: AbortSignal
  runResponseId: string // id of the assistant message this run creates
  threadId: string // id of the thread, from AIProvider
  metadata: Record<string, unknown> // metadata of this run, {} when none
}

interface RuntimeSnapshot {
  parts: AIMessagePart[] // all parts of the assistant message so far
  status?: Exclude<StreamStatus, 'canceling' | 'cancel_failed'>
  errorMessage?: string
  errorCode?: string
  debug?: unknown
}
```

| Field | Purpose |
|-------|---------|
| `messages` | Full history, for backends that need context |
| `trigger.message` | The user turn that started the run. Backends that only need the latest message read this |
| `abortSignal` | Aborts when the user cancels or switches thread. Stop your request on it |
| `runResponseId` | Id of the assistant message, useful to match logs with the UI |
| `threadId` | Id of the thread the run belongs to. It comes from `AIProvider`: when no thread is open, the provider creates the id before the run starts and reports it with `onThreadChange`, see [PROVIDER.md](./PROVIDER.md#controlled-and-uncontrolled-thread-id). Send it to your backend so it knows the conversation |
| `metadata` | Metadata of the run: the metadata of every mounted `useAIMessageMetadata`, merged with the `metadata` of `sendMessage`, which wins. `trigger.message.metadata` holds the same value, and earlier user messages in `messages` carry their own. `{}` when there is none, see [HOOKS.md](./HOOKS.md#useaimessagemetadata) |
| `yield` | A partial snapshot while the answer grows |
| `return` | The final snapshot when the answer ends |

Every snapshot holds **all** parts of the assistant message so far, not only the new ones. Do not change a snapshot after you yield it. The chat updates only when `parts` is a new array: a snapshot with the same `parts` array as the one before is reported to the [stream debug panel](./DEBUG.md) but does not change the message.

### Snapshot fields

| Field | Purpose |
|-------|---------|
| `parts` | The parts of the assistant message |
| `status` | `'streaming'` while the answer grows, `'ready'` when it ends. Return `'error'` in the final snapshot to fail the run. `'canceling'` and `'cancel_failed'` are not snapshot values: they come only from [`cancelRun`](#cancel) |
| `errorMessage` | Text for a failed run. When the final snapshot has `status: 'error'` and no parts, the message shows this text. It is also the `message` of the run error |
| `errorCode` | Machine-readable reason of a failed run, for example `'unauthorized'`. It is the `code` of the run error, so the app can tell an expired session from a server failure without reading the message |
| `messageId` | The id the backend gave the assistant message. The last one you report becomes `metadata.messageId` of the message in `useAIThread().messages`. The in-memory `id` of a message is not stable across sessions, so key your data on `metadata.messageId` |
| `debug` | Anything you want to see in the [stream debug panel](./DEBUG.md). The package stores it and never reads it |

### Tool call id

A tool part's `metadata.toolCallId` is the id of the call that tool UIs receive as `toolCallId`. Without it the runtime uses `tool-<messageId>-<name>-<index>`, where `<index>` counts the tool parts of the message; it is stable while the order of parts does not change. A transport whose backend repeats a tool name in one message should set `metadata.toolCallId`.

### Run status

```mermaid
stateDiagram-v2
  [*] --> idle
  idle --> submitted: send
  submitted --> streaming: first parts
  streaming --> ready: final snapshot
  streaming --> error: throw or status error
  submitted --> error: fails before any content
```

A cancelled run is not an error. `useAIStatus` reports these states, see [HOOKS.md](./HOOKS.md#useaistatus).

### Failure

If the transport throws, the run does not throw to your app. Instead:

- the user message stays in the thread;
- the assistant message ends as incomplete. It keeps the parts of the last snapshot your transport yielded, or shows the error message as its text when it yielded none;
- `useAIStatus().status` is `'error'`;
- `useAIStatus().error` is `{ type: 'run', message }`, with a `code` when the transport gave one;
- `onRunError` of [`<AIProvider>`](./PROVIDER.md) is called once.

Returning a final snapshot with `status: 'error'` has the same result: if that snapshot has parts, the message keeps those parts. Without parts it shows `errorMessage`. When a throw comes after snapshots, the message keeps the parts of the last one, like a final error snapshot with those parts, and the run error message is the thrown message. When the transport gives no `errorMessage`, the message of the run error is `The run failed`. The failed assistant message stays in the thread but is left out of `messages` in the next runs (its user message and cancelled assistant messages are still sent), so your backend never receives its error text as an answer. A thrown error gives its `code` when the error has a `code` property that is a string (any other value is ignored). A final error snapshot gives it with `errorCode`. The error is cleared when the next message is sent or the thread changes. The app decides how to show it: read `useAIStatus().error` or use `onRunError` for a toast or a log. To try again, call `sendMessage` again.

### Cancel

When the user stops a run (`stopGeneration`, the stop button) or switches thread, `abortSignal` aborts. The package stops pulling snapshots from your generator at once, even if your code ignores the signal, and closes it. Cancel is not an error: `status` does not become `'error'` and `onRunError` is not called.

Without `cancelRun` on the transport, the run ends at once as cancelled and `status` is `'ready'`.

With `cancelRun`, a stop from the user also asks your backend to cancel the run, once the run has started reading your generator. A stop before that, or after the run ended, is a plain stop: `cancelRun` is not called, so it never cancels an older run.

1. `abortSignal` of the run aborts, as above, and `useAIStatus().status` is `'canceling'`.
2. The package calls `cancelRun({ threadId, runResponseId, abortSignal })` once. `threadId` and `runResponseId` are the ones of the run that was stopped, live or resumed.
3. Resolve when your backend confirms the cancel: the run ends as cancelled and `status` is `'ready'`.
4. Reject when the cancel cannot be confirmed: `status` is `'cancel_failed'`. The thread stays busy and no message can be sent. `retryCancel()` (or `stopGeneration()` again) calls `cancelRun` again with the same input.

While the cancel waits, the partial assistant message stays as the last snapshot left it and `isLoading` is `true`. A new `stopGeneration` while `'canceling'` does not call `cancelRun` again. `abortSignal` of `cancelRun` aborts when the user switches or creates a thread or the provider unmounts; the new thread starts with its own status and a late result of `cancelRun` is ignored. Switching thread stops the run in the browser only: it never calls `cancelRun`. `onRunEnd` of [`<AIProvider>`](./PROVIDER.md) is called once with `cancelled: true`, when the cancel is confirmed or when a thread switch ends the wait, and not while `'cancel_failed'` waits for a retry. See [HOOKS.md](./HOOKS.md#confirmed-cancel).

`'canceling'` and `'cancel_failed'` are `StreamStatus` values that appear only when the transport implements `cancelRun`. An exhaustive `switch` on `StreamStatus` needs the two cases. See the [upgrade notes](./PROVIDER.md#upgrade-notes) for the other changes that come with the cancel.

### Resume and cancel a run in the backend

Both methods are optional. A transport without them keeps the behavior above.

```ts
interface RuntimeResumeInput {
  threadId: string // the thread that was opened
  abortSignal: AbortSignal // aborts when the result is no longer needed
}

interface RuntimeCancelInput {
  threadId: string
  runResponseId: string // id of the assistant message of the run
  abortSignal: AbortSignal
}
```

| Method | Purpose |
|--------|---------|
| `resumeRun` | Called with the id of a thread that opens, to ask whether a run is still going on for it in your backend. Return a generator with the same shape as `run` to attach to that run, or `null` when there is none. The snapshots fill a new assistant message after the last message of the thread, and the run follows the [failure](#failure) and [cancel](#cancel) rules of `run`. The id of that message is made by the package, never taken from your backend: report your id as `messageId` in the snapshots. Nothing is attached while another run is in progress in the thread |
| `cancelRun` | Called when the user stops a run, to cancel it in your backend. Resolve when the cancel is confirmed, reject when it cannot be confirmed (see [Cancel](#cancel)). `runResponseId` is informational: if your backend cancels by its own run id, keep that id in the transport, keyed by `threadId` |

#### Resume a run

**When it is called.** `AIProvider` calls `resumeRun` once each time a thread opens by id (`switchThread`, or a controlled `threadId` the provider did not send): after `threads.load` resolves and its messages are on screen, or right after the thread opens when there is no `threads.load`. It is not called for a new empty thread (`createThread`, or the id made for a first message), and not when `threads.load` rejects. A `threads.load` result that arrives after the user opened another thread is dropped, and `resumeRun` is not called for that thread.

**While it is pending.** The thread is not busy: the user can type and send. `abortSignal` aborts when the user sends a message (or any other run starts), switches thread, or the provider unmounts. A generator that arrives after that is closed without being read. After the run is attached, `abortSignal` aborts as soon as the resumed run is over: when the user stops it (also while a `cancelRun` waits), sends a message over it, switches thread or the provider unmounts, when the generator throws, and when it ends by itself (after the reload, if there is one). A transport that ties its connection to `abortSignal` closes it then.

**What it returns.** `null` when no run is going on: nothing changes. A generator: the thread is busy, the status is `'submitted'` then `'streaming'`, and the snapshots fill a new assistant message after the last message, as for a live run. `onRunEnd` is called when it ends.

**How it ends.**

| End | What happens |
|-----|--------------|
| The generator returns a final snapshot (`ready` or `error`) | The provider calls `threads.load(threadId)` once more and replaces the messages of the thread with its result. Nothing is merged by id. Without `threads.load`, the resumed message stays as it is. The reload is skipped, or its result dropped, when another run started in the meantime (for example a send) or the user switched thread |
| That reload rejects | The resumed message stays and `useAIThread().error` is `{ type: 'thread_open', message }`, as when a thread fails to open. A reload aborted by a send or a thread switch sets no error |
| The generator throws | The run fails as described in [Failure](#failure): the parts already received stay, nothing is loaded again |
| The user stops the run or switches thread | The partial message stays, nothing is loaded again. Call `loadMessages` from `useAIThread()` if you want the saved history |
| `resumeRun` rejects | Handled as a failed run: `useAIStatus().error` is `{ type: 'run', message, code? }` and `onRunError` is called. The loaded history stays and the thread is not busy |

**Who decides that the history is complete.** The package loads again only once and has no retry. If your backend saves the final answer a little after the run ends, make `threads.load` wait or retry until the answer is saved.

## `useRuntime`

```ts
const runtime = useRuntime(built)
```

Returns an `AIRuntime` for `<AIProvider runtime={runtime}>`. `AIRuntime` is opaque: its contents are not part of the public API. Thread operations (switch, create, load, stop) are available only through the hooks in [HOOKS.md](./HOOKS.md).

Keep `built` stable (for example with `useMemo`, as in the quick start). A new `built` gives a new runtime: a cancel that waits for `cancelRun` or a resumed run that is attached is dropped without being reported.

## Hydrate history

```ts
import { loadThreadMessages } from '@vtex/shoreline-ai'

loadThreadMessages(runtime, historyMessages)
```

Or from a component: `useAIThread().loadMessages(history)`, see [HOOKS.md](./HOOKS.md). With the `threads` adapter of [`<AIProvider>`](./PROVIDER.md), `threads.load` hydrates the thread for you when it opens.

## `AttachmentHandler`

```ts
interface AttachmentHandler {
  accept?: string // for example 'image/*,.pdf'. Default '*'
  maxSize?: number // bytes
  maxCount?: number // files in the composer at once
  add(file: File, context: AttachmentContext): AsyncIterable<AttachmentUploadState>
  send(pending: PendingAttachment, context: AttachmentContext): Promise<AIResourcePart>
  remove(pending: PendingAttachment, context: AttachmentContext): Promise<void>
}

interface AttachmentContext {
  threadId: string // thread the file belongs to
}

interface AttachmentUploadState {
  progress: number // 0 to 1
  status: 'uploading' | 'ready' | 'error'
  error?: string // message for the chip when status is 'error'
}
```

Register it with `.attachments(handler)` on the builder.

```ts
const handler: AttachmentHandler = {
  accept: 'image/*,.pdf',
  maxSize: 5 * 1024 * 1024,
  maxCount: 3,
  async *add(file) {
    yield { progress: 0.5, status: 'uploading' }
    // upload the file here
    yield { progress: 1, status: 'ready' }
  },
  async send(pending) {
    return {
      type: 'resource',
      uri: await uploadFile(pending.file),
      name: pending.name,
      mimeType: pending.contentType,
      size: pending.file.size,
    }
  },
  async remove() {
    // delete the uploaded file
  },
}
```

How it works:

1. **`add`** runs when the user picks a file. Yield `uploading` states with a `progress` from 0 to 1, then `ready`. The composer shows the progress on the chip. To fail, yield `{ status: 'error', progress: 0, error: 'message' }`: do not throw. If `add` throws, the chip also shows an error.
2. **`accept`, `maxSize`, `maxCount`** are checked before `add` runs. `accept` also sets the file types the picker offers. A file that is too large or beyond `maxCount` shows an error chip and is not uploaded. A file whose type is not accepted shows a notice in the composer. See [COMPOSER.md](./COMPOSER.md#attachments).
3. **`send`** runs when the user sends the message. Return the resource of the uploaded file. It is not called for a file that failed: a failed file never blocks sending, and the message goes out without it (no `resource` part). See [COMPOSER.md](./COMPOSER.md#errors).
4. The sent file reaches your transport as a part with `type: 'resource'` in `trigger.message.parts` (and in `messages`), with `uri`, `name`, `mimeType` and `size`.
5. **`remove`** runs when the user removes a file that was added and not sent yet. Use it to delete the uploaded file.
6. **`context`** is the second argument of `add`, `send` and `remove`: `{ threadId }`. A handler that ignores it stays valid. When no thread is open, a new one is created as the file is added, `onThreadChange` of [`<AIProvider>`](./PROVIDER.md) reports it, and `send` and `remove` get the same id. `send` and `remove` always get the id recorded at `add`: a file added on thread `'A'` and sent after the user switched to `'B'` gives `send` `{ threadId: 'A' }`, while the run input of that message says `threadId: 'B'`.
7. The package releases its own state for the file (the preview and the pending entry) when the message is sent, when the file is removed and when the upload fails. The reason of a failed file, used for the chip message, is kept until the file is removed or the message is sent.

Resource parts of user messages stay in the history: they come back in `useAIThread().messages` and survive `loadThreadMessages`. A resource link in an assistant message (a `resource` part in a snapshot) shows as an image when `mimeType` starts with `image/` and as a file otherwise.

## Stream debug

To see every snapshot a transport sends, turn on `debugStream` in [`<AIProvider>`](./PROVIDER.md) and read [DEBUG.md](./DEBUG.md).

## Runtime limitations

| Area | Notes |
|------|-------|
| Background runs | Not supported. Switching thread cancels the active run |
| Threads per provider | One active thread per `<AIProvider>`. To show two threads at the same time, use two providers, see [PROVIDER.md](./PROVIDER.md#nested-and-sibling-providers) |
