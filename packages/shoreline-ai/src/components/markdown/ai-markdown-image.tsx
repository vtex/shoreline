import type { ExtraProps } from 'react-markdown'
import type { ComponentPropsWithoutRef } from 'react'
import { forwardRef } from '@vtex/shoreline'

/**
 * Image of markdown. It loads lazily and decodes asynchronously.
 *
 * @status experimental
 *
 * @example
 * <AIMarkdownImage src="chart.png" alt="Chart" />
 */
export const AIMarkdownImage = forwardRef<
  HTMLImageElement,
  AIMarkdownImageProps
>(function AIMarkdownImage(props, ref) {
  const { node: _node, alt = '', ...otherProps } = props

  return (
    <img
      ref={ref}
      loading="lazy"
      decoding="async"
      data-sl-ai-markdown-image
      {...otherProps}
      alt={alt}
    />
  )
})

export interface AIMarkdownImageOptions {
  /**
   * The syntax tree node that react-markdown passes. It is never forwarded
   * to the DOM.
   * @default undefined
   */
  node?: ExtraProps['node']
}

export type AIMarkdownImageProps = AIMarkdownImageOptions &
  ComponentPropsWithoutRef<'img'>
