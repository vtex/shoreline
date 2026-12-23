import type { ExtraProps } from 'react-markdown'
import type { ComponentPropsWithoutRef } from 'react'
import { forwardRef } from '@vtex/shoreline'

/**
 * Quote of markdown.
 *
 * @status experimental
 *
 * @example
 * <AIMarkdownBlockquote>Quoted text</AIMarkdownBlockquote>
 */
export const AIMarkdownBlockquote = forwardRef<
  HTMLQuoteElement,
  AIMarkdownBlockquoteProps
>(function AIMarkdownBlockquote(props, ref) {
  const { node: _node, ...otherProps } = props

  return <blockquote ref={ref} data-sl-ai-markdown-blockquote {...otherProps} />
})

export interface AIMarkdownBlockquoteOptions {
  /**
   * The syntax tree node that react-markdown passes. It is never forwarded
   * to the DOM.
   * @default undefined
   */
  node?: ExtraProps['node']
}

export type AIMarkdownBlockquoteProps = AIMarkdownBlockquoteOptions &
  ComponentPropsWithoutRef<'blockquote'>
