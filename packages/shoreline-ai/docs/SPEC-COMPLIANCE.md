# Spec ↔ Implementation Map — `@vtex/shoreline-ai`

> Snapshot of how the four specs in [`vtex/shoreline-specs@feat/shoreline-ai-poc`](https://github.com/vtex/shoreline-specs/tree/feat/shoreline-ai-poc/specs)
> relate to each other and to the code shipped on the `feat/poc-shoreline-ai` branch.
> Reviewed on 2026-08-26. Statuses reflect the spec headers at that date.

## 1. The four specs and how they relate

```
shoreline-ai-assistant-ui-runtime.md   (In Progress)
        │  foundation: types, runtime builder, AIProvider, hooks, tool UI
        ├──────────────► shoreline-ai-thread.md      (Approved)
        │                  AIThread* layout — consumes useAIThread / isOpeningThread
        ├──────────────► shoreline-ai-composer.md    (Draft)
        │                  AIComposer* — consumes ComposerRuntime, AttachmentHandler
        └──────────────► shoreline-ai-messages.md    (Draft)
                           AIMessages* — consumes AIMessagePart types, makeAIToolUI
```

- **Runtime** is the foundation spec. It defines the public data types
  (`AIMessagePart`, `AIMessage`, `AIThreadData`), the `createRuntimeBuilder()` /
  `useRuntime()` pair, `<AIProvider>`, the shared hooks, and the tool UI registry
  (`makeAIToolUI`, `AICanvas`). Every other spec builds on top of it.
- **Thread** provides the layout shell: viewport, empty slot, viewport footer,
  scroll-to-bottom. Its normative tree mounts the other two families:
  `<AIMessages />` inside the viewport and `<AIComposer />` inside the footer.
- **Composer** provides the input surface. It deliberately has **zero app-controlled
  state** (`input` / `setInput` / `onSend` are forbidden) — all state flows through
  the runtime spec's `ComposerRuntime` and `AttachmentHandler`.
- **Messages** provides the rendering surface, including Chain of Thought grouping
  (`defaultMessageGroupBy`), `renderDefaultParts`, markdown, and resource chips.
  Tool parts route through the runtime spec's tool UI registry (widget / canvas /
  CoT step / fallback).

Shared DX patterns mandated across all four specs: flat named `AI*` exports (no dot
namespace), `data-sl-ai-*` DOM hooks, CSS only via `--sl-*` tokens inside
`@layer sl-components`, i18n via `createMessageHook` with `en-US` / `pt-BR`
catalogs, `forwardRef` from `@vtex/shoreline`, and no `@vtex/agentic-ui` imports.

### Package ownership boundary

The runtime spec splits responsibilities between two repos:

| Concern | Package |
|---|---|
| Public types, runtime builder, provider, hooks, tool UI, thread/composer/messages families | `@vtex/shoreline-ai` (public, this repo) |
| VTEX SSE transport, auth, `RawEnvelope` parser, thread CRUD, attachment upload | `@vtex/agentic-ui` (private, `vtex/ai-agents`) |

Rule: nothing with VTEX credentials, BFF URLs, or `RawEnvelope` shapes enters this
repo. Consumers wire the two together with
`createRuntimeBuilder().transport(createVTEXStreamTransport(config))`.

## 2. Spec → code map

| Spec | Main implementation areas | Docs |
|---|---|---|
| Runtime | `src/runtime/` (builder, adapter, bridge), `src/components/provider/`, `src/components/tool-ui/`, `src/components/debug/`, `src/types/`, `src/hooks/` | `RUNTIME.md`, `PROVIDER.md`, `HOOKS.md`, `TOOL-UI.md` |
| Thread | `src/components/thread/`, `src/hooks/use-ai-thread.ts`, `src/styles/components/ai-thread.css` | `THREAD.md` |
| Composer | `src/components/composer/`, `src/hooks/use-ai-composer.ts`, `src/styles/components/ai-composer.css` | `COMPOSER.md` |
| Messages | `src/components/messages/`, `src/hooks/use-ai-message-parts.ts` / `use-ai-reasonings.ts` / `use-ai-resources.ts`, `src/styles/components/ai-messages.css` | `MESSAGES.md` |

## 3. Compliance snapshot (branch `feat/poc-shoreline-ai`)

