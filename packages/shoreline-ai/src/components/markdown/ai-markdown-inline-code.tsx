import type { ComponentPropsWithoutRef } from 'react'
import { useContext } from 'react'
import type { ExtraProps } from 'react-markdown'
import { forwardRef } from '@vtex/shoreline'

import { AIMarkdownCodeBlockContext } from './ai-markdown-code-block'

/**
 * Inline code of markdown. The inner `code` of a code block renders as a
 * plain `code`, because the block styles it.
 *
 * @status experimental
 *
 * @example
 * <AIMarkdownInlineCode>npm install</AIMarkdownInlineCode>
 */
export const AIMarkdownInlineCode = forwardRef<
  HTMLElement,
  AIMarkdownInlineCodeProps
>(function AIMarkdownInlineCode(props, ref) {
  const { node: _node, ...otherProps } = props
  const inBlock = useContext(AIMarkdownCodeBlockContext) !== null

  return (
    <code
      ref={ref}
      data-sl-ai-markdown-inline-code={inBlock ? undefined : ''}
      {...otherProps}
    />
  )
})

export interface AIMarkdownInlineCodeOptions {
  /**
   * The syntax tree node that react-markdown passes. It is never forwarded
   * to the DOM.
   * @default undefined
   */
  node?: ExtraProps['node']
}

export type AIMarkdownInlineCodeProps = AIMarkdownInlineCodeOptions &
  ComponentPropsWithoutRef<'code'>
