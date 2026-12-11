import type { ExtraProps } from 'react-markdown'
import { Heading, forwardRef } from '@vtex/shoreline'
import type { HeadingProps } from '@vtex/shoreline'

/**
 * Heading of markdown, rendered with the Shoreline `Heading`. Its variant is
 * fixed; change the font through `--sl-ai-markdown-heading-font`.
 *
 * @status experimental
 *
 * @example
 * <AIMarkdownHeading level={2}>Title</AIMarkdownHeading>
 */
export const AIMarkdownHeading = forwardRef<
  HTMLHeadingElement,
  AIMarkdownHeadingProps
>(function AIMarkdownHeading(props, ref) {
  const { level, node: _node, ...otherProps } = props

  return (
    <Heading
      level={level}
      variant="display3"
      ref={ref}
      data-sl-ai-markdown-heading
      data-level={level}
      {...otherProps}
    />
  )
})

export interface AIMarkdownHeadingOptions {
  /**
   * Heading level, from 1 to 6.
   */
  level: 1 | 2 | 3 | 4 | 5 | 6
  /**
   * The syntax tree node that react-markdown passes. It is never forwarded
   * to the DOM.
   * @default undefined
   */
  node?: ExtraProps['node']
}

export type AIMarkdownHeadingProps = AIMarkdownHeadingOptions &
  Omit<HeadingProps, 'level' | 'variant'>
