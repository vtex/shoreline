import { createRef, forwardRef } from 'react'
import { describe, expect, it, render, vi } from '@vtex/shoreline-test-utils'

import { AIMarkdown } from '../ai-markdown'
import { AIMarkdownLink } from '../ai-markdown-link'
import type { AIMarkdownLinkProps } from '../ai-markdown-link'
import type { AIMarkdownComponents } from '../types'

const SOURCE = [
  '# h1',
  '## h2',
  '### h3',
  '#### h4',
  '##### h5',
  '###### h6',
  'text **b** *i* ~~d~~ [l](https://other.example)',
  '> quote',
  '---',
  '![alt](c.png)',
].join('\n\n')

describe('markdown text elements', () => {
  it.each([
    'p',
    'h1',
    'h2',
    'h3',
    'h4',
    'h5',
    'h6',
    'strong',
    'em',
    'del',
    'a',
    'blockquote',
    'hr',
    'img',
  ])('never forwards node to the DOM nor logs an error: %s', (tag) => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const { container } = render(<AIMarkdown>{SOURCE}</AIMarkdown>)
    const elements = container.querySelectorAll(tag)

    expect(elements.length).toBeGreaterThan(0)
    for (const el of Array.from(elements))
      expect(el.hasAttribute('node')).toBe(false)
    expect(error).not.toHaveBeenCalled()
    error.mockRestore()
  })

  it('keeps the attribute, props and ref of a wrapped default element', () => {
    const ref = createRef<HTMLAnchorElement>()
    const Wrapped = forwardRef<HTMLAnchorElement, AIMarkdownLinkProps>(
      (props, r) => <AIMarkdownLink ref={r} {...props} id="x" />
    )
    Wrapped.displayName = 'Wrapped'

    const { container } = render(
      <AIMarkdown
        components={{ a: Wrapped } as unknown as AIMarkdownComponents}
      >
        {'[l](/a)'}
      </AIMarkdown>
    )
    const a = container.querySelector('a')

    expect(a).toHaveAttribute('data-sl-ai-markdown-link')
    expect(a).toHaveAttribute('id', 'x')
    expect(ref.current).toBeNull()

    const direct = render(<AIMarkdownLink ref={ref} href="/a" />)
    expect(ref.current).toBe(direct.container.querySelector('a'))
  })
})
