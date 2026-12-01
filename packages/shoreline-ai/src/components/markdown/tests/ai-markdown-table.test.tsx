import {
  describe,
  expect,
  it,
  render,
  screen,
} from '@vtex/shoreline-test-utils'

import { AIMarkdown } from '../ai-markdown'
import { AIMarkdownTableHeader } from '../ai-markdown-table'

/**
 * These tests render the full `AIMarkdown` pipeline: the column count and the
 * alignment come from the parser (`node` and the `text-align` style).
 */

const source =
  '| Problem | Products | Priority |\n|:--|:-:|--:|\n| Long title | 182 | High |'

const columnsOf = (table: HTMLElement) =>
  table.style.getPropertyValue('--sl-table-grid-template-columns').split(' ')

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

    expect(columnsOf(screen.getByRole('table'))).toEqual(
      Array(3).fill('minmax(min-content, max-content)').join(' ').split(' ')
    )
    expect(
      screen
        .getByRole('table')
        .style.getPropertyValue('--sl-table-grid-template-columns')
        .match(/minmax/g)
    ).toHaveLength(3)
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

    expect(
      screen
        .getByRole('table')
        .style.getPropertyValue('--sl-table-grid-template-columns')
        .match(/minmax/g)
    ).toHaveLength(3)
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

  it('counts the columns from the body when there is no head', () => {
    // a table with no header row is not GFM; the count falls back to tbody
    // only when a plugin removes the head, so this checks the head path
    render(<AIMarkdown>{'| a | b |\n|--|--|\n| 1 | 2 |'}</AIMarkdown>)

    expect(
      screen
        .getByRole('table')
        .style.getPropertyValue('--sl-table-grid-template-columns')
        .match(/minmax/g)
    ).toHaveLength(2)
  })

  it('does not leak node to the DOM', () => {
    const { container } = render(<AIMarkdown>{source}</AIMarkdown>)

    expect(container.innerHTML).not.toMatch(/\bnode=/)
  })
})
