import { useContext } from 'react'
import type { ReactElement, RefAttributes } from 'react'
import type { ExtraProps } from 'react-markdown'
import { Text, forwardRef } from '@vtex/shoreline'
import type { TextProps } from '@vtex/shoreline'

import { TaskLabelContext } from './ai-markdown-list'

/**
 * Paragraph of markdown, rendered with the Shoreline `Text`. Its variant and
 * color are fixed; change them through `--sl-ai-markdown-text-font` and
 * `--sl-ai-markdown-color`.
 *
 * @status experimental
 *
 * @example
 * <AIMarkdownText>Some text</AIMarkdownText>
 */
export const AIMarkdownText: (
  props: AIMarkdownTextProps & RefAttributes<HTMLParagraphElement>
) => ReactElement | null = forwardRef<
  HTMLParagraphElement,
  AIMarkdownTextProps
>(function AIMarkdownText(props, ref) {
  const { node: _node, ...otherProps } = props

  // A paragraph in the content of a task item holds the checkbox, which is
  // a label with divs: render a div there (same attribute, same styles).
  const inTaskItem = useContext(TaskLabelContext) !== undefined

  return (
    <Text
      as={inTaskItem ? 'div' : 'p'}
      variant="body"
      ref={ref}
      data-sl-ai-markdown-text
      {...otherProps}
    />
  )
})

export interface AIMarkdownTextOptions {
  /**
   * The syntax tree node that react-markdown passes. It is never forwarded
   * to the DOM.
   * @default undefined
   */
  node?: ExtraProps['node']
}

export type AIMarkdownTextProps = AIMarkdownTextOptions &
  Omit<Extract<TextProps, { as: 'p' }>, 'as' | 'variant' | 'color'>
