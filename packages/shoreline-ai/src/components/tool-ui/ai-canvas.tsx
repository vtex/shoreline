/**
 * <AICanvas> — renders the active canvas tool UI.
 * Positioned freely by the consumer in their layout.
 */

import { IconButton, IconXSmall } from '@vtex/shoreline'
import { forwardRef, type ReactNode } from 'react'

import type { AIToolActions } from '../../types/public'
import { useAIContext } from '../provider/ai-context'
import { useAIToolkit } from './tools-context'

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
    const { tools } = useAIToolkit()

    if (!canvas.open || !canvas.toolName) {
      return null
    }

    const registration = tools[canvas.toolName]

    if (!registration) {
      return null
    }

    const Render = registration.render

    const content = children ?? (
      <Render
        args={canvas.args}
        result={canvas.result}
        status={canvas.status ?? 'running'}
        toolCallId={canvas.toolCallId ?? ''}
        toolName={canvas.toolName}
        isError={canvas.status === 'error'}
        actions={NOOP_ACTIONS}
      />
    )

    return (
      <div
        ref={ref}
        data-sl-ai-canvas=""
        role="complementary"
        aria-label={`Canvas: ${canvas.toolName}`}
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
