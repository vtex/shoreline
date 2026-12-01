import { createRef } from 'react'
import { describe, expect, it, render } from '@vtex/shoreline-test-utils'

import { AIMarkdown } from '../ai-markdown'

describe('AIMarkdown', () => {
  it('forwards ref and div props to the root, which has data-sl-ai-markdown', () => {
    const ref = createRef<HTMLDivElement>()
    const { container } = render(
      <AIMarkdown ref={ref} id="md" className="x">
        {'hi'}
      </AIMarkdown>
    )
    const root = container.firstElementChild as HTMLElement

    expect(ref.current).toBe(root)
    expect(root.hasAttribute('data-sl-ai-markdown')).toBe(true)
    expect(root.id).toBe('md')
    expect(root.className).toBe('x')
  })

  it('does not treat a single tilde as strikethrough', () => {
    const { container } = render(
      <AIMarkdown>{'~5 items and ~10 more'}</AIMarkdown>
    )
    expect(container.querySelector('del')).toBeNull()

    const strike = render(<AIMarkdown>{'~~gone~~'}</AIMarkdown>)
    expect(strike.container.querySelector('del')).toBeTruthy()
  })

  it('keeps the same DOM node for an existing heading when the source grows', () => {
    const { container, rerender } = render(<AIMarkdown>{'# Title'}</AIMarkdown>)
    const heading = container.querySelector('[data-sl-ai-markdown-heading]')

    rerender(<AIMarkdown>{'# Title\n\nmore'}</AIMarkdown>)

    expect(heading).toBeTruthy()
    expect(container.querySelector('[data-sl-ai-markdown-heading]')).toBe(
      heading
    )
  })

  it('does not re-render when the parent re-renders with equal props', () => {
    let calls = 0
    const P = ({ children }: { children?: React.ReactNode }) => {
      calls++
      return <p>{children}</p>
    }
    const components = { p: P }
    const Parent = ({ n }: { n: number }) => (
      <div data-n={n}>
        <AIMarkdown components={components}>{'same'}</AIMarkdown>
      </div>
    )

    const { rerender } = render(<Parent n={1} />)
    const before = calls
    rerender(<Parent n={2} />)

    expect(before).toBeGreaterThan(0)
    expect(calls).toBe(before)
  })

  it.each([[''], ['   \n '], [undefined]])(
    'renders an empty root for %j',
    (value) => {
      const { container } = render(
        <AIMarkdown>{value as unknown as string}</AIMarkdown>
      )
      const root = container.firstElementChild as HTMLElement

      expect(root.hasAttribute('data-sl-ai-markdown')).toBe(true)
      expect(root.children.length).toBe(0)
      expect(root.textContent?.trim()).toBe('')
    }
  )

  it('does not render raw HTML as elements', () => {
    const { container } = render(
      <AIMarkdown>{'<details><summary>s</summary></details>'}</AIMarkdown>
    )

    expect(container.querySelector('details')).toBeNull()
  })
})
