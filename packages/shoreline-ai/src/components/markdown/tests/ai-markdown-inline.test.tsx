import { describe, expect, it, render } from '@vtex/shoreline-test-utils'

import { AIMarkdown } from '../ai-markdown'

describe('inline elements', () => {
  it('renders strong, emphasis and delete with their attributes', () => {
    const { container } = render(<AIMarkdown>{'**b** *i* ~~d~~'}</AIMarkdown>)

    expect(
      container.querySelector('strong[data-sl-ai-markdown-strong]')
    ).toHaveTextContent('b')
    expect(
      container.querySelector('em[data-sl-ai-markdown-emphasis]')
    ).toHaveTextContent('i')
    expect(
      container.querySelector('del[data-sl-ai-markdown-delete]')
    ).toHaveTextContent('d')
  })
})
