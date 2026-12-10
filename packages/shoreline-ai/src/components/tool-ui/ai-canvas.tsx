/**
 * <AICanvas> — renders the active canvas tool UI.
 * Positioned freely by the consumer in their layout.
 */

import { IconButton, IconXSmall } from '@vtex/shoreline'
import { forwardRef, type ReactNode } from 'react'

import type { AIToolActions, ToolStatus } from '../../types/public'
import { useAIContext } from '../provider/ai-context'
import { getToolRegistration } from './make-ai-tool-ui'

// Temporary: replaced in Task 5/6
const NOOP_ACTIONS: AIToolActions = {
  sendMessage: () => {},
  openCanvas: () => {},
  closeCanvas: () => {},
}

export interface AICanvasOptions {
  children?: ReactNode
}

export type AICanvasProps = AICanvasOptions

export const AICanvas = forwardRef<HTMLDivElement, AICanvasProps>(
  function AICanvas(props, ref) {
    const { children } = props
    const { canvas, closeCanvas } = useAIContext()

    if (!canvas.open || !canvas.component) {
      return null
    }

    const registration = getToolRegistration(canvas.component)

    if (!registration) {
      return null
    }

    const Render = registration.render

    const content = children ?? (
      <Render
        args={canvas.args}
        result={canvas.result}
        status={canvas.status as ToolStatus}
        toolCallId={canvas.toolCallId ?? ''}
        toolName={canvas.component}
        isError={canvas.status === 'error'}
        actions={NOOP_ACTIONS}
      />
    )

    return (
      <div
        ref={ref}
        data-sl-ai-canvas=""
        role="complementary"
        aria-label={`Canvas: ${canvas.component}`}
      >
        <div data-sl-ai-canvas-header="">
          <IconButton
            label="Close canvas"
            variant="tertiary"
            onClick={closeCanvas}
            data-sl-ai-canvas-close=""
          >
            <IconXSmall />
          </IconButton>
        </div>
        <div data-sl-ai-canvas-body="">{content}</div>
      </div>
    )
  }
)
