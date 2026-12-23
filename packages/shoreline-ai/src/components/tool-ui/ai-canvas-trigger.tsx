/**
 * <AICanvasTrigger> — default trigger component for canvas-mode tool UIs.
 * Can be used standalone or as a reference for custom triggers.
 */

import { type ReactNode, forwardRef, createElement } from 'react'

/**
 * @status experimental
 * @example
 * <AICanvasTrigger label="Sales report" onClick={openCanvas} />
 */
export interface AICanvasTriggerOptions {
  /**
   * Main text of the trigger. A string also names the button
   * (`Open <label>`).
   * @default undefined
   */
  label?: ReactNode
  /**
   * Second line of text, under the label.
   * @default undefined
   */
  description?: ReactNode
  /**
   * Icon shown before the text.
   * @default undefined
   */
  icon?: ReactNode
  /**
   * Shows the loading state, while the call runs or its UI loads.
   * @default false
   */
  isLoading?: boolean
  /**
   * Called when the trigger is pressed. Pass `openCanvas` from the trigger
   * props.
   * @default undefined
   */
  onClick?: () => void
}

/**
 * @status experimental
 * @example
 * const props: AICanvasTriggerProps = { label: 'Sales report' }
 */
export type AICanvasTriggerProps = AICanvasTriggerOptions

/**
 * The button a canvas tool shows in the message. It is the default trigger;
 * use it inside your own `trigger` to keep its look.
 *
 * @status experimental
 * @example
 * <AICanvasTrigger label={label} isLoading={isLoading} onClick={openCanvas} />
 */
export const AICanvasTrigger = forwardRef<
  HTMLButtonElement,
  AICanvasTriggerProps
>(function AICanvasTrigger(props, ref) {
  const { label, description, icon, isLoading = false, onClick } = props

  return createElement(
    'button',
    {
      ref,
      type: 'button',
      onClick,
      'data-sl-ai-canvas-trigger': '',
      'data-loading': isLoading || undefined,
      'aria-label': typeof label === 'string' ? `Open ${label}` : 'Open canvas',
      tabIndex: 0,
    },
    icon
      ? createElement('span', { 'data-sl-ai-canvas-trigger-icon': '' }, icon)
      : null,
    createElement(
      'span',
      { 'data-sl-ai-canvas-trigger-content': '' },
      label
        ? createElement(
            'span',
            { 'data-sl-ai-canvas-trigger-label': '' },
            label
          )
        : null,
      description
        ? createElement(
            'span',
            { 'data-sl-ai-canvas-trigger-description': '' },
            description
          )
        : null
    ),
    isLoading
      ? createElement(
          'span',
          { 'data-sl-ai-canvas-trigger-loading': '' },
          '...'
        )
      : null
  )
})
