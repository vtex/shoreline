# Shoreline AI Message Metadata Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Metadata defined by the screen (`useAIMessageMetadata`) and by the send (`sendMessage({ metadata })`) reaches `transport.run` as `input.metadata`, and `AIMessage.metadata` round-trips for every role.

**Architecture:** Two private keys in the engine's `metadata.custom` carry our values on a message. The runtime channel holds the mounted screen sources and, per user message id, the merged value recorded at run start, with a listener set so `useAIThread` re-renders when a value is recorded. The bridge mappers read and write those keys, and stop exposing the engine's metadata object.

**Tech Stack:** TypeScript, React 18, `@assistant-ui/react` 0.15.32 (internal engine), Vitest 1.6, `@vtex/shoreline-test-utils`.

**Spec:** `docs/superpowers/specs/2026-12-10-shoreline-ai-message-metadata-design.md`

## Global Constraints

- No assistant-ui type or name in the public API or in package docs; `src/tests/public-api-isolation.test.ts` enforces it.
- Merge: `{ ...registered[0], …, ...registered[n], ...sendMetadata }`, shallow, top-level keys; send wins; a later-registered source wins over an earlier one.
- No metadata anywhere → `input.metadata` is `{}`, `trigger.message.metadata` and `AIMessage.metadata` are `undefined` (never record `{}`).
- Every exported symbol carries JSDoc with `@status experimental` and `@example`.
- Biome: single quotes, no semicolons. Conventional Commits; commit messages end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Run tests from `packages/shoreline-ai`: `pnpm vitest run <path>` (repo root config). The known baseline failure is `public-api-isolation` caused only by the untracked `docs/SPEC-COMPLIANCE.md`; any other failure is yours.

## Review Focus

