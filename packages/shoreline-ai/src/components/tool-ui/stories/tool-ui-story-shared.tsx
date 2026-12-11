import { Button, IconButton, IconXSmall, LocaleProvider } from '@vtex/shoreline'
import { lazy, useEffect, useRef, type ReactNode } from 'react'

import { useAIThread } from '../../../hooks/use-ai-thread'
import type { StreamTransport } from '../../../runtime/types'
import { MockRuntimeProvider } from '../../../test-utils'
import type {
  AICanvasTarget,
  AIMessage,
  AIToolUIRenderProps,
} from '../../../types/public'
import { useAIContext } from '../../provider/ai-context'
import { AICanvas } from '../ai-canvas'
import { defineAIToolkit } from '../toolkit'

export const createdAt = '2026-05-20T12:00:00.000Z'

type Choice = { question: string; options: string[] }
type Report = { title: string }

function ChoiceWidget(props: AIToolUIRenderProps<Choice>) {
  const { args, actions, status } = props

  return (
    <div
      data-tool-status={status}
      style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}
    >
      {args.options?.map((option) => (
        <Button
          key={option}
          variant="secondary"
          onClick={() => actions.sendMessage({ text: option })}
        >
          {option}
        </Button>
      ))}
    </div>
  )
}

function ReportCanvas(props: AIToolUIRenderProps<Report, { rows: number }>) {
  const { args, result, status, actions } = props

  // The canvas is only a container: the tool UI draws its own header.
  return (
    <div>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: 8,
        }}
      >
        <h3 style={{ margin: 0 }}>{args.title}</h3>
        <IconButton
          label="Close canvas"
          variant="tertiary"
          onClick={actions.closeCanvas}
        >
          <IconXSmall />
        </IconButton>
      </div>
      <p style={{ padding: '0 16px' }}>
        {status === 'running'
          ? 'Building the report…'
          : `${result?.rows ?? 0} rows`}
      </p>
    </div>
  )
}

function BrokenWidget(): never {
  throw new Error('The tool could not render')
}

// A lazy tool that never resolves keeps the loading state on screen.
const NeverLoads = lazy(() => new Promise<never>(() => {}))

// A lazy tool that resolves after a short delay, as a code-split tool would.
const LazyReport = lazy(
  () =>
    new Promise<{ default: typeof ReportCanvas }>((resolve) => {
      setTimeout(() => resolve({ default: ReportCanvas }), 400)
    })
)

/** Built once: a toolkit created in render would remount tool UIs. */
export const storyToolkit = defineAIToolkit({
  pick_option: { render: ChoiceWidget },
  report: {
    mode: 'canvas',
    label: 'Open report',
    render: LazyReport,
    defaultOpen: true,
  },
  report_history: {
    mode: 'canvas',
    label: 'Open report',
    render: ReportCanvas,
  },
  broken: { render: BrokenWidget },
  never_widget: { render: NeverLoads },
  never_trigger: {
    mode: 'canvas',
    label: 'Open report',
    render: ReportCanvas,
    trigger: NeverLoads,
  },
  never_canvas: { mode: 'canvas', label: 'Open report', render: NeverLoads },
})

export function toolPart(
  name: string,
  toolCallId: string,
  status: 'running' | 'complete' | 'error',
  args: Record<string, unknown>,
  output?: unknown
) {
  return {
    type: 'tool' as const,
    name,
    args,
    status,
    output,
    metadata: { toolCallId },
  }
}

export function assistantMessage(
  id: string,
  parts: AIMessage['parts']
): AIMessage {
  return { id, role: 'assistant', createdAt, parts }
}

export function ToolStoryDecorator(props: {
  transport?: StreamTransport
  children: ReactNode
}) {
  const { transport, children } = props

  return (
    <LocaleProvider locale="en-US">
      <MockRuntimeProvider transport={transport} tools={storyToolkit}>
        <div
          style={{
            height: 'calc(100vh - 2rem)',
            minHeight: 480,
            display: 'flex',
          }}
        >
          {children}
        </div>
      </MockRuntimeProvider>
    </LocaleProvider>
  )
}

/** Opens the canvas on mount, as an app does from a button or a route. */
export function OpenCanvasOnMount(props: { target: AICanvasTarget }) {
  const { openCanvas } = useAIContext()
  const { target } = props

  useEffect(() => {
    openCanvas(target)
  }, [openCanvas, target])

  return null
}

/** Sends a message to start a run, so a play function needs no composer. */
export function AskButton(props: { text: string }) {
  const { sendMessage } = useAIThread()

  return <Button onClick={() => sendMessage({ text: props.text })}>Ask</Button>
}

/** Sends a message once on mount, so a show story can sit in a live run. */
export function SendOnMount(props: { text: string }) {
  const { sendMessage } = useAIThread()
  const sent = useRef(false)

  useEffect(() => {
    if (sent.current) return

    sent.current = true
    sendMessage({ text: props.text })
  }, [sendMessage, props.text])

  return null
}

export function CanvasBeside(props: { children: ReactNode }) {
  return (
    <>
      <div style={{ flex: 1, minWidth: 0 }}>{props.children}</div>
      <AICanvas />
    </>
  )
}
