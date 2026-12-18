import type { ExtraProps } from 'react-markdown'
import type { ComponentPropsWithoutRef } from 'react'
import { forwardRef } from '@vtex/shoreline'

/**
 * Bold text of markdown.
 *
 * @status experimental
 *
 * @example
 * <AIMarkdownStrong>bold</AIMarkdownStrong>
 */
export const AIMarkdownStrong = forwardRef<HTMLElement, AIMarkdownStrongProps>(
  function AIMarkdownStrong(props, ref) {
    const { node: _node, ...otherProps } = props

    return <strong ref={ref} data-sl-ai-markdown-strong {...otherProps} />
  }
)

/**
 * Italic text of markdown.
 *
 * @status experimental
 *
 * @example
 * <AIMarkdownEmphasis>italic</AIMarkdownEmphasis>
 */
export const AIMarkdownEmphasis = forwardRef<
  HTMLElement,
  AIMarkdownEmphasisProps
>(function AIMarkdownEmphasis(props, ref) {
  const { node: _node, ...otherProps } = props

  return <em ref={ref} data-sl-ai-markdown-emphasis {...otherProps} />
})

/**
 * Strikethrough text of markdown.
 *
 * @status experimental
 *
 * @example
 * <AIMarkdownDelete>removed</AIMarkdownDelete>
 */
export const AIMarkdownDelete = forwardRef<
  HTMLModElement,
  AIMarkdownDeleteProps
>(function AIMarkdownDelete(props, ref) {
  const { node: _node, ...otherProps } = props

  return <del ref={ref} data-sl-ai-markdown-delete {...otherProps} />
})

export interface AIMarkdownInlineOptions {
  /**
   * The syntax tree node that react-markdown passes. It is never forwarded
   * to the DOM.
   * @default undefined
   */
  node?: ExtraProps['node']
}

export type AIMarkdownStrongOptions = AIMarkdownInlineOptions
export type AIMarkdownStrongProps = AIMarkdownStrongOptions &
  ComponentPropsWithoutRef<'strong'>

export type AIMarkdownEmphasisOptions = AIMarkdownInlineOptions
export type AIMarkdownEmphasisProps = AIMarkdownEmphasisOptions &
  ComponentPropsWithoutRef<'em'>

export type AIMarkdownDeleteOptions = AIMarkdownInlineOptions
export type AIMarkdownDeleteProps = AIMarkdownDeleteOptions &
  ComponentPropsWithoutRef<'del'>
