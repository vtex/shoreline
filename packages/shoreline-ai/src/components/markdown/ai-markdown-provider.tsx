import { createContext, useContext, useMemo } from 'react'
import type { Options } from 'react-markdown'

import { aiMarkdownComponents } from './default-components'
import type {
  AIMarkdownComponents,
  AIMarkdownOptions,
  AIMarkdownProviderProps,
} from './types'

interface AIMarkdownConfig {
  components: AIMarkdownComponents
  remarkPlugins: PluggableList
  rehypePlugins: PluggableList
}

type PluggableList = NonNullable<Options['remarkPlugins']>

const EMPTY_PLUGINS: PluggableList = []

const AIMarkdownContext = createContext<AIMarkdownConfig>({
  components: aiMarkdownComponents,
  remarkPlugins: EMPTY_PLUGINS,
  rehypePlugins: EMPTY_PLUGINS,
})

/**
 * Sets the elements and plugins of every `AIMarkdown` below it. Providers
 * nest: the inner one wins per element, and plugins run outer first.
 *
 * @status experimental
 *
 * @example
 * <AIMarkdownProvider components={{ blockquote: Callout }}>
 *   <AIMarkdown>{'> note'}</AIMarkdown>
 * </AIMarkdownProvider>
 */
export function AIMarkdownProvider(props: AIMarkdownProviderProps) {
  const { children, components, remarkPlugins, rehypePlugins } = props
  const parent = useContext(AIMarkdownContext)

  const value = useMemo<AIMarkdownConfig>(
    () => ({
      components: { ...parent.components, ...components },
      remarkPlugins: [...parent.remarkPlugins, ...(remarkPlugins ?? [])],
      rehypePlugins: [...parent.rehypePlugins, ...(rehypePlugins ?? [])],
    }),
    [parent, components, remarkPlugins, rehypePlugins]
  )

  return (
    <AIMarkdownContext.Provider value={value}>
      {children}
    </AIMarkdownContext.Provider>
  )
}

/**
 * Merges the provider's config with the props of one `AIMarkdown`.
 * Internal.
 */
export function useAIMarkdownConfig(
  own: Pick<AIMarkdownOptions, 'components' | 'remarkPlugins' | 'rehypePlugins'>
): AIMarkdownConfig {
  const context = useContext(AIMarkdownContext)
  const { components, remarkPlugins, rehypePlugins } = own

  return useMemo(
    () => ({
      components: {
        ...aiMarkdownComponents,
        ...context.components,
        ...components,
      },
      remarkPlugins: [...context.remarkPlugins, ...(remarkPlugins ?? [])],
      rehypePlugins: [...context.rehypePlugins, ...(rehypePlugins ?? [])],
    }),
    [context, components, remarkPlugins, rehypePlugins]
  )
}
