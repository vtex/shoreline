# Shoreline AI Toolkit Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the module-level tool registry (`makeAIToolUI`) with a per-provider toolkit (`<AIProvider tools>`), rendered through one path that gives each tool `actions`, a Suspense boundary and an error boundary, with a canvas that reads the live tool call.

**Architecture:** `AIProvider` takes an `AIToolkit` map and an `onToolError` callback and puts both in an internal context. `default-parts.tsx`, the message grouping and `AICanvas` read the toolkit from that context. Every tool slot (widget, trigger, canvas body) renders through an internal `AIToolBoundary`. Canvas state stores only the call identity. `AICanvas` resolves the live part by `toolCallId` from the thread.

**Tech Stack:** React 18, TypeScript, `@assistant-ui/react` 0.15.32 (internal only), Vitest with `@vtex/shoreline-test-utils`, Storybook 8, Biome.

**Spec:** `docs/superpowers/specs/2026-12-10-shoreline-ai-toolkit-design.md`

## Global Constraints

- Package: `packages/shoreline-ai`. All paths below are relative to `packages/shoreline-ai/src` unless they start with `docs/` or `packages/`.
- No module-level registry and no registration that outlives its provider.
- No deprecated assistant-ui API (`makeAssistantToolUI`, `useAssistantToolUI`, `makeAssistantTool`, `useAssistantTool`). Public types must not name assistant-ui types. `tests/public-api-isolation.test.ts` enforces this.
- No `respond` / `addResult`, no browser `execute`, no built-in `load` option, no `useAIToolCall()` hook.
- Public components and types: `<Name>Options` + `<Name>Props` pairs; JSDoc with `@status experimental`, `@example` and per-prop `@default`; components use `forwardRef`.
- Styles: only `--sl-*` tokens inside `@layer sl-components`; Shoreline components only; no new dependencies.
- Biome style (single quotes, no semicolons). English in code, comments and docs.
- Breaking change is allowed (beta). Use a `feat(shoreline-ai)!:` commit with a `BREAKING CHANGE:` footer for the removal of `makeAIToolUI`.
- Tests: `pnpm vitest run packages/shoreline-ai` from the repo root. Lint: `pnpm lint`.

## Review Focus

1. **Two calls to the same tool in one message.** Each keeps its own canvas target, its own boundary and its own defaultOpen entry. Test in Task 5: `two calls to the same tool open and render independently`.
2. **A `lazy` render that rejects (chunk fails to load).** The slot shows `AIToolFallback` and calls `onToolError`; it does not stay on the loading state forever. Test in Task 2: `shows the fallback when a lazy tool fails to load`.
3. **`openCanvas` for a tool name that is not in the toolkit.** `AICanvas` renders nothing and does not throw. Test in Task 6: `renders nothing for a tool name missing from the toolkit`.
4. **The toolkit prop changes identity after mount.** A tool that becomes registered moves from the CoT group to message level. Test in Task 5: `regroups a tool when the toolkit gains its entry`.
5. **A tool whose `args` is missing or `{}` while the call starts streaming.** Render still receives `args` as an object, not `undefined`. Test in Task 5: `passes an empty args object while the call starts`.

---

### Task 1: Toolkit types, `defineAIToolkit` and provider context

**Files:**
- Create: `components/tool-ui/toolkit.ts`
- Create: `components/tool-ui/tools-context.ts`
- Modify: `types/public.ts:290-345` (tool UI props)
- Modify: `components/provider/ai-provider.tsx` (options, context provider)
- Modify: `test-utils/mock-runtime-provider.tsx` (pass `tools`, `onToolError`)
- Test: `components/tool-ui/tests/toolkit.test.tsx`

