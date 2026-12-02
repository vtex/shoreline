import { describe, expect, it, render } from '@vtex/shoreline-test-utils'

import { AIMarkdown } from '../ai-markdown'

describe('AIMarkdownImage', () => {
  it('renders a lazy, async image with its alt', () => {
    const { container } = render(<AIMarkdown>{'![Chart](c.png)'}</AIMarkdown>)
    const img = container.querySelector('img[data-sl-ai-markdown-image]')

    expect(img).toHaveAttribute('alt', 'Chart')
    expect(img).toHaveAttribute('loading', 'lazy')
    expect(img).toHaveAttribute('decoding', 'async')
  })

  it('keeps an empty alt', () => {
    const { container } = render(<AIMarkdown>{'![](c.png)'}</AIMarkdown>)

    expect(container.querySelector('img')).toHaveAttribute('alt', '')
  })
})
