# Shoreline AI — per-provider toolkit for tool UIs

Status: draft for approval · Date: 2026-12-10 · Package: `@vtex/shoreline-ai`

## Intent

Shoreline AI needs a tool UI API that a host app such as the AI Workspace (AIW)
can feed from its own app toolkits, without the apps knowing which chat
library renders them. The target is the AIW chat at `/aiw/chat/[id]` moving
from `@vtex/agentic-ui` to Shoreline AI with the same behavior it has today.

Today's API cannot carry that:

- `makeAIToolUI` writes to a module-level `Map` (`toolRegistry`), the pattern
  the runtime spec's Decision 5 rejected (`docs/SPEC-COMPLIANCE.md`). Two
  providers on one page share it, and tests leak through it.
- There are two render paths: `makeAIToolUI` registers through
  `makeAssistantToolUI` (deprecated in `@assistant-ui/react` 0.15), while
  `AIMessageParts` renders tools through its own lookup in
  `components/messages/default-parts.tsx`.
- A tool UI receives only `args`, `result`, `status`, `toolCallId`,
  `toolName`, `isError` and `metadata`. To send a message or open the canvas
  it must reach for `useAIThread()` / `useAIContext()` itself.
- The canvas stores a snapshot of `args`/`result`/`status` taken when it
  opened, so a canvas opened by `defaultOpen` while the tool runs never sees
  the final result.
- A tool UI that throws, or a lazy one that suspends, takes the thread down
  with it.

## Goals

1. Tools are declared as a **toolkit**: a map keyed by tool name, passed to
   `<AIProvider tools={...}>`, scoped to that provider. This is the shape
   assistant-ui recommends (`defineToolkit` + `Tools({ toolkit })`), applied to
   Shoreline AI's own registry.
2. One render path for tool calls: message, chain-of-thought grouping and
   `AICanvas` all read the provider's toolkit.
3. Tool UIs receive their actions in props: `sendMessage`, `openCanvas`,
   `closeCanvas`. A tool UI written against these props runs in any host.
4. `render` and `trigger` accept any React component, including `React.lazy`.
   Shoreline AI wraps every tool UI in a `Suspense` boundary and an error
   boundary, so one tool loading or failing affects only its own slot.
5. The canvas shows the live state of the tool call it was opened for.
6. AIW can map its `ToolkitItem[]` (`platform/tools`) onto this toolkit in a
   small host adapter, with code loaded only when a tool appears.

## Non-goals

- **Returning a result to a paused run** (`respond`, assistant-ui's
  `addResult` / `respondToApproval`). The AIW agent backend cannot resume a
  run from a tool result; approvals stay as `sendMessage`.
- Tools that execute in the browser (`execute`) or tool definitions sent to
  the model. All AIW tools execute on the backend.
- A built-in lazy option (`load`) or preloading. Lazy loading is the host's
  job through `React.lazy`; revisit only if a real case appears.
- A `useAIToolCall()` hook. Props are the contract; add a hook later if deep
  component trees need it.

## Anti-goals

- Any module-level registry, or any registration that outlives its provider.
- Using deprecated assistant-ui APIs (`makeAssistantToolUI`,
  `useAssistantToolUI`, `makeAssistantTool`, `useAssistantTool`).
- Exposing assistant-ui types in the public tool API. `@assistant-ui/react`
  may become a peer dependency, and its tool API changed recently.

## Constraints

- `@assistant-ui/react` 0.15.32 as installed today.
- Repo constitution and `AGENTS.md`: `<Name>Options` + `<Name>Props` pairs,
  JSDoc with `@status experimental`, `@example`, per-prop `@default`;
  `forwardRef` on components; only `--sl-*` tokens in `@layer sl-components`;
  Biome; ≥80% line coverage; English in code and docs.
- Shoreline components and semantic tokens only; no heavy new dependencies.
- The package is in beta (`0.1.0-beta.4`); breaking the experimental tool API
  is acceptable, with a changelog note.

## Approaches considered

**A. Own registry per provider (chosen).** `AIProvider` takes the toolkit and
puts it in context. `default-parts`, the grouping and `AICanvas` read it from
there. `makeAIToolUI` and the `makeAssistantToolUI` call go away. Follows
assistant-ui's recommended shape (named map, on the provider, `render` on the
entry) while keeping the public API independent of its mechanism. Costs: no
free access to assistant-ui's browser tools or model context, which AIW does
not use.