**Interfaces:**
- Produces:
  - `interface AIToolDefinition<TArgs = unknown, TResult = unknown> { mode?: AIToolRenderMode; label?: string; render: ComponentType<AIToolUIRenderProps<TArgs, TResult>>; trigger?: ComponentType<AIToolUITriggerProps<TArgs, TResult>>; defaultOpen?: boolean }`
  - `type AIToolkit = Record<string, AIToolDefinition<any, any>>`
  - `function defineAIToolkit<T extends AIToolkit>(toolkit: T): T` (identity)
  - `type AIToolErrorHandler = (error: unknown, info: { toolName: string; toolCallId: string }) => void`
  - `interface AIToolActions { sendMessage: (input: AIMessageInput) => void; openCanvas: (target?: AICanvasTarget) => void; closeCanvas: () => void }`
  - `type AICanvasTarget = { toolName: string; toolCallId?: string; args?: unknown; result?: unknown; status?: ToolStatus }`
  - `AIToolUIRenderProps` gains `actions: AIToolActions`. `AIToolUITriggerProps` gains `toolCallId: string`, `label: string`, `actions: AIToolActions`.
  - `useAIToolkit(): { tools: AIToolkit; onToolError?: AIToolErrorHandler }` in `tools-context.ts` (internal; empty `{}` toolkit outside a provider is not allowed: it uses `invariant` like `useAIContextInternal`).
  - `AIProviderOptions.tools?: AIToolkit` (`@default undefined`) and `AIProviderOptions.onToolError?: AIToolErrorHandler` (`@default undefined`). Missing `tools` means `{}`.

- [ ] **Step 1: Write the failing test** `components/tool-ui/tests/toolkit.test.tsx`

```tsx
it('gives each provider its own toolkit', () => {
  const a = defineAIToolkit({ search: { render: () => null } })
  const b = defineAIToolkit({ chart: { render: () => null } })
  // Probe renders Object.keys(useAIToolkit().tools).join(',')
  render(<>
    <MockRuntimeProvider tools={a}><Probe name="a" /></MockRuntimeProvider>
    <MockRuntimeProvider tools={b}><Probe name="b" /></MockRuntimeProvider>
  </>)
  expect(screen.getByTestId('a')).toHaveTextContent('search')
  expect(screen.getByTestId('b')).toHaveTextContent('chart')
})

it('defaults to an empty toolkit', () => { /* no tools prop → '' */ })

it('defineAIToolkit returns the same object', () => {
  const tools = { x: { render: () => null } }
  expect(defineAIToolkit(tools)).toBe(tools)
})
```

- [ ] **Step 2: Run it and confirm it fails**

Run: `pnpm vitest run packages/shoreline-ai/src/components/tool-ui/tests/toolkit.test.tsx`
Expected: FAIL. `defineAIToolkit` is not defined.

- [ ] **Step 3: Implement the types, `defineAIToolkit`, `AIToolsContext`/`useAIToolkit`, the two provider options, and pass-through in `MockRuntimeProvider`**

Memoize the context value on `[tools, onToolError]`. Keep `onToolError` in a ref so a new callback does not re-render tool slots.

- [ ] **Step 4: Run the tests and confirm they pass**

Run: `pnpm vitest run packages/shoreline-ai/src/components/tool-ui/tests/toolkit.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/shoreline-ai/src
git commit -m "feat(shoreline-ai): add per-provider toolkit context"
```

---

### Task 2: `AIToolBoundary` (Suspense + error boundary)

**Files:**
- Create: `components/tool-ui/ai-tool-boundary.tsx` (internal, not exported from `index.ts`)
- Modify: `styles/components/ai-canvas.css` (loading state style, `data-sl-ai-tool-loading`)
- Test: `components/tool-ui/tests/ai-tool-boundary.test.tsx`

**Interfaces:**
- Consumes: `useAIToolkit()` (Task 1), `AIToolFallback`.
- Produces: `AIToolBoundary(props: { toolName: string; toolCallId: string; args: Record<string, unknown>; loading: ReactNode; children: ReactNode })`. It renders `<Suspense fallback={loading}>` inside a class error boundary keyed by `toolCallId`. On error it renders `<AIToolFallback toolName args status="error" output={message} />` and calls `onToolError(error, { toolName, toolCallId })` once per error.
- Produces: `AIToolLoading()`, a small loading element with `data-sl-ai-tool-loading` and a Shoreline `Spinner`. Slots use it as their default `loading`.

- [ ] **Step 1: Write the failing tests**