Overall: the backbone of all four specs is implemented — component families,
naming, styling architecture, i18n, stories trifecta, and docs. The gaps below are
what separates the POC from the spec contracts.

### Cross-cutting deviations (affect all four specs)

1. **`@assistant-ui/react` is a hard dependency pinned to `0.14.5`**, while every
   spec requires it as a peer dependency `>=0.14.0` (`package.json`). Risk:
   duplicated runtime instances (React context identity breaks) when the consumer
   app also installs it. Either the specs or the packaging must change.
2. **The ≥80% coverage gate (NFR) is not configured** — no `coverage` block in
   `vite.config.ts` and no package-level Vitest config.
3. **The "must render under `AIProvider`" invariant is only partially enforced** —
   e.g. `AIThreadEmpty` and message roots check it; `AIComposer` and most thread
   components do not.

### Confirmed bugs

| Bug | Location |
|---|---|
| `var(--sl-bg-muted-1)` does not exist in any token file — scroll-to-bottom hover resolves to nothing | `src/styles/components/ai-thread.css:55` |
| Tool status compared as a string, but Assistant-UI status is an object — `useAITools()` and `makeAIToolUI` render props are stuck at `'running'` | `src/hooks/use-ai-tools.ts`, `src/components/tool-ui/make-ai-tool-ui.tsx` |
| Canvas `defaultOpen` gated on `status === 'running'` and, in one path, calls `setState` during render | `make-ai-tool-ui.tsx` |
| `useAIReasonings()` hardcodes `status: 'complete'`; `useAIStatus()` never emits `idle` / `submitted` / `error` | `src/hooks/use-ai-reasonings.ts`, `src/hooks/use-ai-status.ts` |

### Per-spec status

| Spec | Verdict | Top gaps |
|---|---|---|
| **Runtime** | Most divergent | `useAIThreadList()` / `archiveThread()` missing; resources mapped to native `image`/`file` instead of `data-resource`, so `useAIResources()` returns `[]` on the real transport path; module-global tool registry (the pattern Decision 5 rejected); two parallel tool render paths; adapter, attachment bridge, and status hooks have zero tests; `runtime-run-input.test.ts` re-implements the function it claims to test |
| **Thread** | Most compliant | Broken token (above); `isEmpty === false` untested; US-5 error banner has CSS + docs but no test/story |
| **Composer** | Compliant, test gaps | `accept` prop on `AIComposerAddAttachment` is dead (destructured, never used) but documented as functional; Enter-to-send and send/cancel toggle untested (both flagged as risks by the spec itself); input hand-rolls Shoreline `Textarea` DOM instead of `asChild` |
| **Messages** | API drift | `role` renamed to `messageRole`; leaf components dropped `part` / `streaming` props (spec's Level 2 example does not compile); `defaultMessageGroupBy` not exported and no `groupBy` prop (CoT grouping not extensible); no streaming cursor, no copy button (i18n ids exist but are unused); empty `alt` on resource images; 6 of 9 required Storybook matrices missing |

### Extras implemented beyond the specs (candidates for spec ratification)

- Thread hydration mechanism: `AIProvider.onThreadOpen`, `isOpeningThread`,
  `AIThreadError` (the specs kept timeline fetching in agentic-ui).
- `RuntimeBuilder.threadId(getThreadId)` and `RuntimeRunInput.threadId`.
- Stream debug subsystem (`AIStreamDebugProvider` etc.) — note it exports
  `SSEEventType`, leaking protocol vocabulary into a backend-agnostic package.
- `AIMessageReasoningHeader`, `AIMessageResourceImage` / `AIMessageResourceFile`,
  `parseMessagePart`, part-index resolution with `toolCallId` fallback.
- Shared `src/test-utils/` (mock runtime provider, mock stream transport).

## 4. Recommended sequence before leaving POC

1. Decide dependency vs. peer for `@assistant-ui/react` and align spec ↔ code.
2. Fix the status bugs (`useAITools` / `useAIStatus` / `useAIReasonings`) and the
   `--sl-bg-muted-1` token.
3. Resolve `data-resource` vs. `image`/`file` mapping — today `useAIResources()`
   is inert on the real path.
4. Configure the coverage gate and cover the spec-flagged risk flows
   (Enter-to-send, tool routing, canvas `defaultOpen`).
5. Update the Draft specs to ratify the extras that are staying
   (`onThreadOpen`, stream debug, `builder.threadId()`).
