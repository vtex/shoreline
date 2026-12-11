# Tool UI guide

> **Status:** experimental

Render a tool call as your own React component. You describe the tool UIs in a toolkit and pass it to `<AIProvider>`. Requires `<AIProvider>` — see [PROVIDER.md](./PROVIDER.md).

## `defineAIToolkit`

A toolkit maps a tool name from your backend to how its calls render. `defineAIToolkit` types the object and returns it unchanged.

```tsx
import {
  AIProvider,
  defineAIToolkit,
  type AIToolUIRenderProps,
} from '@vtex/shoreline-ai'

function CheckStock(props: AIToolUIRenderProps<{ sku: string }, { units: number }>) {
  const { args, result, status } = props

  return (
    <p>
      Stock of {args.sku}:{' '}
      {status === 'complete' ? `${result?.units} units` : 'checking...'}
    </p>
  )
}

// Build the toolkit once, outside the component.
const tools = defineAIToolkit({
  check_stock: { render: CheckStock },
})

<AIProvider runtime={runtime} tools={tools} onToolError={(error, info) => log(info.toolName, error)}>
  {children}
</AIProvider>
```

There is no global registry. The toolkit lives and ends with its provider, so two providers can render the same tool name differently.

| Option | Default | Purpose |
|--------|---------|---------|
| `render` | required | Component that renders the tool call |
| `mode` | `'widget'` | `'widget'` renders inside the message. `'canvas'` shows a trigger in the message and the component in `<AICanvas>` |
| `label` | `undefined` | Text of the default canvas trigger. Falls back to the tool name |
| `trigger` | Built-in | Canvas mode: your own in-message control |
| `defaultOpen` | `false` | Canvas mode: open the canvas when the call appears, see [Canvas rules](#canvas-rules) |

`<AIProvider>` takes two props for tools:

| Prop | Default | Purpose |
|------|---------|---------|
| `tools` | `undefined` | The toolkit. Keep the reference stable |
| `onToolError` | `undefined` | `(error, { toolName, toolCallId })`. Called when a tool UI throws while it renders |

A tool that is in the toolkit renders at message level. A tool that is not in it goes to the reasoning steps or to `AIToolFallback`, see [MESSAGES.md](./MESSAGES.md).

## Props of a tool UI

`render` receives `AIToolUIRenderProps<TArgs, TResult>`:

| Prop | Description |
|------|-------------|
| `args` | Arguments of the call |
| `result` | Result of the tool. Not set until the tool ends |
| `status` | `'running'`, `'complete'` or `'error'` |
| `toolName` | Name of the tool |
| `toolCallId` | Id of the call |
| `isError` | `true` when `status` is `'error'` |
| `metadata` | Extra data sent with the call |
| `actions` | What the UI can do, see below |

`trigger` receives `AIToolUITriggerProps`: `args`, `result`, `status`, `toolName`, `toolCallId`, `label`, `isLoading`, `openCanvas()` and `actions`.

### `actions`

| Action | Purpose |
|--------|---------|
| `sendMessage(input)` | Sends a message to the thread, as if the user typed it |
| `openCanvas(target?)` | Opens the canvas. Without a target it shows the current call. A target is `{ toolName, toolCallId?, args?, result?, status? }` |
| `closeCanvas()` | Closes the canvas |

```tsx
function Choice({ args, actions }: AIToolUIRenderProps<{ options: string[] }>) {
  return (
    <>
      {(args.options ?? []).map((option) => (
        <button key={option} onClick={() => actions.sendMessage({ text: option })}>
          {option}
        </button>
      ))}
    </>
  )
}
```

While a call starts, its args can still be empty or partial, so read them defensively (`args.options ?? []`).

The result of a tool comes from your backend. A tool UI does not answer the tool: to give the model the user's choice, send a message.

## Lazy tools and the boundary

Every slot of a tool UI (widget, trigger and canvas body) is wrapped in a boundary, so one slow or broken tool never breaks the message list.

- **Loading.** `render` and `trigger` can be `React.lazy` components. While the code loads, the widget and the canvas body show a small spinner and the trigger shows the default trigger in its loading state. The spinner label is `toolLoading` in the messages catalog, see [MESSAGES.md](./MESSAGES.md).
- **Errors.** If a tool UI throws, the slot shows `AIToolFallback` with status `error` and a generic message (`toolError` in the messages catalog); the rest of the chat stays. The error itself goes to `onToolError`, once per failure: a tool that keeps throwing while its args stream is reported once, and a tool that recovers and fails again is reported again.
- **Recovery.** The slot tries the tool again when its `args` or `status` change, so a tool that throws on the first streaming frame renders once the args it needs arrive. It also resets when the `toolCallId` changes.

```tsx
import { lazy } from 'react'

const Chart = lazy(() => import('./chart'))

const tools = defineAIToolkit({
  chart: { mode: 'canvas', label: 'Open chart', render: Chart },
})
```

Build the toolkit once and create each `lazy` once per tool name, at module level. A new `lazy()` on every render remounts that tool's slot and loses its state. A new toolkit object is supported (parts regroup), but it should be the exception.

## `<AICanvas>`

```tsx
<AICanvas />
```

Place it in your layout, beside the thread. It renders the tool call named by `useAIContext().canvas`.

`AICanvas` is only a container: it marks where the tool UI renders and draws no header or close button. Your tool UI owns its header, and closes the canvas with `actions.closeCanvas()`:

```tsx
render: ({ args, actions }) => (
  <>
    <header>
      <h3>{args.title}</h3>
      <IconButton label="Close" onClick={actions.closeCanvas}>
        <IconXSmall />
      </IconButton>
    </header>
    {/* tool body */}
  </>
)
```

### Canvas rules

- **Live call.** The canvas looks the call up by `toolCallId` in the thread, so it follows the call from `running` to `complete`.
- **Call not in the thread.** If you open the canvas for a call the thread does not have, for example from a URL, it uses the `args`, `result` and `status` of the target you passed. The status defaults to `'complete'`.
- **Unknown tool.** A target whose `toolName` is not in the toolkit renders nothing.
- **`defaultOpen`.** The decision is made once, when the call first appears:
  - it opens only while a run is active;
  - a call loaded from history never opens;
  - a call you closed is not reopened;
  - when several calls appear, the latest one wins and replaces the open canvas.
- **Thread change.** Switching or starting a thread closes the canvas.

```tsx
const { canvas, openCanvas, closeCanvas } = useAIContext()

openCanvas({ toolName: 'chart', toolCallId: 'call_1' })
```

Canvas state is `{ open, toolCallId, toolName, args?, result?, status? }`.

## `<AICanvasTrigger>` / `<AIToolFallback>`

- **Trigger**: the default open button for canvas tools. Use it inside your own `trigger`.
- **Fallback**: the presentational UI for a tool that failed or has no UI. The boundary uses it for you.

## Migrating from `makeAIToolUI`

The toolkit replaces the registration API. What changed:

- **Removed:** `makeAIToolUI`, `getToolRegistration`, `toolRegistry` and the `AIToolRegistration` type. Describe each tool in a toolkit with `defineAIToolkit` and pass it to `<AIProvider tools={tools}>` instead of mounting a registration component.
- **`GroupByContext.toolRegistry` is now `GroupByContext.tools`:** the toolkit of the provider, keyed by tool name.
- **`AIMessagePartMeta.toolRegistration` is now `AIToolDefinition | null`:** the toolkit entry of the tool part, or `null` for a tool that is not in the toolkit.
- **`render` and `trigger` props gain a required `actions`:** `AIToolUIRenderProps` and `AIToolUITriggerProps` now carry `actions` (`sendMessage`, `openCanvas`, `closeCanvas`). Code that builds these props by hand must pass it.
- **`useAIContext().openCanvas` takes a target:** `{ toolName, toolCallId?, args?, result?, status? }`, instead of a canvas state with `component`.
- **`canvas.component` is now `canvas.toolName`:** the canvas state names the tool, and `<AICanvas>` looks it up in the toolkit.

```tsx
// Before
const CheckStockUI = makeAIToolUI({ component: 'check_stock', render: CheckStock })

<AIProvider runtime={runtime}>
  <CheckStockUI />
  {children}
</AIProvider>

// After
const tools = defineAIToolkit({ check_stock: { render: CheckStock } })

<AIProvider runtime={runtime} tools={tools}>
  {children}
</AIProvider>
```
- **`<AICanvas>` has no header:** it no longer draws the header with the close button (`data-sl-ai-canvas-header`, `data-sl-ai-canvas-close`). Render your own header in the tool UI and call `actions.closeCanvas()`.
