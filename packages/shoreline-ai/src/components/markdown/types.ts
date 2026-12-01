import type {
  ComponentPropsWithoutRef,
  ComponentType,
  JSXElementConstructor,
  ReactNode,
} from 'react'
import type { Components, ExtraProps, Options } from 'react-markdown'

/**
 * Element map. Keys are HTML tag names; keys outside the default set are
 * allowed, for elements that a plugin emits. Any component is accepted for a
 * key, and it receives that tag's props. A value must be a component: the
 * type rejects a tag name such as `h1: 'h2'` under every key, known or not
 * (`pre: 'pre'` included).
 */
export type AIMarkdownComponents = Omit<Partial<Components>, 'pre'> & {
  /**
   * react-markdown never passes a `ref`, so the `pre` entry takes the `pre`
   * props without it. That lets a component whose root is a `div`, such as
   * `AIMarkdownCodeBlock`, be used here with its own `HTMLDivElement` ref.
   */
  pre?: 'pre' | ComponentType<ComponentPropsWithoutRef<'pre'> & ExtraProps>
} & Record<string, JSXElementConstructor<never> | undefined>

export interface AIMarkdownOptions {
  /** Markdown source string. */
  children: string
  /**
   * Elements to replace. Merged over the provider's and the defaults.
   * @default undefined
   */
  components?: AIMarkdownComponents
  /**
   * Remark plugins, run after `remark-gfm` and after the provider's.
   * @default []
   */
  remarkPlugins?: Options['remarkPlugins']
  /**
   * Rehype plugins, run after the provider's.
   * @default []
   */
  rehypePlugins?: Options['rehypePlugins']
}

export type AIMarkdownProps = AIMarkdownOptions &
  Omit<ComponentPropsWithoutRef<'div'>, 'children'>

export interface AIMarkdownProviderOptions {
  children: ReactNode
  /**
   * Elements to replace for every `AIMarkdown` below. Merged over the
   * parent provider's and the defaults.
   * @default undefined
   */
  components?: AIMarkdownComponents
  /**
   * Remark plugins for every `AIMarkdown` below, run after the parent's.
   * @default []
   */
  remarkPlugins?: Options['remarkPlugins']
  /**
   * Rehype plugins for every `AIMarkdown` below, run after the parent's.
   * @default []
   */
  rehypePlugins?: Options['rehypePlugins']
}

export type AIMarkdownProviderProps = AIMarkdownProviderOptions
