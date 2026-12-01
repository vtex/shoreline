import { Text } from '@vtex/shoreline'

import type { AIMarkdownComponents } from './types'

/** The default element map. A module constant; never mutate it. */
export const aiMarkdownComponents: AIMarkdownComponents = {
  p: ({ children }) => (
    <Text as="p" variant="body" data-sl-ai-markdown-text>
      {children}
    </Text>
  ),
  h1: ({ children }) => (
    <Text as="div" variant="display3" data-sl-ai-markdown-heading>
      {children}
    </Text>
  ),
  h2: ({ children }) => (
    <Text as="div" variant="display4" data-sl-ai-markdown-heading>
      {children}
    </Text>
  ),
  h3: ({ children }) => (
    <Text as="div" variant="action" data-sl-ai-markdown-heading>
      {children}
    </Text>
  ),
  li: ({ children }) => (
    <Text as="li" variant="body" data-sl-ai-markdown-list-item>
      {children}
    </Text>
  ),
  code: ({ children }) => <code data-sl-ai-markdown-code>{children}</code>,
  pre: ({ children }) => <pre data-sl-ai-markdown-pre>{children}</pre>,
  a: ({ href, children }) => (
    <a href={href} data-sl-ai-markdown-link>
      {children}
    </a>
  ),
}
