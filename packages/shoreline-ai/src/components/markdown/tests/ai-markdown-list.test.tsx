import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  render,
  screen,
  vi,
} from '@vtex/shoreline-test-utils'

import { AIMarkdown } from '../ai-markdown'
import { AIMarkdownListItem, AIMarkdownTaskCheckbox } from '../ai-markdown-list'

/**
 * These tests render the full `AIMarkdown` pipeline (react-markdown +
 * remark-gfm): the values under test (`start`, plugin class names, the wrapper
 * of a list item) come from the parser and only mean something end to end.
 */

const orderedLists = (container: HTMLElement) =>
  Array.from(container.querySelectorAll('ol'))
const unorderedLists = (container: HTMLElement) =>
  Array.from(container.querySelectorAll('ul'))

describe('AIMarkdown ordered list numbering', () => {
  it('renders a plain 1-2-3 list as a single ol without a start attribute', () => {
    const { container } = render(
      <AIMarkdown>{'1. one\n2. two\n3. three\n'}</AIMarkdown>
    )

    const lists = orderedLists(container)

    expect(lists).toHaveLength(1)
    expect(lists[0].getAttribute('start')).toBeNull()
    expect(lists[0].querySelectorAll(':scope > li')).toHaveLength(3)
  })

  it("forwards an explicit starting number ('5.' gives start='5')", () => {
    const { container } = render(<AIMarkdown>{'5. five\n6. six\n'}</AIMarkdown>)

    expect(orderedLists(container)[0].getAttribute('start')).toBe('5')
  })

  it('keeps numbering continuous when a paragraph interrupts the list', () => {
    const md =
      '1. one\n2. two\n\nAn interrupting paragraph.\n\n3. three\n4. four\n'
    const { container } = render(<AIMarkdown>{md}</AIMarkdown>)

    expect(
      orderedLists(container).map((ol) => ol.getAttribute('start'))
    ).toEqual([null, '3'])
  })

  it('keeps numbering continuous when a fenced code block interrupts the list', () => {
    const md = [
      '1. one',
      '2. two',
      '',
      '```',
      'code',
      '```',
      '',
      '3. three',
    ].join('\n')
    const { container } = render(<AIMarkdown>{md}</AIMarkdown>)

    expect(
      orderedLists(container).map((ol) => ol.getAttribute('start'))
    ).toEqual([null, '3'])
  })

  it('preserves start=0', () => {
    const { container } = render(<AIMarkdown>{'0. zero\n1. one\n'}</AIMarkdown>)

    expect(orderedLists(container)[0].getAttribute('start')).toBe('0')
  })

  it('forwards the initial and the continuation start of a list above 1', () => {
    const md = '9. nine\n10. ten\n\nbreak\n\n11. eleven\n'
    const { container } = render(<AIMarkdown>{md}</AIMarkdown>)

    expect(
      orderedLists(container).map((ol) => ol.getAttribute('start'))
    ).toEqual(['9', '11'])
  })

  it('does not leak start onto unordered lists', () => {
    const { container } = render(
      <AIMarkdown>{'- a\n- b\n\ntext\n\n- c\n'}</AIMarkdown>
    )

    expect(
      unorderedLists(container).some((ul) => ul.hasAttribute('start'))
    ).toBe(false)
  })
})

describe('AIMarkdown tight list item with bare text', () => {
  it('holds the text node, then the nested list as the first element child of the content', () => {
    const { container } = render(<AIMarkdown>{'- a\n  - b'}</AIMarkdown>)
    const content = container.querySelector(
      'li > [data-sl-ai-markdown-list-item-content]'
    ) as HTMLElement

    expect(content.firstChild?.nodeType).toBe(Node.TEXT_NODE)
    expect(content.firstChild?.textContent).toBe('a')
    expect(content.firstElementChild?.tagName).toBe('UL')
    expect(content.children).toHaveLength(1)
  })
})

