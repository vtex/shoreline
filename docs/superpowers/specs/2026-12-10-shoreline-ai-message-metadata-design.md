# Shoreline AI message metadata — design

Status: Draft · Date: 2026-12-10 · Branch: `feat/poc-shoreline-ai` · Package: `@vtex/shoreline-ai`

## Intent

A host must be able to attach metadata to each message the user sends, have it
reach the transport for that run, and read it back from the thread's messages,
whether the message came from the composer or from code.

The trigger is the AIW migration from agentic-ui. The content (CMS) screen sends
`metadata.cms` (store, branch, page, locale) with every message. That value
changes per thread and per send. The screen also reads it back on the client:
`lastCmsContext(messages)` walks the user messages from newest to oldest and
reads `message.metadata.cms` to restore the store, branch and locale a
conversation ran on. A single transport-level callback cannot express "the
context of the screen that is sending right now", so the AIW design listed this
as limitation L9 and a blocker for CMS.

## What is broken today

| Where | What happens |
|---|---|
| `hooks/use-ai-thread.ts` `sendMessage` | `AIMessageInput.metadata` is typed but dropped: `append` gets only `content`. |
| `hooks/use-ai-composer.ts` / `AIComposer` | `aui.composer.send()` has no way to attach metadata. The engine's composer only forwards `runConfig` (reset after each send) and writes `metadata.custom = { quote? }` on the message. |
| `runtime/types.ts` `RuntimeRunInput` | Has no metadata field. |
| `runtime/bridge/map-from-assistant-ui.ts` `mapThreadUserMessageToAIMessage` | User messages never get `metadata`. |
| same file, `mapThreadMessageToAIMessage` (assistant/system) | Returns the engine's internal metadata object (`{ custom, steps, timing, … }`) as `AIMessage.metadata`. This leaks the engine shape into the public API. |
| `runtime/bridge/map-to-assistant-ui.ts` `mapAIMessagesToThreadMessages` | Drops `AIMessage.metadata` on history load, for every role. |

## Goals

- `AIMessageInput.metadata` reaches the transport.
- Messages sent from the composer can carry metadata that the screen defines.
- `RuntimeRunInput.metadata` gives the transport the metadata of the run.
- `AIMessage.metadata` survives load and read for every role, so a host can call
  `lastCmsContext(useAIThread().messages)` on a loaded thread and right after a
  send.
- The engine's internal message metadata stops leaking.

## Non-goals

- Persisting metadata. The backend stores what the transport sends (AIW stores
  `inputs_metadata`) and returns it in history; the host maps it to
  `AIMessage.metadata` in `threads.load`.
- Computing AIW's per-send date and time zone. That stays in the AIW transport.
- Changing the AIW `vtex-ui` transport. It is a consumer and will read
  `input.metadata` in its own change.
- Rendering metadata in the UI.

## Anti-goals

- Two behaviours for the same field depending on how a message was sent
  (composer vs code). A host reading `AIMessage.metadata` must not care.
- Any assistant-ui type or name in the public API or docs (the
  public-api-isolation test enforces this).
- A global, non-React callback for per-screen context. That is the shape that
  fails today.

## Approaches considered

- **A. Run metadata on `transport.run` (chosen).** `RuntimeRunInput` gains
  `metadata`, merged from the screen's context (a hook) and the send's own
  metadata (`sendMessage`). The same merged value is recorded against the user
  message so `AIMessage.metadata` reflects what was sent. Works for composer,
  `sendMessage` and retry, and keeps one meaning for the field.
- **B. Metadata only on the message (`metadata.custom` at `append`).** Works for
  `sendMessage` only. The composer cannot write message metadata, so typed sends
  would lack it. Rejected: two behaviours for one field.
- **C. A `metadata` prop on `AIComposer`.** Ties context to a component instance;
  every composer must receive it and code sends need another path. Rejected.

The user picked A, with merging, and then asked that `AIMessage.metadata` on user
messages carry the value, because CMS reads it on the client. The design below
is A adjusted for that.

## Design

### Public API

```ts
// New field on the run input
interface RuntimeRunInput {
  // ...existing fields
  /**
   * Metadata of this run: the screen's metadata merged with the send's own.
   * `{}` when there is none.
   */
  metadata: Record<string, unknown>
}

// New hook
function useAIMessageMetadata(metadata: Record<string, unknown> | undefined): void

// Existing, now honoured
sendMessage({ text: 'Publish it', metadata: { source: 'suggestion' } })
```

`useAIMessageMetadata` registers metadata for every message sent while the
calling component is mounted, from any source (composer or `sendMessage`). It
reads the latest value at send time, so passing a new object each render is
fine and no memoization is required. Unmounting removes it. CMS calls it once
in its thread screen:

```tsx
useAIMessageMetadata({ cms: { store, branch, page, locale } })
```

`trigger.message.metadata` of the run carries the same merged value, so a
transport may read either.

### Merge rule

At run start the adapter computes:

```
metadata = { ...registered[0], ...registered[1], …, ...sendMetadata }
```

- `registered` is every mounted `useAIMessageMetadata`, in mount order; a later
  mount wins on a shared key.
- `sendMetadata` is the `metadata` of the `sendMessage` call; it wins over every
  registered value.
- Shallow merge on top-level keys only. A send that passes `cms` replaces the
  whole `cms` object.

### Where values live

The runtime channel (`runtime/runtime-core.ts`) gains two fields, next to
`attachmentErrors`:

- `metadataSources`: an ordered set of refs, one per mounted
  `useAIMessageMetadata`. Each ref holds the latest value.
