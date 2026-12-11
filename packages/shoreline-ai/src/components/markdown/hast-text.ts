import type { ExtraProps } from 'react-markdown'

/** An element of the syntax tree that react-markdown passes as `node`. */
export type HastNode = NonNullable<ExtraProps['node']>
export type HastChild = HastNode['children'][number]

export const isElement = (
  child: HastChild,
  tagName?: string
): child is HastNode =>
  child.type === 'element' &&
  (tagName === undefined || child.tagName === tagName)

/** The text of a node, inline markup flattened. */
export const textOf = (child: HastChild): string =>
  child.type === 'text'
    ? child.value
    : child.type === 'element'
      ? child.children.map(textOf).join('')
      : ''