1. A user message sent through the **composer** while `useAIMessageMetadata` is mounted must show `metadata` in `useAIThread().messages` before the first transport snapshot (the adapter runs after the engine has already notified) — Task 2 test `shows the recorded metadata before the first snapshot`.
2. A **reload** of an assistant message must resend the original `sendMessage` metadata merged with the current screen value (the engine's `reload` passes an empty `runConfig`) — Task 2 test `a reload keeps the send metadata and reads the screen value live`.
3. The composer's own `custom.quote` must never appear in `AIMessage.metadata` — Task 1 test `ignores engine-owned custom keys`.
4. A hook whose value changes between renders without remounting must send the latest value, and an unmounted hook must stop applying — Task 2 tests `sends the latest hook value` and `stops applying after unmount`.
5. An assistant message produced by a run must have `metadata` `undefined`, not the engine object (behaviour change) — Task 1 test `does not expose engine metadata on assistant messages`.

---

### Task 1: Message metadata round trip in the bridge

**Files:**
- Create: `packages/shoreline-ai/src/runtime/bridge/message-metadata.ts`
- Modify: `packages/shoreline-ai/src/runtime/bridge/map-to-assistant-ui.ts` (`mapAIMessagesToThreadMessages`, ~line 143)
- Modify: `packages/shoreline-ai/src/runtime/bridge/map-from-assistant-ui.ts` (`mapThreadUserMessageToAIMessage` ~line 87, `mapThreadMessageToAIMessage` ~line 182, `mapThreadMessagesToAIMessages`)
- Test: `packages/shoreline-ai/src/runtime/bridge/tests/message-metadata.test.ts`

**Interfaces:**
- Produces (all `@internal`, in `message-metadata.ts`):
  - `export const MESSAGE_METADATA_KEY = 'shorelineAI'`
  - `export const SEND_METADATA_KEY = 'shorelineAISend'`
  - `export type RecordedMetadata = ReadonlyMap<string, Record<string, unknown>>`
  - `export function readCustomMetadata(custom: Record<string, unknown> | undefined, key: string): Record<string, unknown> | undefined` — returns the value only when it is a plain object.
  - `export function mergeMetadata(sources: ReadonlyArray<Record<string, unknown> | undefined>): Record<string, unknown>` — shallow merge in order, skipping `undefined`.
- Produces (changed signatures):
  - `mapThreadUserMessageToAIMessage(message: ThreadUserMessage, recorded?: RecordedMetadata): AIMessage` — `metadata = recorded?.get(id) ?? custom[MESSAGE_METADATA_KEY] ?? custom[SEND_METADATA_KEY]`.
  - `mapThreadMessageToAIMessage(message: ThreadMessage, recorded?: RecordedMetadata): AIMessage` — assistant/system: `metadata = custom[MESSAGE_METADATA_KEY]`.
  - `mapThreadMessagesToAIMessages(messages: readonly ThreadMessage[], recorded?: RecordedMetadata): AIMessage[]`
  - `mapAIMessagesToThreadMessages` writes `metadata: { custom: { [MESSAGE_METADATA_KEY]: message.metadata } }` for every role when `message.metadata` is set.

- [ ] **Step 1: Write the failing tests** in `message-metadata.test.ts`:
  - `round-trips metadata for every role`: map `[user {metadata:{cms:{store:'s',branch:'b'}}}, assistant {metadata:{a:1}}, system {metadata:{s:true}}]` with `mapAIMessagesToThreadMessages`, turn each `ThreadMessageLike` into a `ThreadMessage` shape (add `status`/`attachments` as `thread-history.test.tsx` does, or load through the runtime as that file does), map back with `mapThreadMessagesToAIMessages`; `expect(result.map(m => m.metadata)).toEqual([{cms:{store:'s',branch:'b'}},{a:1},{s:true}])`.
  - `leaves metadata undefined when none was given`: user and assistant without `metadata` → both `undefined`.
  - `ignores engine-owned custom keys`: user `ThreadMessage` with `metadata.custom = { quote: { text: 'x' } }` → `metadata` `undefined`.
  - `does not expose engine metadata on assistant messages`: assistant with `metadata: { custom: {}, steps: [], timing: {} }` → `metadata` `undefined`.
  - `prefers the recorded value, then the message value, then the send value`: user with `custom = { shorelineAISend: { s: 1 } }` → `{ s: 1 }`; with `custom = { shorelineAI: { m: 1 }, shorelineAISend: { s: 1 } }` → `{ m: 1 }`; with `recorded = new Map([[id, { r: 1 }]])` → `{ r: 1 }`.
  - `mergeMetadata`: `mergeMetadata([{ a: 1, b: 1 }, undefined, { b: 2 }])` → `{ a: 1, b: 2 }`; `mergeMetadata([{ cms: { a: 1 } }, { cms: { b: 2 } }])` → `{ cms: { b: 2 } }`.

- [ ] **Step 2: Run** `cd packages/shoreline-ai && pnpm vitest run src/runtime/bridge/tests/message-metadata.test.ts` — Expected: FAIL (module not found).

- [ ] **Step 3: Implement** `message-metadata.ts` and the mapper changes above. Callers that pass no `recorded` keep compiling (optional parameter).

- [ ] **Step 4: Run** the new test and the existing bridge + run-input tests: `pnpm vitest run src/runtime/bridge src/tests/runtime-run-input.test.ts src/tests/failed-run-history.test.tsx` — Expected: PASS. If an existing test asserted the engine metadata object on an assistant message, update it to the new behaviour and say so in the commit body.

- [ ] **Step 5: Commit**

```bash
git add packages/shoreline-ai/src/runtime/bridge
git commit -m "fix(shoreline-ai): keep message metadata through history and stop exposing engine metadata"
```

---

### Task 2: Screen and send metadata reach the transport

**Files:**
- Modify: `packages/shoreline-ai/src/runtime/runtime-core.ts` (`RuntimeChannel`, `createRuntimeChannel`)
- Modify: `packages/shoreline-ai/src/runtime/types.ts` (`RuntimeRunInput`)
- Modify: `packages/shoreline-ai/src/runtime/create-chat-model-adapter.ts` (`optionsToRunInput`)
- Modify: `packages/shoreline-ai/src/hooks/use-ai-thread.ts` (`sendMessage`, `messages`)
- Create: `packages/shoreline-ai/src/hooks/use-ai-message-metadata.ts`
- Modify: `packages/shoreline-ai/src/hooks/index.ts` (if it re-exports hooks), `packages/shoreline-ai/src/index.ts` (export `useAIMessageMetadata`)
- Test: `packages/shoreline-ai/src/tests/message-metadata.test.tsx`; update `packages/shoreline-ai/src/tests/use-ai-thread-send.test.ts`

**Interfaces:**
- Consumes: Task 1 `SEND_METADATA_KEY`, `readCustomMetadata`, `mergeMetadata`, `RecordedMetadata`, mapper `recorded` parameter.
- Produces:
  - `RuntimeChannel` gains:
    - `readonly metadataSources: Set<{ current: Record<string, unknown> | undefined }>` — insertion order is the merge order.
    - `readonly messageMetadata: Map<string, Record<string, unknown>>` — merged value by user message id.
    - `readonly messageMetadataListeners: Set<() => void>` — called after each write to `messageMetadata`.
  - `RuntimeRunInput.metadata: Record<string, unknown>` (required; `{}` when none). JSDoc: "Metadata of this run: the metadata of every mounted `useAIMessageMetadata`, merged with the `metadata` of `sendMessage`, which wins."
  - `export function useAIMessageMetadata(metadata: Record<string, unknown> | undefined): void` — `@status experimental`, example `useAIMessageMetadata({ cms: { store, branch, page, locale } })`.

- [ ] **Step 1: Write the failing tests** in `src/tests/message-metadata.test.tsx`. Harness: a `Provider` like `src/tests/ai-provider-canvas.test.tsx`, but with a recording transport that pushes each `RuntimeRunInput` into an array and yields `{ parts: [{ type: 'text', text: 'ok' }], status: 'ready' }`; for the snapshot-timing test, the transport awaits a test-controlled promise before its first yield. A `Probe` exposes `useAIThread()` and `useAIComposer()`; a `Screen` component calls `useAIMessageMetadata(props.value)`.
  - `sends sendMessage metadata`: `sendMessage({ text: 'hi', metadata: { a: 1 } })` → `inputs[0].metadata` equals `{ a: 1 }` and `inputs[0].trigger.message.metadata` equals `{ a: 1 }`.
  - `sends the screen metadata from a composer send`: `<Screen value={{ cms: { store: 's' } }} />` mounted, `composer.setText('hi')`, `composer.send()` → `inputs[0].metadata` equals `{ cms: { store: 's' } }`.
  - `merges screen and send, send wins`: two `Screen`s `{ a: 1, b: 1 }` then `{ b: 2, c: 2 }`, `sendMessage({ text: 'x', metadata: { c: 3 } })` → `{ a: 1, b: 2, c: 3 }`.
  - `sends the latest hook value`: rerender `Screen` from `{ v: 1 }` to `{ v: 2 }`, then send → `{ v: 2 }`.
  - `stops applying after unmount`: mount then unmount `Screen`, send → `inputs[0].metadata` equals `{}` and `trigger.message.metadata` is `undefined`.
  - `shows the recorded metadata before the first snapshot`: composer send with `Screen` `{ v: 1 }`, transport held before its first yield → the user message in `thread.messages` has `metadata` `{ v: 1 }` while the transport is still held.
  - `a reload keeps the send metadata and reads the screen value live`: `Screen` `{ page: 'a' }`, `sendMessage({ text: 'x', metadata: { s: 1 } })`, wait for the run to end, rerender `Screen` to `{ page: 'b' }`, call `getRuntimeCore(runtime).engine.thread.getMessageByIndex(1).reload()` → `inputs[1].metadata` equals `{ page: 'b', s: 1 }` and the user message's `metadata` now equals `{ page: 'b', s: 1 }`.
  - `earlier user messages in the run input carry their metadata`: two sends with different send metadata → `inputs[1].messages[0].metadata` equals the first send's merged value.
  - `throws outside AIProvider`: `renderHook(() => useAIMessageMetadata({}))` throws the same error as `useAIThread` outside a provider.
- Update `use-ai-thread-send.test.ts`: add `sends metadata on the message`: `sendMessage({ text: 'Hi', metadata: { a: 1 } })` → `append` called with `expect.objectContaining({ metadata: { custom: { shorelineAISend: { a: 1 } } } })`; and without metadata, `append` is called without a `metadata` key. Extend the `useAIContextInternal` mock with whatever `useAIThread` now reads (the runtime for the listener subscription).

- [ ] **Step 2: Run** `pnpm vitest run src/tests/message-metadata.test.tsx src/tests/use-ai-thread-send.test.ts` — Expected: FAIL (`useAIMessageMetadata` not exported; metadata missing).

- [ ] **Step 3: Implement the channel and run input.** Add the three channel fields (initialised empty in `createRuntimeChannel`) and `RuntimeRunInput.metadata`. In `optionsToRunInput`: `merged = mergeMetadata([...[...channel.metadataSources].map(s => s.current), readCustomMetadata(lastUser.metadata.custom, SEND_METADATA_KEY)])`; when `merged` has keys, `channel.messageMetadata.set(lastUser.id, merged)` and call every listener; then build `messages` and `trigger.message` with `recorded = channel.messageMetadata`, and set `metadata: merged`.

- [ ] **Step 4: Implement `useAIMessageMetadata`** in `src/hooks/use-ai-message-metadata.ts`: get the runtime from `useAIContextInternal()` and `getRuntimeCore`; keep a ref whose `current` is assigned the latest `metadata` on every render; add the ref to `metadataSources` in an effect and delete it on cleanup. Export from `src/index.ts` next to the other hooks.

- [ ] **Step 5: Implement the `useAIThread` changes.** `sendMessage` passes `metadata: { custom: { [SEND_METADATA_KEY]: input.metadata } }` to `append` only when `input.metadata` is set. `messages` subscribes to `messageMetadataListeners` with `useSyncExternalStore` (a version counter on the channel or a local counter bumped by the listener) and maps with `mapThreadMessageToAIMessage(message, channel.messageMetadata)`, including the version in the `useMemo` deps.

- [ ] **Step 6: Run** `pnpm vitest run src/tests src/hooks src/runtime` — Expected: PASS (except the known baseline). Then `pnpm --filter @vtex/shoreline-ai typecheck` — Expected: no errors.

- [ ] **Step 7: Commit**

```bash
git add packages/shoreline-ai/src
git commit -m "feat(shoreline-ai): send screen and message metadata to the transport"
```

---

### Task 3: Documentation

**Files:**
- Modify: `packages/shoreline-ai/docs/HOOKS.md` (add `useAIMessageMetadata`)
- Modify: the package doc that documents `StreamTransport` / `RuntimeRunInput` (find with `grep -ln "RuntimeRunInput\|transport.run" packages/shoreline-ai/docs/*.md`) — add `metadata` and the merge rule
- Modify: `packages/shoreline-ai/docs/MESSAGES.md` — `AIMessage.metadata` round trip; assistant messages from a run have no `metadata`
- Modify: `packages/shoreline-ai/README.md` hook list, if it lists hooks
- Modify: docs site pages that list hooks or the run input (find with `grep -rln "useAIThread\|RuntimeRunInput" packages/docs/pages`)

**Interfaces:**
- Consumes: Task 2 `useAIMessageMetadata`, `RuntimeRunInput.metadata`.

- [ ] **Step 1: Write the docs.** HOOKS.md entry: what it does ("adds metadata to every message sent while the component is mounted"), the merge rule copied from Global Constraints, the CMS-shaped example, and that the value is read at send time. Transport doc: `input.metadata` and that `trigger.message.metadata` carries the same value. MESSAGES.md: metadata given to `threads.load` comes back on `messages`; a user message shows the metadata it was sent with; an assistant message from a run has none (it used to return internal data). Use only Shoreline names.

- [ ] **Step 2: Run** `cd packages/shoreline-ai && pnpm vitest run src/tests/public-api-isolation.test.ts` — Expected: only the known `SPEC-COMPLIANCE.md` failure. Run `pnpm lint` from the repo root — Expected: clean.

- [ ] **Step 3: Commit**

```bash
git add packages/shoreline-ai/docs packages/shoreline-ai/README.md packages/docs
git commit -m "docs(shoreline-ai): document message metadata and the run input metadata"
```
