import type { ReactElement, RefAttributes } from 'react'
import type { ExtraProps } from 'react-markdown'
import { useSyncExternalStore } from 'react'
import { Link, forwardRef } from '@vtex/shoreline'
import type { LinkProps } from '@vtex/shoreline'

const subscribe = () => () => {}
const getClientSnapshot = () => true
const getServerSnapshot = () => false

function isAbsolute(href: string) {
  return /^https?:\/\//i.test(href)
}

function hasPageOrigin(href: string) {
  try {
    return new URL(href).origin === window.location.origin
  } catch {
    return false
  }
}

/**
 * Link of markdown, rendered with the Shoreline `Link`. An absolute http(s)
 * URL opens in a new tab. During server render and the first client render
 * every absolute URL counts as external; after mount, one with the page's own
 * origin is internal.
 *
 * @status experimental
 *
 * @example
 * <AIMarkdownLink href="https://vtex.com">VTEX</AIMarkdownLink>
 */
export const AIMarkdownLink: (
  props: AIMarkdownLinkProps & RefAttributes<HTMLAnchorElement>
) => ReactElement | null = forwardRef<HTMLAnchorElement, AIMarkdownLinkProps>(
  function AIMarkdownLink(props, ref) {
    const { node: _node, href, ...otherProps } = props
    const mounted = useSyncExternalStore(
      subscribe,
      getClientSnapshot,
      getServerSnapshot
    )

    // react-markdown turns an unsafe URL into an empty string.
    const safeHref = href || undefined
    const external =
      safeHref !== undefined &&
      isAbsolute(safeHref) &&
      !(mounted && hasPageOrigin(safeHref))

    return (
      <Link
        ref={ref}
        data-sl-ai-markdown-link
        href={safeHref}
        {...(external && { target: '_blank', rel: 'noopener noreferrer' })}
        {...otherProps}
      />
    )
  }
)

export interface AIMarkdownLinkOptions {
  /**
   * The syntax tree node that react-markdown passes. It is never forwarded
   * to the DOM.
   * @default undefined
   */
  node?: ExtraProps['node']
}

export type AIMarkdownLinkProps = AIMarkdownLinkOptions & LinkProps