describe('AIMarkdown list structure and extensibility', () => {
  let errorSpy: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
  })
  afterEach(() => {
    errorSpy.mockRestore()
  })

  it('wraps list item content in a block element so block children nest validly', () => {
    const md = [
      '1. **First**',
      '',
      '   Paragraph under item.',
      '',
      '2. Second',
    ].join('\n')
    const { container } = render(<AIMarkdown>{md}</AIMarkdown>)

    const firstItem = container.querySelector('li')

    expect(firstItem).not.toBeNull()
    expect(firstItem?.firstElementChild?.tagName).toBe('DIV')
    expect(container.querySelector('li span p')).toBeNull()
  })

  it('forwards plugin class names onto lists and items (remark-gfm task list)', () => {
    const { container } = render(
      <AIMarkdown>{'- [x] done\n- [ ] todo\n'}</AIMarkdown>
    )

    const ul = container.querySelector('ul')
    const li = container.querySelector('li')

    expect(ul).not.toBeNull()
    expect(li).not.toBeNull()
    expect(ul?.classList.contains('contains-task-list')).toBe(true)
    expect(li?.classList.contains('task-list-item')).toBe(true)
  })

  it('never leaks the react-markdown node prop onto the DOM', () => {
    const md = '1. one\n   1. inner-a\n   2. inner-b\n2. two\n'
    const { container } = render(<AIMarkdown>{md}</AIMarkdown>)

    expect(orderedLists(container).length).toBeGreaterThanOrEqual(2)
    expect(container.querySelector('[node]')).toBeNull()
    const warnings = errorSpy.mock.calls.map((c) => String(c[0])).join('\n')

    expect(warnings).not.toMatch(
      /React does not recognize|unknown prop|\bnode\b/i
    )
  })
})

