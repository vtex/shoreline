import { describe, expect, it, render } from '@vtex/shoreline-test-utils'
import { createRef } from 'react'

import { AIMarkdown } from '../ai-markdown'
import { AIMarkdownInlineCode } from '../ai-markdown-inline-code'

describe('AIMarkdownInlineCode', () => {
  it('renders inline code as inline code, not inside a code block', () => {
    const { container } = render(<AIMarkdown>{'Use `npm i` here'}</AIMarkdown>)
    const code = container.querySelector('code')

    expect(code).toHaveAttribute('data-sl-ai-markdown-inline-code')
    expect(code).toHaveTextContent('npm i')
    expect(
      container.querySelector('[data-sl-ai-markdown-code-block]')
    ).toBeNull()
    expect(container.querySelector('pre')).toBeNull()
  })

  it('forwards ref and props and never forwards node', () => {
    const ref = createRef<HTMLElement>()
    const { container } = render(
      <AIMarkdownInlineCode ref={ref} data-x="1" className="c">
        a
      </AIMarkdownInlineCode>
    )
    const code = container.querySelector('code')

    expect(ref.current).toBe(code)
    expect(code).toHaveAttribute('data-x', '1')
    expect(code).toHaveClass('c')
  })

  it('does not forward the node prop to the DOM', () => {
    const { container } = render(
      <AIMarkdownInlineCode
        {...({ node: { type: 'element' } } as Record<string, unknown>)}
      >
        a
      </AIMarkdownInlineCode>
    )

    expect(container.querySelector('code')).not.toHaveAttribute('node')
  })
})
