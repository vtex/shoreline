import type { ReactElement, RefAttributes } from 'react'
import type { ExtraProps } from 'react-markdown'
import { Text, forwardRef } from '@vtex/shoreline'
import type { TextProps } from '@vtex/shoreline'

/**
 * Paragraph of markdown, rendered with the Shoreline `Text`.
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

  return (
    <Text
      as="p"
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
  Omit<Extract<TextProps, { as: 'p' }>, 'as'>
