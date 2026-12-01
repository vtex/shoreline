import { memo, useMemo } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { forwardRef } from '@vtex/shoreline'
import type { Components, Options } from 'react-markdown'

import { useAIMarkdownConfig } from './ai-markdown-provider'
import type { AIMarkdownProps } from './types'

const GFM_PLUGIN: NonNullable<Options['remarkPlugins']>[number] = [
  remarkGfm,
  { singleTilde: false },
]

/**
 * Generic markdown renderer for Shoreline AI surfaces. Elements and plugins
 * can be replaced per instance or through `AIMarkdownProvider`.
 *
 * @status experimental
 *
 * @example
 * <AIMarkdown>{'# Title\n\nSome **bold** text'}</AIMarkdown>
 */
export const AIMarkdown = memo(
  forwardRef<HTMLDivElement, AIMarkdownProps>(function AIMarkdown(props, ref) {
    const { children, components, remarkPlugins, rehypePlugins, ...divProps } =
      props

    const resolved = useAIMarkdownConfig({
      components,
      remarkPlugins,
      rehypePlugins,
    })

    const allRemarkPlugins = useMemo(
      () => [GFM_PLUGIN, ...resolved.remarkPlugins],
      [resolved.remarkPlugins]
    )

    return (
      <div ref={ref} data-sl-ai-markdown {...divProps}>
        <ReactMarkdown
          remarkPlugins={allRemarkPlugins}
          rehypePlugins={resolved.rehypePlugins}
          components={resolved.components as Components}
        >
          {children ?? ''}
        </ReactMarkdown>
      </div>
    )
  })
)