- `messageMetadata`: a `Map<userMessageId, Record<string, unknown>>` with the
  merged value recorded at run start.

### Flow of a send

Two private keys live inside the engine's free-form `custom` object of a
message (names left to the builder, for example `shorelineAI` and
`shorelineAISend`). They keep our values apart from engine-owned keys such as
the composer's `quote`:

- `<ns>`: the metadata the message carries, as `AIMessage.metadata` shows it.
  Written on history load.
- `<nsSend>`: the send's own metadata, the input to the merge. Written by
  `sendMessage` at `append`.

1. **Composer.** `aui.composer.send()` as today, with no metadata of its own.
2. **`sendMessage(input)`.** `append` with
   `metadata: { custom: { <nsSend>: input.metadata } }` when `input.metadata`
   is set. The send's metadata is stored on the user message itself, so every
   later run of that message (reload, resume) finds it. An edit creates a new
   user message through the engine's edit composer, which does not copy it. `runConfig` is not
   used: `reload` takes the composer's current `runConfig`, which is empty after
   each send (`message-runtime.js:69`).
3. **Run start** (`create-chat-model-adapter.ts`, `optionsToRunInput`): merge the
   registered sources with the last user message's `custom[<nsSend>]`, store the
   result in `messageMetadata` under that message id, and set both
   `input.metadata` and `input.trigger.message.metadata`. Recording must notify
   the thread's readers: the engine has already emitted the assistant
   placeholder when the adapter runs, so without a notify `useAIThread().messages`
   only shows the value at the first snapshot.
4. **Read** (`mapThreadUserMessageToAIMessage`):
   `metadata = messageMetadata.get(id) ?? custom[<ns>] ?? custom[<nsSend>]`.

### History round trip

- **Load** (`mapAIMessagesToThreadMessages`): every role writes
  `AIMessage.metadata` to `metadata.custom[<ns>]` when present.
- **Read** (`mapThreadMessageToAIMessage`, every role): `AIMessage.metadata` is
  `custom[<ns>]` (plus, for user messages, the `messageMetadata` entry, which
  wins). The engine's metadata object is no longer returned.
- **Assistant messages produced by a run** have no `<ns>` key, so their
  `AIMessage.metadata` is `undefined`. This is a behaviour change from today,
  where it returned the engine object, and must be called out in the docs.

### Retry, reload and edit

Any rerun of a user message (reload, resume) merges the screen's **current** context (read live
from the hooks) with that message's **own** send metadata (`custom[<nsSend>]`).
It then overwrites the message's `messageMetadata` entry with the value
actually sent. A message loaded from history has no `<nsSend>`, so a rerun of it
sends only the current screen context. The package ships no retry UI; this rule
holds for whatever rerun path a host builds on the engine. An edit is a new
message: it carries only the screen context (accepted at review, since the
package ships no edit UI).

### Earlier messages in the run input

`RuntimeRunInput.messages` is built with the same mapping, so earlier user
messages carry their `metadata` too. That is the same value the host sees in
`useAIThread().messages`. The AIW transport sends only the trigger message, so
nothing is sent twice.

### Edge cases

- **Run never starts** (send failed before the adapter ran): the user message
  has no `messageMetadata` entry. A `sendMessage` message still shows its own
  send metadata; a composer message shows none. Accepted.
- **Thread switch / reset**: entries for message ids no longer in the thread are
  harmless. Clearing the map on thread change is the builder's call.
- **No metadata anywhere**: `input.metadata` is `{}`, and `AIMessage.metadata`
  stays `undefined` (do not record an empty object).
- **Hook outside `AIProvider`**: throws the same error the other hooks throw.

## Tests the change ships with

- `sendMessage({ text, metadata })` → the transport receives `input.metadata`
  and `trigger.message.metadata`.
- Composer send with `useAIMessageMetadata` mounted → same.
- Merge order: two hooks plus send metadata; send wins; later mount wins.
- Unmounting the hook stops it from applying.
- `useAIThread().messages` user message carries the merged value right after the
  run starts, for both send paths.
- History load round trip: a loaded user message's `metadata` reads back equal.
- Assistant message `metadata` no longer exposes engine fields.
- A rerun of a `sendMessage` message keeps its send metadata and takes the
  current hook value; a rerun of a history message takes only the hook value.
- The user message re-renders with its metadata at run start, before the first
  snapshot.

## Docs

- `docs/PROVIDER.md` or `HOOKS.md`: `useAIMessageMetadata`, with the CMS-shaped
  example.
- Transport docs: `RuntimeRunInput.metadata` and the merge rule.
- `MESSAGES.md`: `AIMessage.metadata` round trip, and the assistant-message
  change.
- Docs site pages that list hooks and the run input.

## Calls made by the designer (check these)

- Hook name `useAIMessageMetadata`: it names what the host sees
  (`AIMessage.metadata`) rather than the engine's run concept.
- A send's own metadata is stored on the user message (`custom[<nsSend>]`), not
  in `runConfig`, so a rerun keeps it. The screen's context is always read live,
  so a rerun after the screen changed uses the new context.
- Earlier user messages in `RuntimeRunInput.messages` carry their metadata.
- Shallow merge.
- Private namespace key inside `custom`.
- Fixing the assistant-message leak in the same change, since it touches the
  same mapping.

## Left to the builder

- The exact private key names and whether to clear `messageMetadata` on thread change.
- Whether `metadataSources` is a `Set` of refs or an ordered array with ids.
- Test file placement, following `runtime/tests/` and `tests/`.
