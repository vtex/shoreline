import {
  describe,
  expect,
  it,
  render,
  screen,
} from '@vtex/shoreline-test-utils'

import { AIMarkdown } from '../ai-markdown'

describe('AIMarkdownText', () => {
  it('renders a paragraph on the Shoreline Text', () => {
    render(<AIMarkdown>{'Hello'}</AIMarkdown>)
    const p = screen.getByText('Hello')

    expect(p.tagName).toBe('P')
    expect(p).toHaveAttribute('data-sl-ai-markdown-text')
    expect(p).toHaveAttribute('data-sl-text')
    expect(p).toHaveAttribute('data-variant', 'body')
  })
})
