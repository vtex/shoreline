import { describe, expect, it, render } from '@vtex/shoreline-test-utils'

import { AIMarkdown } from '../ai-markdown'

describe('AIMarkdownDivider', () => {
  it('renders the Shoreline Divider', () => {
    const { container } = render(<AIMarkdown>{'a\n\n---\n\nb'}</AIMarkdown>)

    expect(
      container.querySelector(
        'hr[data-sl-ai-markdown-divider][data-sl-divider]'
      )
    ).toBeTruthy()
  })
})
