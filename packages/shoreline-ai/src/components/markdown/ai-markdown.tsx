import { memo, useMemo } from 'react'
import ReactMarkdown, { defaultUrlTransform } from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { forwardRef } from '@vtex/shoreline'
import type { Components, Options, UrlTransform } from 'react-markdown'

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
    const {
      children,
      components,
      remarkPlugins,
      rehypePlugins,
      urlTransform,
      ...divProps
    } = props

    const resolved = useAIMarkdownConfig({
      components,
      remarkPlugins,
      rehypePlugins,
      urlTransform,
    })

    const allRemarkPlugins = useMemo(
      () => [GFM_PLUGIN, ...resolved.remarkPlugins],
      [resolved.remarkPlugins]
    )

    // The custom function runs after the default protocol filter, so it can
    // only restrict: react-markdown replaces its own filter with whatever
    // function it is given.
    const customUrlTransform = resolved.urlTransform
    const safeUrlTransform = useMemo<UrlTransform | undefined>(
      () =>
        customUrlTransform
          ? (url, key, node) => {
              const safe = defaultUrlTransform(url)

              return safe === '' ? safe : customUrlTransform(safe, key, node)
            }
          : undefined,
      [customUrlTransform]
    )

    return (
      <div ref={ref} data-sl-ai-markdown {...divProps}>
        <ReactMarkdown
          remarkPlugins={allRemarkPlugins}
          rehypePlugins={resolved.rehypePlugins}
          components={resolved.components as Components}
          urlTransform={safeUrlTransform}
        >
          {children ?? ''}
        </ReactMarkdown>
      </div>
    )
  })
)
