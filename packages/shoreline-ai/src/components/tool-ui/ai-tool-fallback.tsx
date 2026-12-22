/**
 * <AIToolFallback> — generic fallback for tool calls without a registered UI.
 */

import { forwardRef, createElement } from 'react'
import type { ToolStatus } from '../../types/public'

/**
 * @status experimental
 * @example
 * <AIToolFallback toolName="search_orders" args={{}} status="running" />
 */
export interface AIToolFallbackOptions {
  /** Name of the tool, shown in the header. */
  toolName: string
  /** Arguments of the call, shown as JSON in a closed section. */
  args: Record<string, unknown>
  /**
   * Result of the call, or the error text. Shown in an open section when
   * set: a string as it is, any other value as JSON.
   * @default undefined
   */
  output?: unknown
  /** Status of the call, shown in the header and set as `data-status`. */
  status: ToolStatus
}

/**
 * @status experimental
 * @example
 * const props: AIToolFallbackProps = { toolName: 'search', args: {}, status: 'complete' }
 */
export type AIToolFallbackProps = AIToolFallbackOptions

/**
 * Shows a tool call with no UI of its own: its name, status, arguments and
 * output. The tool boundary shows it, with the status `error`, when a tool UI
 * throws.
 *
 * @status experimental
 * @example
 * <AIToolFallback toolName="search_orders" args={{ query: 'late' }} status="complete" />
 */
export const AIToolFallback = forwardRef<HTMLDivElement, AIToolFallbackProps>(
  function AIToolFallback(props, ref) {
    const { toolName, args, output, status } = props

    return createElement(
      'div',
      {
        ref,
        'data-sl-ai-tool-fallback': '',
        'data-status': status,
      },
      createElement(
        'div',
        { 'data-sl-ai-tool-fallback-header': '' },
        createElement(
          'span',
          { 'data-sl-ai-tool-fallback-name': '' },
          toolName
        ),
        createElement('span', { 'data-sl-ai-tool-fallback-status': '' }, status)
      ),
      createElement(
        'details',
        { 'data-sl-ai-tool-fallback-args': '' },
        createElement('summary', null, 'Arguments'),
        createElement('pre', null, JSON.stringify(args, null, 2))
      ),
      output !== undefined
        ? createElement(
            'details',
            { 'data-sl-ai-tool-fallback-output': '', open: true },
            createElement('summary', null, 'Output'),
            createElement(
              'pre',
              null,
              typeof output === 'string'
                ? output
                : JSON.stringify(output, null, 2)
            )
          )
        : null
    )
  }
)
