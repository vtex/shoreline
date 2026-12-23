import { createContext, useContext, useMemo } from 'react'
import type { Options, UrlTransform } from 'react-markdown'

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
  urlTransform: UrlTransform | undefined
}

type PluggableList = NonNullable<Options['remarkPlugins']>

const EMPTY_PLUGINS: PluggableList = []

const AIMarkdownContext = createContext<AIMarkdownConfig>({
  components: aiMarkdownComponents,
  remarkPlugins: EMPTY_PLUGINS,
  rehypePlugins: EMPTY_PLUGINS,
  urlTransform: undefined,
})

/**
 * Sets the elements, plugins and URL transform of every `AIMarkdown` below it. Providers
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
  const { children, components, remarkPlugins, rehypePlugins, urlTransform } =
    props
  const parent = useContext(AIMarkdownContext)

  const value = useMemo<AIMarkdownConfig>(
    () => ({
      components: { ...parent.components, ...components },
      remarkPlugins: [...parent.remarkPlugins, ...(remarkPlugins ?? [])],
      rehypePlugins: [...parent.rehypePlugins, ...(rehypePlugins ?? [])],
      urlTransform: urlTransform ?? parent.urlTransform,
    }),
    [parent, components, remarkPlugins, rehypePlugins, urlTransform]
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
  own: Pick<
    AIMarkdownOptions,
    'components' | 'remarkPlugins' | 'rehypePlugins' | 'urlTransform'
  >
): AIMarkdownConfig {
  const context = useContext(AIMarkdownContext)
  const { components, remarkPlugins, rehypePlugins, urlTransform } = own

  return useMemo(
    () => ({
      components: {
        ...aiMarkdownComponents,
        ...context.components,
        ...components,
      },
      remarkPlugins: [...context.remarkPlugins, ...(remarkPlugins ?? [])],
      rehypePlugins: [...context.rehypePlugins, ...(rehypePlugins ?? [])],
      urlTransform: urlTransform ?? context.urlTransform,
    }),
    [context, components, remarkPlugins, rehypePlugins, urlTransform]
  )
}
