import { useMemo } from 'react'

import { useAIThread } from '../../hooks/use-ai-thread'
import type {
  AICanvasTarget,
  AIToolActions,
  ToolStatus,
} from '../../types/public'
import { useAIContextInternal } from '../provider/ai-context'

/** @internal The tool call the actions belong to. */
export interface ToolActionsCall {
  toolName: string
  toolCallId: string
  args: unknown
  result?: unknown
  status: ToolStatus
}

/**
 * @internal Builds the `actions` of one tool call. `openCanvas()` without a
 * target opens the calling tool.
 */
export function useToolActions(call: ToolActionsCall): AIToolActions {
  const { openCanvas, closeCanvas } = useAIContextInternal()
  const { sendMessage } = useAIThread()
  const { toolName, toolCallId, args, result, status } = call

  return useMemo(
    () => ({
      sendMessage,
      openCanvas: (target?: AICanvasTarget) =>
        openCanvas(target ?? { toolName, toolCallId, args, result, status }),
      closeCanvas,
    }),
    [
      sendMessage,
      openCanvas,
      closeCanvas,
      toolName,
      toolCallId,
      args,
      result,
      status,
    ]
  )
}
