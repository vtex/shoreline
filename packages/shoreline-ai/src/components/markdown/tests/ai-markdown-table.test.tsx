import {
  describe,
  expect,
  it,
  render,
  screen,
} from '@vtex/shoreline-test-utils'

import { AIMarkdown } from '../ai-markdown'
import { AIMarkdownTable, AIMarkdownTableHeader } from '../ai-markdown-table'

/**
 * These tests render the full `AIMarkdown` pipeline: the column count and the
 * alignment come from the parser (`node` and the `text-align` style).
 */

const source =
  '| Problem | Products | Priority |\n|:--|:-:|--:|\n| Long title | 182 | High |'

const WIDTH = 'minmax(min-content, auto)'

/** The column widths the Shoreline table received, one entry per column. */
const columnsOf = (table: HTMLElement) =>
  table.style
    .getPropertyValue('--sl-table-grid-template-columns')
    .split(WIDTH)
    .slice(1)
    .map(() => WIDTH)

describe('AIMarkdown tables', () => {
  it('renders a scroll wrapper around the Shoreline table', () => {
    const { container } = render(<AIMarkdown>{source}</AIMarkdown>)
    const wrapper = container.querySelector('[data-sl-ai-markdown-table]')

    expect(wrapper).not.toBeNull()
    expect(wrapper?.querySelector('[data-sl-table]')).not.toBeNull()
    expect(screen.getByRole('table')).toBeInTheDocument()
    expect(wrapper?.parentElement).toHaveAttribute('data-sl-ai-markdown')
  })

  it('renders every part through its markdown attribute', () => {
    const { container } = render(<AIMarkdown>{source}</AIMarkdown>)

    for (const part of ['header', 'body', 'row', 'header-cell', 'cell']) {
      expect(
        container.querySelector(`[data-sl-ai-markdown-table-${part}]`),
        part
      ).not.toBeNull()
    }
    expect(screen.getAllByRole('columnheader')).toHaveLength(3)
    expect(screen.getAllByRole('cell')).toHaveLength(3)
  })

  it('sizes the grid by the source column count', () => {
    render(<AIMarkdown>{source}</AIMarkdown>)

    expect(columnsOf(screen.getByRole('table'))).toEqual(Array(3).fill(WIDTH))
  })

  it('keeps the columns when thead is replaced through components', () => {
    render(
      <AIMarkdown
        components={{
          thead: (props) => <AIMarkdownTableHeader {...props} id="h" />,
        }}
      >
        {source}
      </AIMarkdown>
    )

    expect(columnsOf(screen.getByRole('table'))).toHaveLength(3)
    expect(document.getElementById('h')).toHaveAttribute(
      'data-sl-ai-markdown-table-header'
    )
  })

  it('maps alignment', () => {
    render(<AIMarkdown>{source}</AIMarkdown>)
    const [problem, products, priority] = screen.getAllByRole('columnheader')
    const [title, count, level] = screen.getAllByRole('cell')

    expect(problem).toHaveAttribute('data-sl-align', 'start')
    expect(priority).toHaveAttribute('data-sl-align', 'end')
    expect(products).not.toHaveAttribute('data-sl-align', 'end')
    expect(products).toHaveAttribute('data-align', 'center')
    expect(title).toHaveAttribute('data-sl-align', 'start')
    expect(count).toHaveAttribute('data-align', 'center')
    expect(level).toHaveAttribute('data-sl-align', 'end')
    expect(title).not.toHaveAttribute('data-align')
  })

  it('wraps the text of every cell in one content element, keeping the props on the cell', () => {
    const { container } = render(<AIMarkdown>{source}</AIMarkdown>)
    const cells = container.querySelectorAll(
      '[data-sl-ai-markdown-table-cell], [data-sl-ai-markdown-table-header-cell]'
    )

    expect(cells).toHaveLength(6)
    for (const cell of cells) {
      const content = cell.querySelectorAll(
        ':scope > [data-sl-ai-markdown-table-cell-content]'
      )

      expect(content, cell.textContent ?? '').toHaveLength(1)
      expect(content[0].textContent).toBe(cell.textContent)
    }
    // alignment stays on the cell
    const [, count, level] = screen.getAllByRole('cell')

    expect(count).toHaveAttribute('data-align', 'center')
    expect(level).toHaveAttribute('data-sl-align', 'end')
  })

  it('does not forward the text-align style to the cell', () => {
    render(<AIMarkdown>{source}</AIMarkdown>)

    for (const cell of [
      ...screen.getAllByRole('columnheader'),
      ...screen.getAllByRole('cell'),
    ]) {
      expect(cell.style.textAlign).toBe('')
      expect(cell).not.toHaveAttribute('style')
    }
  })

  it('makes the wrapper focusable and named', () => {
    const { container } = render(<AIMarkdown>{source}</AIMarkdown>)
    const wrapper = container.querySelector('[data-sl-ai-markdown-table]')

    expect(wrapper).toHaveAttribute('tabindex', '0')
    expect(wrapper).toHaveAttribute('role', 'region')
    expect(
      screen.getByRole('region', { name: 'Problem, Products, Priority' })
    ).toBe(wrapper)
  })

  it('counts the columns from the head of the source', () => {
    render(<AIMarkdown>{'| a | b |\n|--|--|\n| 1 | 2 |'}</AIMarkdown>)

    expect(columnsOf(screen.getByRole('table'))).toHaveLength(2)
  })

  it('falls back to the first body row when there is no head', () => {
    const cell = (name: string) => ({
      type: 'element' as const,
      tagName: 'td',
      properties: {},
      children: [{ type: 'text' as const, value: name }],
    })
    const node = {
      type: 'element' as const,
      tagName: 'table',
      properties: {},
      children: [
        {
          type: 'element' as const,
          tagName: 'tbody',
          properties: {},
          children: [
            {
              type: 'element' as const,
              tagName: 'tr',
              properties: {},
              children: [cell('a'), cell('b'), cell('c'), cell('d')],
            },
          ],
        },
      ],
    }

    render(<AIMarkdownTable node={node} />)

    expect(columnsOf(screen.getByRole('table'))).toHaveLength(4)
    expect(
      screen.getByRole('region', { name: 'a, b, c, d' })
    ).toBeInTheDocument()
  })

  it('does not leak node to the DOM', () => {
    const { container } = render(<AIMarkdown>{source}</AIMarkdown>)

    expect(container.innerHTML).not.toMatch(/\bnode=/)
  })
})
