import type { ReactElement, RefAttributes } from 'react'
import type { ExtraProps } from 'react-markdown'
import { Divider, forwardRef } from '@vtex/shoreline'
import type { DividerProps } from '@vtex/shoreline'

/**
 * Horizontal rule of markdown, rendered with the Shoreline `Divider`.
 *
 * @status experimental
 *
 * @example
 * <AIMarkdownDivider />
 */
export const AIMarkdownDivider: (
  props: AIMarkdownDividerProps & RefAttributes<HTMLHRElement>
) => ReactElement | null = forwardRef<HTMLHRElement, AIMarkdownDividerProps>(
  function AIMarkdownDivider(props, ref) {
    const { node: _node, ...otherProps } = props

    return <Divider ref={ref} data-sl-ai-markdown-divider {...otherProps} />
  }
)

export interface AIMarkdownDividerOptions {
  /**
   * The syntax tree node that react-markdown passes. It is never forwarded
   * to the DOM.
   * @default undefined
   */
  node?: ExtraProps['node']
}

export type AIMarkdownDividerProps = AIMarkdownDividerOptions & DividerProps