**B. Delegate to assistant-ui's `Tools({ toolkit })`.** `AIProvider` converts
the toolkit to an assistant-ui toolkit and messages use the renderer
assistant-ui resolves (`part.toolUI`). Rejected: Shoreline AI still needs its
own registry for `mode`, the canvas component and grouping, which assistant-ui
has no notion of, so there would be two registries kept in sync, and the
public API would track an upstream API that just changed. A can feed `Tools()`
later if browser tools are ever needed.

**C. Keep `makeAIToolUI`, move its `Map` into context.** Rejected: still a
component per tool that must be mounted to register, still two render paths,
and the mounting forces every tool's code to load.

## Design

### Public API

```ts
/** One tool UI. Keys of the toolkit are tool names from the backend. */
interface AIToolDefinition<TArgs = unknown, TResult = unknown> {
  /** @default 'widget' */
  mode?: AIToolRenderMode                // 'widget' | 'canvas'
  /** Human-readable name, used by the default trigger. @default the tool name */
  label?: string
  render: ComponentType<AIToolUIRenderProps<TArgs, TResult>>
  /** Canvas mode only. @default built-in AICanvasTrigger */
  trigger?: ComponentType<AIToolUITriggerProps<TArgs, TResult>>
  /** Canvas mode only. @default false */
  defaultOpen?: boolean
}

type AIToolkit = Record<string, AIToolDefinition<any, any>>

/** Identity helper that keeps entry types checked. */
function defineAIToolkit<T extends AIToolkit>(toolkit: T): T

// AIProvider
interface AIProviderOptions {
  // ...existing options
  /**
   * Tool UIs keyed by tool name. Keep the object stable (module scope or
   * `useMemo`).
   * @default undefined
   */
  tools?: AIToolkit
  /**
   * Called when a tool UI throws or fails to load. The slot shows
   * `AIToolFallback` in its place.
   * @default undefined
   */
  onToolError?: (error: unknown, info: { toolName: string; toolCallId: string }) => void
}
```

Render and trigger props gain `actions`:

```ts
interface AIToolActions {
  /** Same as `useAIThread().sendMessage`. */
  sendMessage: (input: AIMessageInput) => void
  /** Opens the canvas. Without `target`, opens this tool call. */
  openCanvas: (target?: AICanvasTarget) => void
  closeCanvas: () => void
}

interface AIToolUIRenderProps<TArgs, TResult> {
  args: TArgs
  result?: TResult
  status: ToolStatus
  toolCallId: string
  toolName: string
  isError: boolean
  metadata?: Record<string, unknown>
  actions: AIToolActions                 // new
}

interface AIToolUITriggerProps<TArgs, TResult> {
  args: TArgs
  result?: TResult
  status: ToolStatus
  toolCallId: string                     // new
  toolName: string
  label: string                          // new
  isLoading: boolean
  openCanvas: () => void
  actions: AIToolActions                 // new
}
```

Usage:

```tsx
const tools = defineAIToolkit({
  display_initiative_document: {
    mode: 'canvas',
    label: 'Initiative',
    defaultOpen: true,
    render: lazy(() => import('./initiative-document')),
  },
  ask_user_choice: { render: AskUserChoice },
})

<AIProvider runtime={runtime} tools={tools}>
  <AIThread />
  <AICanvas />
</AIProvider>
```

### Canvas

- Canvas state keeps only what identifies the call:
  `{ open, toolCallId, toolName, args?, result?, status? }`. The optional
  fields are used only when the canvas is opened for a call that is not in the
  thread (for example, from a URL in the host).
- `AICanvas` resolves the live tool part by `toolCallId` from the thread
  messages and renders it with the toolkit entry's `render`, so it follows
  the call from `running` to `complete`. When no part matches, it uses the
  stored fields.
- `AICanvasTarget = { toolName: string; toolCallId?: string; args?: unknown;
  result?: unknown; status?: ToolStatus }`. `useAIContext().openCanvas`
  takes the same type. The current `component` field is renamed to `toolName`
  (breaking, experimental API).
- `defaultOpen` *(decided while writing the doc)*: the provider opens the canvas once
  per `toolCallId`, the first time the call appears **during an active run**,
  whatever its status (a fast tool can appear already `complete`). "Active
  run" comes from the runtime's run state, not from the part status. Calls
  that arrive through `threads.load` (history) never auto-open. A call the
  user closed is not reopened. When several `defaultOpen` calls appear, the
  latest one wins and replaces an open canvas. The open happens in an
  effect, never during render.
- Thread change *(decided while writing the doc)*: `openThread` / `startThread` close the
  canvas and clear the set of auto-opened ids.

### Tool call id

