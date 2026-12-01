import {
  describe,
  expect,
  it,
  render,
  screen,
} from '@vtex/shoreline-test-utils'

import { AIMarkdown } from '../ai-markdown'
import { AIMarkdownProvider } from '../ai-markdown-provider'

const tag =
  (testId: string) =>
  ({ children }: { children?: React.ReactNode }) => (
    <div data-testid={testId}>{children}</div>
  )

describe('AIMarkdown provider and map resolution', () => {
  it('replaces one element through the prop and keeps the others', () => {
    const Callout = tag('callout')
    const { container } = render(
      <AIMarkdown components={{ blockquote: Callout }}>
        {'> q\n\ntext'}
      </AIMarkdown>
    )

    expect(screen.getByTestId('callout')).toBeTruthy()
    expect(container.querySelector('p[data-sl-ai-markdown-text]')).toBeTruthy()
  })

  it('applies provider components to an AIMarkdown below it', () => {
    render(
      <AIMarkdownProvider components={{ blockquote: tag('from-provider') }}>
        <AIMarkdown>{'> q'}</AIMarkdown>
      </AIMarkdownProvider>
    )

    expect(screen.getByTestId('from-provider')).toBeTruthy()
  })

  it('lets the prop win over the provider for the same element', () => {
    render(
      <AIMarkdownProvider components={{ blockquote: tag('from-provider') }}>
        <AIMarkdown components={{ blockquote: tag('from-prop') }}>
          {'> q'}
        </AIMarkdown>
      </AIMarkdownProvider>
    )

    expect(screen.getByTestId('from-prop')).toBeTruthy()
    expect(screen.queryByTestId('from-provider')).toBeNull()
  })

  it('lets the inner provider win over the outer one, per element', () => {
    render(
      <AIMarkdownProvider components={{ a: tag('a1'), p: tag('p1') }}>
        <AIMarkdownProvider components={{ a: tag('a2') }}>
          <AIMarkdown>{'[x](https://x.dev)'}</AIMarkdown>
        </AIMarkdownProvider>
      </AIMarkdownProvider>
    )

    expect(screen.getByTestId('a2')).toBeTruthy()
    expect(screen.getByTestId('p1')).toBeTruthy()
    expect(screen.queryByTestId('a1')).toBeNull()
  })

  it('runs plugins in order: remark-gfm, outer provider, inner provider, prop', () => {
    const order: string[] = []
    const plugin = (name: string) => () => (tree: unknown) => {
      order.push(name)
      return tree
    }

    const { container } = render(
      <AIMarkdownProvider remarkPlugins={[plugin('outer')]}>
        <AIMarkdownProvider remarkPlugins={[plugin('inner')]}>
          <AIMarkdown remarkPlugins={[plugin('prop')]}>{'~~x~~'}</AIMarkdown>
        </AIMarkdownProvider>
      </AIMarkdownProvider>
    )

    expect(order).toEqual(['outer', 'inner', 'prop'])
    expect(container.querySelector('del')).toBeTruthy()
  })

  it('renders a custom tag emitted by a plugin through its components entry', () => {
    const emitCallout =
      () =>
      (tree: {
        children: unknown[]
      }) => {
        tree.children = [
          {
            type: 'paragraph',
            data: { hName: 'callout' },
            children: [{ type: 'text', value: 'hi' }],
          },
        ]
      }

    render(
      <AIMarkdown
        remarkPlugins={[emitCallout]}
        components={{ callout: tag('callout') }}
      >
        {'ignored'}
      </AIMarkdown>
    )

    expect(screen.getByTestId('callout').textContent).toBe('hi')
  })

  it('works with no provider', () => {
    const { container } = render(<AIMarkdown>{'hello'}</AIMarkdown>)

    expect(container.querySelector('p')?.textContent).toBe('hello')
  })
})