```tsx
it('shows the loading state until a lazy tool resolves', async () => {
  // lazy(() => deferred.promise) → 'Loading' visible → resolve → tool text visible
})
it('shows the fallback and reports when the tool throws', () => {
  // child throws Error('boom') → [data-sl-ai-tool-fallback][data-status="error"]
  // onToolError called with (Error('boom'), { toolName: 'forecast', toolCallId: 'call-1' })
})
it('keeps a sibling slot rendered when one tool throws', () => { /* two boundaries, one throws */ })
it('shows the fallback when a lazy tool fails to load', async () => {
  // lazy(() => Promise.reject(new Error('chunk'))) → fallback + onToolError
})
it('resets when toolCallId changes', () => { /* rerender with new toolCallId and a working child */ })
```

Silence the expected React error log with `vi.spyOn(console, 'error').mockImplementation(() => {})` in these tests.

- [ ] **Step 2: Run them and confirm they fail**

Run: `pnpm vitest run packages/shoreline-ai/src/components/tool-ui/tests/ai-tool-boundary.test.tsx`
Expected: FAIL. The module is not found.

- [ ] **Step 3: Implement `AIToolBoundary` and `AIToolLoading`**

- [ ] **Step 4: Run them and confirm they pass**

Run: `pnpm vitest run packages/shoreline-ai/src/components/tool-ui/tests/ai-tool-boundary.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git commit -am "feat(shoreline-ai): isolate tool UIs with suspense and error boundaries"
```

---

### Task 3: One `toolCallId` source

**Files:**
- Modify: `components/messages/parser.ts:113-130` (tool-call branch)
- Test: `components/messages/tests/parser.test.ts`

**Interfaces:**
- Produces: every `AIToolPart` from `parseMessagePart` has `metadata.toolCallId: string`, taken from the engine part's `toolCallId`. The engine part's id is already set by `runtime/bridge/map-to-assistant-ui.ts:49-51` (`metadata.toolCallId` or `tool-${name}-${index}`). Later tasks read `part.metadata.toolCallId` and never fall back to `part.name`.

- [ ] **Step 1: Write the failing tests** in `parser.test.ts`

```ts
it('copies the engine toolCallId into metadata', () => {
  const part = parseMessagePart(toolCall({ toolCallId: 'call-9', args: {} }))
  expect(part?.metadata?.toolCallId).toBe('call-9')
})
it('keeps other metadata next to toolCallId', () => {
  // args.metadata = { source: 'x' } → metadata = { source: 'x', toolCallId: 'call-9' }
})
```

- [ ] **Step 2: Run them and confirm they fail**

Run: `pnpm vitest run packages/shoreline-ai/src/components/messages/tests/parser.test.ts`
Expected: FAIL. `toolCallId` is undefined.

- [ ] **Step 3: Set `metadata: { ...metadata, toolCallId: part.toolCallId }` in the tool-call branch**

- [ ] **Step 4: Run them and confirm they pass**

Run: `pnpm vitest run packages/shoreline-ai/src/components/messages/tests/parser.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git commit -am "fix(shoreline-ai): give every parsed tool part its engine toolCallId"
```

---

### Task 4: Canvas state, `openCanvas(target)`, auto-open bookkeeping, actions hook

**Files:**
- Modify: `components/provider/ai-context.ts` (`CanvasState`, `DEFAULT_CANVAS`, internal value)
- Modify: `components/provider/ai-provider.tsx` (handlers, thread change)
- Create: `components/tool-ui/use-tool-actions.ts`
- Create: `test-utils/scripted-transport.ts` and export it from `test-utils/index.ts`
- Test: `tests/ai-provider-canvas.test.tsx`

