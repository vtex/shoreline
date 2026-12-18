import { MessagePrimitive, useAuiState } from '@assistant-ui/react'
import type { EnrichedPartState, PartState } from '@assistant-ui/react'
import { useCallback, useState, type ReactNode } from 'react'
import { forwardRef } from '@vtex/shoreline'

import { AIMessagePartLeaf } from './ai-message-part-leaf'
import { AIMessagePartPlacementProvider } from './ai-message-part-placement-context'
import { AIReasoning } from '../reasoning/ai-reasoning'
import { useAIToolkit } from '../tool-ui/tools-context'
import { defaultMessageGroupBy } from './default-parts'
import { parseMessagePart } from './parser'
import { ReasoningGroupProvider } from '../reasoning/reasoning-group-context'
import type { AIReasoningStatus } from '../reasoning/types'
import type { AIMessagePartsProps } from './types'

type GroupPartLike = { status?: { type?: string }; timing?: unknown }

export function getGroupStatus(part: GroupPartLike): AIReasoningStatus {
  return part.status?.type === 'running' ? 'running' : 'complete'
}

/** Reads the group duration (ms) defensively; undefined unless a finite number >= 0. */
export function getGroupDuration(part: GroupPartLike): number | undefined {
  const { timing } = part

  return typeof timing === 'number' && Number.isFinite(timing) && timing >= 0
    ? timing
    : undefined
}

const defaultReasoning = <AIReasoning />

type HandOff = {
  /** When the message started running, in epoch ms. */
  startedAt: number | undefined
  /** Whether the pending header was shown. */
  pendingShown: boolean
  /** Whether the first reasoning group took over from the pending header. */
  continued: boolean | undefined
}

const initialHandOff: HandOff = {
  startedAt: undefined,
  pendingShown: false,
  continued: undefined,
}

/**
 * The reasoning group that took the place of the pending header. It keeps
 * counting from the message start. When it arrives already complete and the
 * runtime gives no duration, it uses the time counted until it arrived, so
 * the label keeps the time the pending header was showing.
 */
function ContinuedReasoningGroup(props: {
  status: AIReasoningStatus
  duration: number | undefined
  startedAt: number
  parts: ReactNode
  children: ReactNode
}) {
  const { status, duration, startedAt, parts, children } = props
  const [countedDuration] = useState(() =>
    status === 'complete' ? Math.max(0, Date.now() - startedAt) : undefined
  )

  return (
    <ReasoningGroupProvider
      status={status}
      duration={duration ?? countedDuration}
      startedAt={startedAt}
      continued
      parts={parts}
    >
      {children}
    </ReasoningGroupProvider>
  )
}

/**
 * Iterates message parts with grouping and optional per-part overrides.
 * Reasoning groups render through the `reasoning` template; while the message
 * runs and has no text, reasoning or tool call yet, the template renders once
 * as a running header.
 *
 * @status experimental
 */
export const AIMessageParts = forwardRef<HTMLDivElement, AIMessagePartsProps>(
  function AIMessageParts(props, ref) {
    const {
      showReasoningTools = true,
      children: customPartRenderer,
      reasoning = defaultReasoning,
      ...divProps
    } = props

    const { tools } = useAIToolkit()
    const auiGroupBy = useCallback(
      (part: PartState) => {
        const shorelinePart = parseMessagePart(part)

        if (!shorelinePart) {
          return null
        }

        return defaultMessageGroupBy(shorelinePart, { tools })
      },
      [tools]
    )

    const running = useAuiState((state) => {
      const status = state.message.status

      return status
        ? status.type === 'running'
        : state.message.isLast && state.thread.isRunning
    })

    const pending = useAuiState(
      (state) =>
        !state.message.content.some(
          (part) =>
            (part.type === 'text' && part.text.length > 0) ||
            part.type === 'reasoning' ||
            part.type === 'tool-call'
        )
    )

    // Index of the first part that opens a reasoning group, or -1.
    const firstGroupIndex = useAuiState((state) =>
      state.message.parts.findIndex(
        (part) => auiGroupBy(part)?.[0] === 'group-cot'
      )
    )

    const showPending = running && pending

    // Kept in state and adjusted while rendering, so a render React discards
    // records nothing.
    const [storedHandOff, setHandOff] = useState<HandOff>(initialHandOff)
    let handOff = storedHandOff

    // Set at the first running render and kept, so the elapsed time of the
    // pending header carries over to the first reasoning group.
    if (running && handOff.startedAt === undefined) {
      handOff = { ...handOff, startedAt: Date.now() }
    }

    // Whether the first reasoning group took the place of the pending header.
    // Decided once, on the render the header goes away. When something else
    // ended it (text, a widget tool, the run stopping), the first group
    // counts from its own start, not from the message start.
    if (showPending) {
      if (!handOff.pendingShown) handOff = { ...handOff, pendingShown: true }
    } else if (handOff.pendingShown && handOff.continued === undefined) {
      handOff = { ...handOff, continued: firstGroupIndex !== -1 }
    }

    if (handOff !== storedHandOff) setHandOff(handOff)

    const { startedAt } = handOff

    return (
      <div ref={ref} data-sl-ai-message-parts {...divProps}>
        {showPending ? (
          <ReasoningGroupProvider
            status="running"
            startedAt={startedAt}
            parts={null}
          >
            {reasoning}
          </ReasoningGroupProvider>
        ) : null}
        <MessagePrimitive.GroupedParts groupBy={auiGroupBy}>
          {({ part, children }) => {
            if (part.type === 'group-cot') {
              const parts = (
                <AIMessagePartPlacementProvider placement="cot">
                  {children}
                </AIMessagePartPlacementProvider>
              )

              if (
                handOff.continued === true &&
                startedAt !== undefined &&
                part.indices[0] === firstGroupIndex
              ) {
                return (
                  <ContinuedReasoningGroup
                    status={getGroupStatus(part)}
                    duration={getGroupDuration(part)}
                    startedAt={startedAt}
                    parts={parts}
                  >
                    {reasoning}
                  </ContinuedReasoningGroup>
                )
              }

              return (
                <ReasoningGroupProvider
                  status={getGroupStatus(part)}
                  duration={getGroupDuration(part)}
                  parts={parts}
                >
                  {reasoning}
                </ReasoningGroupProvider>
              )
            }

            return (
              <AIMessagePartLeaf
                auiPart={part as EnrichedPartState}
                showReasoningTools={showReasoningTools}
                customPartRenderer={customPartRenderer}
              />
            )
          }}
        </MessagePrimitive.GroupedParts>
      </div>
    )
  }
)
