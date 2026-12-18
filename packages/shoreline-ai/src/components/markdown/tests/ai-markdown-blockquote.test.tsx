import { describe, expect, it, render } from '@vtex/shoreline-test-utils'

import { AIMarkdown } from '../ai-markdown'

describe('AIMarkdownBlockquote', () => {
  it('renders a blockquote with its attribute', () => {
    const { container } = render(<AIMarkdown>{'> quoted'}</AIMarkdown>)

    expect(
      container.querySelector('blockquote[data-sl-ai-markdown-blockquote]')
    ).toHaveTextContent('quoted')
  })
})