**Interfaces:**
- Consumes: `AICanvasTarget`, `AIToolActions` (Task 1).
- Produces:
  - `CanvasState = { open: boolean; toolCallId: string | null; toolName: string | null; args?: unknown; result?: unknown; status?: ToolStatus }`. `DEFAULT_CANVAS = { open: false, toolCallId: null, toolName: null }`.
  - `AIContextValue.openCanvas: (target: AICanvasTarget) => void`. The `component` field is gone.
  - Internal only: `AIContextValueInternal.claimAutoOpen(toolCallId: string): boolean`. It returns `true` the first time it sees an id and `false` after that. It is backed by a `useRef<Set<string>>`.
  - `openThread` and `startThread` call `setCanvas(DEFAULT_CANVAS)` and clear the auto-open set.
  - `useToolActions(call: { toolName: string; toolCallId: string; args: unknown; result?: unknown; status: ToolStatus }): AIToolActions` is memoized. `openCanvas()` with no target opens `{ toolName, toolCallId }` of the call. `sendMessage` is `useAIThread().sendMessage`.
  - `createScriptedTransport(steps: RuntimeSnapshot[], options?: { waitBeforeLast?: Promise<void> }): StreamTransport` yields each snapshot in order. With `waitBeforeLast`, it waits on that promise before the last one, so tests can assert the running state.

- [ ] **Step 1: Write the failing tests** `tests/ai-provider-canvas.test.tsx`

```tsx
it('opens the canvas for a target and closes it', () => {
  // act(openCanvas({ toolName: 'doc', toolCallId: 'c1' })) → canvas = { open: true, toolName: 'doc', toolCallId: 'c1' }
  // act(closeCanvas()) → canvas.open === false
})
it('closes the canvas when the thread changes', async () => {
  // open, then switchThread('other') → canvas.open === false
})
it('claims an auto-open id only once until the thread changes', () => {
  // claimAutoOpen('c1') → true, again → false, after startThread → true
})
it('actions.openCanvas without a target opens the calling tool', () => {
  // useToolActions({ toolName: 'doc', toolCallId: 'c2', ... }).openCanvas() → canvas.toolCallId === 'c2'
})
```

- [ ] **Step 2: Run them and confirm they fail**

Run: `pnpm vitest run packages/shoreline-ai/src/tests/ai-provider-canvas.test.tsx`
Expected: FAIL.

- [ ] **Step 3: Implement the state shape, handlers, `claimAutoOpen`, the thread-change reset, `useToolActions` and `createScriptedTransport`**

Update the `default-parts.tsx` and `ai-canvas.tsx` call sites only as far as needed to compile (`component` → `toolName`). Task 5 and Task 6 rewrite them.

- [ ] **Step 4: Run these tests and the existing provider tests, and confirm they pass**