The canvas, `defaultOpen` and the error-boundary reset all key on
`toolCallId`. The AIW protocol always sets it (`metadata.toolCallId`, from
the event's `callId`, in `platform/protocols/vtex-ui/src/tool-part.ts`, for
live runs and history alike). *(Decided while writing the doc:)* Shoreline AI keeps reading
`metadata.toolCallId` and replaces today's two different fallbacks
(`part.name` in `default-parts.tsx`, `tool-${name}-${index}` in the bridge)
with one shared helper that uses the bridge's id. The public `AIToolPart`
type does not change.

### Rendering

- `AIProvider` puts the toolkit in an internal context. `default-parts.tsx`,
  `defaultMessageGroupBy` (via `GroupByContext`) and `AICanvas` read it from
  there. `AIMessagePartMeta.toolRegistration` is filled from the same source.
- Grouping is unchanged: a tool in the toolkit renders at message level, an
  unknown tool goes to the chain-of-thought group (`AIReasoningToolStep`) or
  to `AIToolFallback`, as today.
- Every tool UI slot (widget render, trigger, canvas body) goes through one
  internal boundary component:
  - `Suspense` with a fallback per slot: the default trigger in loading state
    for triggers, a compact loading state for widgets and the canvas body.
  - An error boundary that renders `AIToolFallback` with status `error`, calls
    `onToolError`, and resets when `toolCallId` changes.
- `actions` is built once per call from `useAIThread().sendMessage` and the
  provider's canvas handlers.
- Toolkit identity *(decided while writing the doc)*: context and memoization key on the
  toolkit object. A new toolkit is supported: parts regroup (for example, a
  tool moves from the CoT group to message level when its entry arrives).
  A new `lazy()` per entry remounts that tool's slot, so the docs tell hosts
  to build the toolkit once and cache `lazy` per tool name.

### Removed

- `makeAIToolUI`, `toolRegistry`, `getToolRegistration` and the
  `makeAssistantToolUI` import. `AIToolRegistration` is replaced by
  `AIToolDefinition`.
- `AICanvas`, `AICanvasTrigger` and `AIToolFallback` stay, with the props
  above.

### Host adapter (AIW, illustrative, outside this repo)

```ts
function toAIToolkit(items: ToolkitItem[]): AIToolkit {
  const toolkit: AIToolkit = {}
  for (const item of items) {
    const load = once(item.component)        // one import for render + trigger
    toolkit[item.tool] = {
      mode: item.mode === 'inline' ? 'widget' : 'canvas',
      label: item.label,
      defaultOpen: item.defaultOpen,
      render: lazy(() => load().then((m) => ({ default: adaptProps(m.default) }))),
      trigger: lazy(() => load().then((m) => ({ default: m.Trigger ?? DefaultTrigger }))),
    }
  }
  return toolkit
}
```

Each tool's code loads only when a call to it appears. AIW tool components
then move from agentic-ui hooks to `props.actions`, one tool at a time.

AIW's `ToolMode` is only `inline | canvas`, so the two Shoreline modes cover
it. Besides `data`/`isLoading`/`id` and the actions above, AIW tools read the
run status (`useStatus`, 8 uses) and the thread id (`useThreadId`, 10 uses)
from agentic-ui. Shoreline AI already exposes both (`useAIStatus`,
`useAIContext().threadId`). The AIW adapter passes them through its own
neutral contract, so they do not go into `AIToolUIRenderProps`. Dependency:
`useAIStatus()` must emit `idle` (a known bug in `SPEC-COMPLIANCE.md`)
before tools that disable buttons during a run can rely on it.

## Testing and docs

- Unit tests: toolkit isolation between two providers; routing (widget,
  canvas, unknown → CoT / fallback); `actions` call the thread and canvas;
  a lazy tool shows its loading slot and then renders; a throwing tool shows
  `AIToolFallback`, calls `onToolError`, and leaves sibling parts rendered;
  `defaultOpen` opens once, not after close, not for history; the canvas
  updates from `running` to `complete`.
- Stories: examples, play and show stories for a widget tool, a canvas tool
  with trigger, a lazy tool and a failing tool.
- Docs: rewrite `docs/TOOL-UI.md`; update `PROVIDER.md`, `HOOKS.md`,
  `MESSAGES.md`; mark the registry items resolved in `SPEC-COMPLIANCE.md`.

## Left to the builder

- File layout under `src/components/tool-ui/`, internal component names.
- The exact loading visuals, using Shoreline components and `--sl-*` tokens.
- How `actions` is memoized.
