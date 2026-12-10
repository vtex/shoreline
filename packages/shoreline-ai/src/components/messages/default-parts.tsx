import { useAuiState } from '@assistant-ui/react'
import { createElement, useEffect, useRef } from 'react'

import type { AIMessagePart } from '../../types/public'
import { useAIContextInternal } from '../provider/ai-context'
import { AICanvasTrigger } from '../tool-ui/ai-canvas-trigger'
import { AIToolBoundary, AIToolLoading } from '../tool-ui/ai-tool-boundary'
import { AIToolFallback } from '../tool-ui/ai-tool-fallback'
import type { AIToolDefinition } from '../tool-ui/toolkit'
import { useToolActions } from '../tool-ui/use-tool-actions'
import { AIReasoningText } from '../reasoning/ai-reasoning-text'
import { AIReasoningToolStep } from '../reasoning/ai-reasoning-tool-step'
import { AIMessageResource } from './ai-message-resource'
import { AIMessageResources } from './ai-message-resources'
import { AIMessageText } from './ai-message-text'
import type {
  AIMessageGroupKey,
  AIMessagePartMeta,
  GroupByContext,
  RenderDefaultPartsOptions,
} from './types'

type ToolPart = Extract<AIMessagePart, { type: 'tool' }>

/**
 * Default grouping: reasoning and tools without a toolkit entry belong to the
 * CoT group.
 */
export function defaultMessageGroupBy(
  part: AIMessagePart,
  ctx: GroupByContext
): AIMessageGroupKey[] | null {
  if (part.type === 'reasoning') {
    return ['group-cot']
  }

  if (part.type === 'tool') {
    const registration = ctx.tools[part.name]

    if (!registration) {
      return ['group-cot']
    }

    return null
  }

  return null
}

function toolCallIdOf(part: ToolPart) {
  return (part.metadata?.toolCallId as string | undefined) ?? part.name
}

function CanvasToolRenderer(props: {
  part: ToolPart
  entry: AIToolDefinition
}) {
  const { part, entry } = props
  const { claimAutoOpen, openCanvas } = useAIContextInternal()
  const threadIsRunning = useAuiState((state) => state.thread.isRunning)
  const toolCallId = toolCallIdOf(part)
  const args = part.args ?? {}
  const label = entry.label ?? part.name
  const isLoading = part.status === 'running'
  const actions = useToolActions({
    toolName: part.name,
    toolCallId,
    args,
    result: part.output,
    status: part.status,
  })
  const defaultOpen = entry.defaultOpen === true

  // Eligibility is decided once, when the call first appears: only a call
  // that shows up during a live run opens. Later run changes never re-decide.
  const decided = useRef(false)

  useEffect(() => {
    if (decided.current) return

    decided.current = true

    if (claimAutoOpen(toolCallId) && defaultOpen && threadIsRunning) {
      openCanvas({ toolName: part.name, toolCallId })
    }
  })

  return (
    <AIToolBoundary
      toolName={part.name}
      toolCallId={toolCallId}
      args={args}
      loading={<AICanvasTrigger label={label} isLoading />}
    >
      {entry.trigger ? (
        createElement(entry.trigger, {
          args,
          result: part.output,
          status: part.status,
          toolName: part.name,
          toolCallId,
          label,
          isLoading,
          openCanvas: () => actions.openCanvas(),
          actions,
        })
      ) : (
        <AICanvasTrigger
          label={label}
          isLoading={isLoading}
          onClick={() => actions.openCanvas()}
        />
      )}
    </AIToolBoundary>
  )
}

function WidgetToolRenderer(props: {
  part: ToolPart
  entry: AIToolDefinition
}) {
  const { part, entry } = props
  const toolCallId = toolCallIdOf(part)
  const args = part.args ?? {}
  const actions = useToolActions({
    toolName: part.name,
    toolCallId,
    args,
    result: part.output,
    status: part.status,
  })

  return (
    <AIToolBoundary
      toolName={part.name}
      toolCallId={toolCallId}
      args={args}
      loading={<AIToolLoading />}
    >
      {createElement(entry.render, {
        args,
        result: part.output,
        status: part.status,
        toolCallId,
        toolName: part.name,
        isError: part.status === 'error',
        metadata: part.metadata,
        actions,
      })}
    </AIToolBoundary>
  )
}

/**
 * Built-in renderer for message parts, including toolkit lookup.
 */
export function renderDefaultParts(
  part: AIMessagePart,
  meta: AIMessagePartMeta,
  options: RenderDefaultPartsOptions = {}
): React.ReactNode {
  const showReasoningTools = options.showReasoningTools ?? true

  if (part.type === 'text') {
    return <AIMessageText key={meta.index} />
  }

  if (part.type === 'reasoning' && meta.placement === 'cot') {
    return <AIReasoningText key={meta.index} />
  }

  if (part.type === 'resource') {
    return (
      <AIMessageResources key={meta.index}>
        <AIMessageResource />
      </AIMessageResources>
    )
  }

  if (part.type === 'tool') {
    const registration = meta.toolRegistration

    if (registration && registration.mode !== 'canvas') {
      return (
        <WidgetToolRenderer part={part} entry={registration} key={meta.index} />
      )
    }

    if (registration?.mode === 'canvas') {
      return (
        <CanvasToolRenderer part={part} entry={registration} key={meta.index} />
      )
    }

    if (meta.placement === 'cot') {
      if (!showReasoningTools) {
        return null
      }

      return <AIReasoningToolStep part={part} key={meta.index} />
    }

    return (
      <AIToolFallback
        key={meta.index}
        toolName={part.name}
        args={part.args}
        output={part.output}
        status={part.status}
      />
    )
  }

  return null
}