Run: `pnpm vitest run packages/shoreline-ai/src/tests`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git commit -am "feat(shoreline-ai)!: key the canvas on the tool call and reset it on thread change"
```

---

### Task 5: One render path in messages (widget, trigger, grouping, defaultOpen)

**Files:**
- Modify: `components/messages/default-parts.tsx` (renderers, `defaultMessageGroupBy`)
- Modify: `components/messages/types.ts` (`GroupByContext`, `AIMessagePartMeta.toolRegistration`)
- Modify: `components/messages/ai-message-parts.tsx:30-38,168` (`auiGroupBy` reads the toolkit)
- Modify: `components/messages/ai-message-part-leaf.tsx:1-40` (`resolvePartMeta` reads the toolkit)
- Delete: `components/tool-ui/make-ai-tool-ui.tsx`
- Test: `components/messages/tests/default-parts.test.ts` (update), `components/tool-ui/tests/tool-rendering.test.tsx` (new)

**Interfaces:**
- Consumes: `useAIToolkit` (Task 1), `AIToolBoundary` and `AIToolLoading` (Task 2), `metadata.toolCallId` (Task 3), `useToolActions`, `claimAutoOpen` and `createScriptedTransport` (Task 4).
- Produces:
  - `GroupByContext = { tools: AIToolkit }`. `AIMessagePartMeta.toolRegistration: AIToolDefinition | null`. `AIToolRegistration` is removed.
  - `defaultMessageGroupBy`: a tool with an entry in `tools` → `null` (message level), otherwise `['group-cot']`. Same rules as today.
  - In `ai-message-parts.tsx`, `auiGroupBy` becomes a `useCallback` over `tools`.
  - Widget slot: `<AIToolBoundary loading={<AIToolLoading />}>` around `render` with `{ args, result, status, toolCallId, toolName, isError, metadata, actions }`.
  - Canvas slot: `<AIToolBoundary loading={<AICanvasTrigger label isLoading />}>` around `trigger ?? AICanvasTrigger` with `{ args, result, status, toolCallId, toolName, label: entry.label ?? toolName, isLoading: status === 'running', openCanvas: () => actions.openCanvas(), actions }`.
  - defaultOpen runs in a `useEffect` of the canvas slot: if `entry.defaultOpen && threadIsRunning && claimAutoOpen(toolCallId)` → `openCanvas({ toolName, toolCallId })`. `threadIsRunning` comes from `useAuiState((s) => s.thread.isRunning)`. It does not look at the part status.

- [ ] **Step 1: Write the failing tests** `components/tool-ui/tests/tool-rendering.test.tsx`. Use `MockRuntimeProvider` with `createScriptedTransport` and `<AIMessages />`.

```tsx
it('renders a widget tool with its props and actions', async () => {
  // snapshot parts: [{ type: 'tool', name: 'ask', args: { q: 'x' }, status: 'complete', metadata: { toolCallId: 'c1' } }]
  // render receives toolCallId 'c1', status 'complete', args.q 'x'
})
it('sends a message from actions.sendMessage', async () => {
  // click inside tool → actions.sendMessage({ text: 'Apply 5% off' }) → user message 'Apply 5% off' visible
})
it('renders the default trigger with the entry label for canvas tools', async () => {
  // entry { mode: 'canvas', label: 'Initiative' } → button 'Open Initiative'
})
it('auto-opens a defaultOpen canvas call during a live run', async () => {
  // waitBeforeLast keeps the run active; canvas.toolCallId === 'c1'
})
it('auto-opens a call that arrives already complete during a live run', async () => { /* status complete in a running run */ })
it('does not auto-open calls loaded from history', async () => {
  // threads.load returns a message with the canvas call → canvas stays closed
})
it('does not reopen a call the user closed', async () => { /* close, emit another snapshot of c1 → closed */ })
it('opens the latest defaultOpen call', async () => { /* c1 then c2 in one run → canvas.toolCallId === 'c2' */ })
it('two calls to the same tool open and render independently', async () => { /* c1 and c2 of 'doc' → two triggers, each opens its own id */ })
it('routes an unknown tool to the CoT step or the fallback, as before', async () => {})
it('regroups a tool when the toolkit gains its entry', async () => {
  // rerender with tools including 'search' → tool leaves group-cot
})
it('passes an empty args object while the call starts', async () => { /* args {} → render gets {} */ })
```

Update `default-parts.test.ts` to build `GroupByContext` as `{ tools: {} }` and `{ tools: { 'hitl-approve': { render: () => null } } }`.

- [ ] **Step 2: Run them and confirm they fail**

Run: `pnpm vitest run packages/shoreline-ai/src/components/tool-ui packages/shoreline-ai/src/components/messages`
Expected: FAIL.

- [ ] **Step 3: Rewrite the renderers, the grouping wiring and `resolvePartMeta` on the toolkit; delete `make-ai-tool-ui.tsx` and its re-exports in `components/tool-ui/index.ts`**

- [ ] **Step 4: Run the tests and confirm they pass**

Run: `pnpm vitest run packages/shoreline-ai`
Expected: PASS. Fix existing tests that imported `toolRegistry`.

- [ ] **Step 5: Commit**

```bash
git commit -am "feat(shoreline-ai)!: render tool calls from the provider toolkit