describe('AIMarkdown list elements', () => {
  it('marks list types', () => {
    const { container } = render(
      <AIMarkdown>{'1. one\n\ntext\n\n- a\n'}</AIMarkdown>
    )

    expect(
      container.querySelector(
        'ol[data-sl-ai-markdown-list][data-type="ordered"]'
      )
    ).toBeTruthy()
    expect(
      container.querySelector(
        'ul[data-sl-ai-markdown-list][data-type="unordered"]'
      )
    ).toBeTruthy()
    expect(container.querySelector('ul[data-task-list]')).toBeNull()
  })

  it('renders the list item attribute on the li', () => {
    const { container } = render(<AIMarkdown>{'- a'}</AIMarkdown>)

    expect(
      container.querySelector('li[data-sl-ai-markdown-list-item]')
    ).toBeTruthy()
  })

  it('marks the content of an item so the text font reaches it', () => {
    const { container } = render(<AIMarkdown>{'- a'}</AIMarkdown>)

    expect(
      container.querySelector(
        'li[data-sl-ai-markdown-list-item] > div[data-sl-ai-markdown-list-item-content][data-sl-text]'
      )
    ).toBeTruthy()
  })

  it('renders the Shoreline checkbox label inside the item content of a task list, tight or loose', () => {
    // The markdown attribute lands on the hidden input, so the stylesheet
    // reaches the label through [data-sl-checkbox] under [data-task-list].
    for (const source of [
      '- [x] tight\n- [ ] tight too\n',
      '- [x] a\n\n- [ ] b\n',
    ]) {
      const { container, unmount } = render(<AIMarkdown>{source}</AIMarkdown>)
      const labels = container.querySelectorAll(
        'ul[data-task-list] [data-sl-ai-markdown-list-item-content] label[data-sl-checkbox]'
      )

      expect(labels, source).toHaveLength(2)
      for (const label of labels) {
        expect(
          label.querySelector('input[data-sl-ai-markdown-task-checkbox]')
        ).not.toBeNull()
      }
      unmount()
    }
  })

  describe('loose task list', () => {
    const source = '- [x] done\n\n- [ ] todo\n'

    it('keeps the checkbox out of a paragraph', () => {
      const { container } = render(<AIMarkdown>{source}</AIMarkdown>)

      expect(container.querySelector('p div')).toBeNull()
      expect(container.querySelector('p label')).toBeNull()
      expect(
        container.querySelectorAll('[data-sl-ai-markdown-text][data-sl-text]')
      ).toHaveLength(2)
    })

    it('keeps the accessible name of the checkbox', () => {
      render(<AIMarkdown>{source}</AIMarkdown>)

      expect(screen.getByRole('checkbox', { name: 'done' })).toBeChecked()
      expect(screen.getByRole('checkbox', { name: 'todo' })).not.toBeChecked()
    })

    it('keeps paragraphs of a plain item nested in a task item as p', () => {
      const { container } = render(
        <AIMarkdown>
          {'- [ ] task\n\n  - plain\n\n    second paragraph\n'}
        </AIMarkdown>
      )
      const texts = [
        ...container.querySelectorAll('[data-sl-ai-markdown-text]'),
      ].map((node) => [node.tagName, node.textContent?.trim()])

      expect(texts).toEqual([
        ['DIV', 'task'],
        ['P', 'plain'],
        ['P', 'second paragraph'],
      ])
    })
  })

  it('marks the task items, and only them', () => {
    const { container } = render(
      <AIMarkdown>{'- [x] done\n- plain\n\n- [ ] loose\n'}</AIMarkdown>
    )
    const items = container.querySelectorAll(
      'li[data-sl-ai-markdown-list-item]'
    )

    expect([...items].map((item) => item.hasAttribute('data-task'))).toEqual([
      true,
      false,
      true,
    ])
  })

  it('renders a task list with disabled Shoreline checkboxes named by the item text', () => {
    const { container } = render(
      <AIMarkdown>{'- [x] done\n- [ ] todo'}</AIMarkdown>
    )

    expect(container.querySelector('ul[data-task-list]')).toBeTruthy()
    expect(
      container.querySelectorAll('[data-sl-ai-markdown-task-checkbox]')
    ).toHaveLength(2)

    const done = screen.getByRole('checkbox', { name: 'done' })
    const todo = screen.getByRole('checkbox', { name: 'todo' })

    expect(done).toBeChecked()
    expect(done).toBeDisabled()
    expect(todo).not.toBeChecked()
    expect(todo).toBeDisabled()
    expect(container.querySelector('label[data-sl-checkbox]')).toBeTruthy()
    expect(
      container.querySelectorAll('ul[data-task-list] > li[data-task]')
    ).toHaveLength(2)
    expect(container.querySelector('p label, p div')).toBeNull()
  })

  it('keeps cycling markers past three levels and inside a blockquote', () => {
    const nested = ['- 1', '  - 2', '    - 3', '      - 4', '        - 5'].join(
      '\n'
    )
    const { container } = render(<AIMarkdown>{nested}</AIMarkdown>)

    expect(
      container.querySelectorAll('ul[data-sl-ai-markdown-list]')
    ).toHaveLength(5)

    const quoted = render(<AIMarkdown>{'> - a'}</AIMarkdown>)

    expect(
      quoted.container.querySelector(
        'blockquote[data-sl-ai-markdown-blockquote] ul[data-sl-ai-markdown-list]'
      )
    ).toBeTruthy()
  })

  describe('task checkbox name', () => {
    it('names a flat item by its text', () => {
      render(<AIMarkdown>{'- [x] Step 1'}</AIMarkdown>)

      expect(screen.getByRole('checkbox', { name: 'Step 1' })).toBeChecked()
    })

    it('does not include the text of nested items', () => {
      render(
        <AIMarkdown>
          {'- [x] Step 1\n  - substep a\n  - substep b\n- [ ] Step 2\n'}
        </AIMarkdown>
      )

      expect(screen.getByRole('checkbox', { name: 'Step 1' })).toBeChecked()
      expect(screen.getByRole('checkbox', { name: 'Step 2' })).not.toBeChecked()
    })

    it('does not include a nested ordered list either', () => {
      render(<AIMarkdown>{'- [ ] Step 1\n  1. one\n  2. two\n'}</AIMarkdown>)

      expect(screen.getByRole('checkbox', { name: 'Step 1' })).toBeTruthy()
    })

    it('names a loose item by its first paragraph only', () => {
      render(
        <AIMarkdown>
          {'- [x] First paragraph\n\n  Second paragraph\n\n  - nested\n'}
        </AIMarkdown>
      )

      expect(
        screen.getByRole('checkbox', { name: 'First paragraph' })
      ).toBeTruthy()
    })

    it('flattens inline markup', () => {
      render(<AIMarkdown>{'- [ ] **bold** text and `code`'}</AIMarkdown>)

      expect(
        screen.getByRole('checkbox', { name: 'bold text and code' })
      ).toBeTruthy()
    })

    it('uses aria-label from the node, not aria-labelledby', () => {
      render(<AIMarkdown>{'- [ ] Step 1\n  - sub'}</AIMarkdown>)

      const box = screen.getByRole('checkbox', { name: 'Step 1' })

      expect(box.getAttribute('aria-label')).toBe('Step 1')
      expect(box.hasAttribute('aria-labelledby')).toBe(false)
    })

    it('keeps aria-labelledby when used without a node', () => {
      render(
        <ul>
          <AIMarkdownListItem className="task-list-item">
            <AIMarkdownTaskCheckbox />
            Direct
          </AIMarkdownListItem>
        </ul>
      )

      const box = screen.getByRole('checkbox', { name: 'Direct' })

      expect(box.hasAttribute('aria-label')).toBe(false)
      expect(box.getAttribute('aria-labelledby')).toBeTruthy()
    })
  })
})
