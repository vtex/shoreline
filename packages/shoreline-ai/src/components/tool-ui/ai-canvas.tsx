/**
 * <AICanvas> — container that marks where the active canvas tool UI renders.
 * Positioned freely by the consumer in their layout. It draws no chrome: the
 * tool UI owns its header and its close control (`actions.closeCanvas`).
 */

import { useAuiState } from '@assistant-ui/react'
import type { PartState, ThreadMessage } from '@assistant-ui/react'
import { forwardRef, useMemo, type ReactNode } from 'react'

import type { ToolStatus } from '../../types/public'
import { parseMessagePart } from '../messages/parser'
import { useAIContext } from '../provider/ai-context'
import { AIToolBoundary, AIToolLoading } from './ai-tool-boundary'
import { useToolActions } from './use-tool-actions'
import { useAIToolkit } from './tools-context'

type ToolCallPart = Extract<PartState, { type: 'tool-call' }>

// One object for a target without args, so its identity holds across renders.
const NO_ARGS: Record<string, unknown> = {}

interface LiveCall {
  part: ToolCallPart
  running: boolean
}

/**
 * @status experimental
 * @example
 * <AICanvas />
 */
export interface AICanvasOptions {
  /**
   * Content to render in place of the tool UI of the open call. Rendered
   * only while the canvas is open.
   * @default undefined
   */
  children?: ReactNode
}

/**
 * @status experimental
 * @example
 * const props: AICanvasProps = {}
 */
export type AICanvasProps = AICanvasOptions

/**
 * The region where the tool UI of a canvas tool renders. Place it in your
 * layout, usually beside the thread. It draws no header and no close
 * control: the tool UI brings its own and calls `actions.closeCanvas()`.
 *
 * @status experimental
 * @example
 * <AICanvas />
 */
export const AICanvas = forwardRef<HTMLDivElement, AICanvasProps>(
  function AICanvas(props, ref) {
    const { children } = props
    const { canvas } = useAIContext()
    const { tools } = useAIToolkit()
    const toolCallId = canvas.toolCallId
    // Two cheap selectors: the part keeps its identity until it changes, and
    // the running flag is a boolean, so unrelated thread updates do not render.
    const livePart = useAuiState(
      (state) => findLiveCall(state.thread.messages, toolCallId)?.part
    )
    const liveRunning = useAuiState(
      (state) => findLiveCall(state.thread.messages, toolCallId)?.running
    )
    const parsed = useMemo(() => {
      if (!livePart) return null

      const withStatus = {
        ...livePart,
        status: { type: liveRunning ? 'running' : 'complete' } as const,
      } as PartState
      const part = parseMessagePart(withStatus)

      return part?.type === 'tool' ? part : null
    }, [livePart, liveRunning])

    const toolName = canvas.toolName
    const entry = toolName ? tools[toolName] : undefined
    const args = (parsed?.args ?? canvas.args ?? NO_ARGS) as Record<
      string,
      unknown
    >
    const result = parsed ? parsed.output : canvas.result
    const status: ToolStatus = parsed?.status ?? canvas.status ?? 'complete'
    const actions = useToolActions({
      toolName: toolName ?? '',
      toolCallId: toolCallId ?? '',
      args,
      result,
      status,
    })

    if (!canvas.open || !toolName || !entry) {
      return null
    }

    const Render = entry.render

    const content = children ?? (
      <AIToolBoundary
        // A target opened without a call id still gets its own boundary, so
        // a failure never carries over to the next tool.
        key={toolCallId || `tool-${toolName}`}
        toolName={toolName}
        toolCallId={toolCallId ?? ''}
        args={args}
        status={status}
        loading={<AIToolLoading />}
      >
        <Render
          args={args}
          result={result}
          status={status}
          toolCallId={toolCallId ?? ''}
          toolName={toolName}
          isError={status === 'error'}
          metadata={parsed?.metadata}
          actions={actions}
        />
      </AIToolBoundary>
    )

    return (
      <div
        ref={ref}
        data-sl-ai-canvas=""
        role="complementary"
        aria-label={`Canvas: ${entry.label ?? toolName}`}
      >
        <div data-sl-ai-canvas-body="">{content}</div>
      </div>
    )
  }
)

/**
 * Mirrors the engine's per-part status rule (`toMessagePartStatus` in
 * @assistant-ui/core): a tool call takes the message status only while it has
 * no result, is preliminary, or waits on an interrupt or an approval.
 * Otherwise it is complete, even when the message is still streaming.
 */
function liveToolStatus(part: ToolCallPart, messageIsRunning: boolean) {
  if (!messageIsRunning) return false

  const approval = part.approval

  return (
    part.result === undefined ||
    part.isPreliminary === true ||
    part.interrupt != null ||
    (approval != null &&
      approval.approved === undefined &&
      approval.resolution === undefined)
  )
}

function findLiveCall(
  messages: readonly ThreadMessage[],
  toolCallId: string | null
): LiveCall | null {
  if (!toolCallId) return null

  for (let m = messages.length - 1; m >= 0; m -= 1) {
    const message = messages[m]

    if (message.role !== 'assistant') continue

    for (const part of message.content) {
      if (part.type === 'tool-call' && part.toolCallId === toolCallId) {
        return {
          part: part as ToolCallPart,
          running: liveToolStatus(
            part as ToolCallPart,
            message.status?.type === 'running'
          ),
        }
      }
    }
  }

  return null
}