BREAKING CHANGE: makeAIToolUI, toolRegistry and getToolRegistration are removed. Pass tools to AIProvider instead."
```

---

### Task 6: `AICanvas` reads the live part

**Files:**
- Modify: `components/tool-ui/ai-canvas.tsx`
- Test: `components/tool-ui/tests/ai-canvas.test.tsx`

**Interfaces:**
- Consumes: `CanvasState` (Task 4), `useAIToolkit`, `AIToolBoundary`, `AIToolLoading`, `useToolActions`, `parseMessagePart`.
- Produces: `AICanvas` finds the tool part whose `metadata.toolCallId === canvas.toolCallId` in `useAuiState((s) => s.thread.messages)` (search from the last message). It renders the toolkit entry's `render` inside `AIToolBoundary` with the live `args`, `result`, `status` and `actions`. With no matching part, it uses `canvas.args`, `canvas.result` and `canvas.status ?? 'complete'`. It renders `null` when the canvas is closed or `canvas.toolName` has no entry. The `children` override and the close button stay as they are. `aria-label` uses `entry.label ?? toolName`.

- [ ] **Step 1: Write the failing tests**

```tsx
it('follows the call from running to complete', async () => {
  // defaultOpen canvas call; first snapshot status running, last complete with result
  // canvas body shows 'running', then the result text
})
it('renders stored args when the call is not in the thread', () => {
  // openCanvas({ toolName: 'doc', args: { id: '42' } }) → render gets args.id '42', status 'complete'
})
it('renders nothing for a tool name missing from the toolkit', () => {
  // openCanvas({ toolName: 'missing' }) → no [data-sl-ai-canvas]
})
it('keeps the canvas open when its tool throws and shows the fallback', () => {})
```

- [ ] **Step 2: Run them and confirm they fail**

Run: `pnpm vitest run packages/shoreline-ai/src/components/tool-ui/tests/ai-canvas.test.tsx`
Expected: FAIL.

- [ ] **Step 3: Implement the live lookup and the boundary in `AICanvas`**

- [ ] **Step 4: Run them and confirm they pass**

Run: `pnpm vitest run packages/shoreline-ai/src/components/tool-ui/tests/ai-canvas.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git commit -am "fix(shoreline-ai): render the canvas from the live tool call"
```

---

### Task 7: Public API, docs and stories

**Files:**
- Modify: `index.ts:12-25,195-205,325-341`
- Modify: `tests/public-api-isolation.test.ts` (only if a new public name trips it; the engine list does not change)
- Modify: `docs/TOOL-UI.md` (rewrite), `docs/PROVIDER.md` (`tools`, `onToolError`, canvas reset), `docs/MESSAGES.md:179,395-420,676,712`, `docs/HOOKS.md:271`, `docs/README.md:18`, `docs/SPEC-COMPLIANCE.md` (mark the global registry, the two render paths, the stuck tool status and the `setState` in render as resolved)
- Create: `components/tool-ui/stories/examples.stories.tsx`, `play.stories.tsx`, `show.stories.tsx`

**Interfaces:**
- Consumes: everything above.
- Produces public exports: `defineAIToolkit`; types `AIToolDefinition`, `AIToolkit`, `AIToolActions`, `AICanvasTarget`, `AIToolErrorHandler`. Removed: `makeAIToolUI`, `AIToolRegistration`.

- [ ] **Step 1: Update `index.ts` exports and run the public API test**

Run: `pnpm vitest run packages/shoreline-ai/src/tests/public-api-isolation.test.ts`
Expected: PASS. No engine names in the emitted declarations.

- [ ] **Step 2: Write the stories**
  - **examples:** a chat with a widget tool, a lazy canvas tool with `defaultOpen` beside `<AICanvas />`, and a failing tool. Uses `MockRuntimeProvider` and `createScriptedTransport`.
  - **play:**
    - Click a choice and assert the user message appears.
    - Click a trigger and assert the canvas opens.
    - Close the canvas and assert it stays closed.
  - **show:** a matrix of slot states:
    - widget: loading, running, complete, error fallback;
    - trigger: loading, running, complete;
    - canvas: loading, running, complete.

- [ ] **Step 3: Rewrite the docs**

`TOOL-UI.md` covers `defineAIToolkit`, `<AIProvider tools onToolError>`, the props table with `actions`, lazy tools and the boundary, the canvas rules from the spec's Canvas section, and "build the toolkit once, cache `lazy` per tool name". The words "assistant-ui" and `makeAssistantToolUI` must not appear in docs. The isolation test reads them.

- [ ] **Step 4: Run the full suite and lint**

Run: `pnpm vitest run packages/shoreline-ai && pnpm lint`
Expected: PASS, with no Biome errors.

- [ ] **Step 5: Commit**

```bash
git add packages/shoreline-ai
git commit -m "docs(shoreline-ai): document the provider toolkit and add tool UI stories"
```
