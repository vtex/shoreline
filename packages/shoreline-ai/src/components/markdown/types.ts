import type {
  ComponentPropsWithoutRef,
  ComponentType,
  JSXElementConstructor,
  ReactNode,
} from 'react'
import type {
  Components,
  ExtraProps,
  Options,
  UrlTransform,
} from 'react-markdown'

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
  /**
   * Changes every URL of the markdown: `href` of links and `src` of images,
   * with the key as the second argument. It runs after the built-in filter
   * that removes `javascript:` and similar protocols, so it can only restrict
   * what that filter lets through, never allow more. Return an empty string,
   * `null` or `undefined` to drop the attribute value. One function applies:
   * the prop wins over the provider's, and an inner provider wins over an outer one. Pass a stable function (module-level or `useCallback`) so
   * `AIMarkdown` does not re-render.
   * @default undefined
   *
   * @example
   * // Images only from one https origin; same-site paths and links pass.
   * // A `//host/path` address is protocol-relative: it loads from another
   * // host, so it is not a same-site path.
   * const onlyAcmeImages: UrlTransform = (url, key) =>
   *   key !== 'src' ||
   *   (url.startsWith('/') && !url.startsWith('//')) ||
   *   url.startsWith('https://acme.dev/')
   *     ? url
   *     : ''
   */
  urlTransform?: UrlTransform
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
  /**
   * For every `AIMarkdown` below, changes every URL of the markdown: `href` of links and `src` of images,
   * with the key as the second argument. It runs after the built-in filter
   * that removes `javascript:` and similar protocols, so it can only restrict
   * what that filter lets through, never allow more. Return an empty string,
   * `null` or `undefined` to drop the attribute value. One function applies:
   * an `AIMarkdown` prop wins over this one, and an inner provider wins over an outer one. Pass a stable function (module-level or `useCallback`) so
   * `AIMarkdown` does not re-render.
   * @default undefined
   *
   * @example
   * // Images only from one https origin; same-site paths and links pass.
   * // A `//host/path` address is protocol-relative: it loads from another
   * // host, so it is not a same-site path.
   * const onlyAcmeImages: UrlTransform = (url, key) =>
   *   key !== 'src' ||
   *   (url.startsWith('/') && !url.startsWith('//')) ||
   *   url.startsWith('https://acme.dev/')
   *     ? url
   *     : ''
   */
  urlTransform?: UrlTransform
}

export type AIMarkdownProviderProps = AIMarkdownProviderOptions
