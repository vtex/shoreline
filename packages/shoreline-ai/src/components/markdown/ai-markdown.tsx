import { memo, useId, useMemo } from 'react'
import ReactMarkdown, { defaultUrlTransform } from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { forwardRef } from '@vtex/shoreline'
import type {
  Components,
  ExtraProps,
  Options,
  UrlTransform,
} from 'react-markdown'

import { useAIMarkdownConfig } from './ai-markdown-provider'
import type { AIMarkdownProps } from './types'

const GFM_PLUGIN: NonNullable<Options['remarkPlugins']>[number] = [
  remarkGfm,
  { singleTilde: false },
]

type Node = NonNullable<ExtraProps['node']>
type Child = Node['children'][number]

/**
 * Prefixes the fixed id of the footnote heading, which `clobberPrefix`
 * leaves alone (nothing else in the section refers to it).
 */
function prefixFootnoteLabel(prefix: string) {
  const visit = (child: Child | Node) => {
    if (child.type !== 'element') return

    if (child.properties.id === 'footnote-label') {
      child.properties.id = `${prefix}footnote-label`
    }
    for (const grandChild of child.children) visit(grandChild)
  }

  return () => (tree: { children: Child[] }) => {
    for (const child of tree.children) visit(child)
  }
}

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

    // Footnote ids are prefixed so two answers on one page never share an id.
    // `useId` is stable across server and client; `:` is not valid in a
    // fragment selector, so only [A-Za-z0-9_-] is kept.
    const reactId = useId()
    const footnotePrefix = `md${reactId.replace(/[^A-Za-z0-9_-]/g, '')}-`
    const remarkRehypeOptions = useMemo(
      () => ({ clobberPrefix: footnotePrefix }),
      [footnotePrefix]
    )
    const allRehypePlugins = useMemo(
      () => [prefixFootnoteLabel(footnotePrefix), ...resolved.rehypePlugins],
      [footnotePrefix, resolved.rehypePlugins]
    )

    return (
      <div ref={ref} data-sl-ai-markdown {...divProps}>
        <ReactMarkdown
          remarkPlugins={allRemarkPlugins}
          rehypePlugins={allRehypePlugins}
          components={resolved.components as Components}
          urlTransform={safeUrlTransform}
          remarkRehypeOptions={remarkRehypeOptions}
        >
          {children ?? ''}
        </ReactMarkdown>
      </div>
    )
  })
)
