import { describe, expect, it, render } from '@vtex/shoreline-test-utils'

import { AIMarkdown } from '../ai-markdown'

const SOURCE = 'Text[^1]\n\n[^1]: The note.'

const ids = (root: ParentNode) =>
  [...root.querySelectorAll('[id]')].map((node) => node.id)

describe('AIMarkdown footnote ids', () => {
  it('has no duplicate id for two instances with the same [^1]', () => {
    const { container } = render(
      <>
        <AIMarkdown>{SOURCE}</AIMarkdown>
        <AIMarkdown>{SOURCE}</AIMarkdown>
      </>
    )
    const all = ids(container)

    expect(all.length).toBeGreaterThan(0)
    expect(new Set(all).size).toBe(all.length)
  })

  it('points the reference of each instance at an id inside its own root', () => {
    const { container } = render(
      <>
        <AIMarkdown data-testid="one">{SOURCE}</AIMarkdown>
        <AIMarkdown data-testid="two">{SOURCE}</AIMarkdown>
      </>
    )
    const roots = container.querySelectorAll('[data-sl-ai-markdown]')

    expect(roots).toHaveLength(2)
    for (const root of roots) {
      const link = root.querySelector('a[href^="#"]') as HTMLAnchorElement
      const fragment = link.getAttribute('href')?.slice(1) as string

      expect(root.querySelector(`[id="${fragment}"]`)).not.toBeNull()
    }
  })

  it('keeps the ids when the source grows', () => {
    const { container, rerender } = render(<AIMarkdown>{SOURCE}</AIMarkdown>)
    const before = ids(container)

    rerender(<AIMarkdown>{`${SOURCE}\n\nmore text`}</AIMarkdown>)

    expect(before.length).toBeGreaterThan(0)
    expect(ids(container)).toEqual(before)
  })

  it('uses only characters that are safe in an id', () => {
    const { container } = render(<AIMarkdown>{SOURCE}</AIMarkdown>)

    for (const id of ids(container)) {
      expect(id).toMatch(/^[A-Za-z0-9_-]+$/)
    }
  })

  it('does not add ids to a source without footnotes', () => {
    const { container } = render(<AIMarkdown>{'# Title\n\ntext'}</AIMarkdown>)

    expect(container.querySelectorAll('[id]')).toHaveLength(0)
  })
})
