import {
  act,
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  render,
  screen,
} from '@vtex/shoreline-test-utils'
import { createRef } from 'react'
import { vi } from 'vitest'

import { AIMessagesI18nProvider } from '../../messages/message-messages-context'
import { AIMarkdown } from '../ai-markdown'
import {
  AIMarkdownCodeBlock,
  AIMarkdownCodeBlockCopy,
} from '../ai-markdown-code-block'

const BLOCK = '[data-sl-ai-markdown-code-block]'
const JS = '```js\nconst a = 1\n```'

function setClipboard(value: unknown) {
  Object.defineProperty(navigator, 'clipboard', {
    value,
    configurable: true,
  })
}

describe('AIMarkdownCodeBlock', () => {
  it('renders a fenced block with a language as a code block with data-language', () => {
    const { container } = render(<AIMarkdown>{JS}</AIMarkdown>)
    const block = container.querySelector(BLOCK)

    expect(block).toHaveAttribute('data-language', 'js')
    expect(block?.querySelector('pre > code')).toHaveTextContent('const a = 1')
  })

  it('renders a fenced block with no language as a code block without data-language', () => {
    const { container } = render(<AIMarkdown>{'```\nplain\n```'}</AIMarkdown>)
    const block = container.querySelector(BLOCK)

    expect(block).not.toBeNull()
    expect(block).not.toHaveAttribute('data-language')
    expect(block?.querySelector('pre > code')).toHaveTextContent('plain')
  })

  it('renders indented code as a code block', () => {
    const { container } = render(<AIMarkdown>{'    indented\n'}</AIMarkdown>)
    const block = container.querySelector(BLOCK)

    expect(block).not.toBeNull()
    expect(block).not.toHaveAttribute('data-language')
    expect(block?.querySelector('pre > code')).toHaveTextContent('indented')
  })

  it('does not give the inner code of a block the inline attribute', () => {
    const { container } = render(<AIMarkdown>{JS}</AIMarkdown>)

    expect(container.querySelector('code')).not.toHaveAttribute(
      'data-sl-ai-markdown-inline-code'
    )
    expect(
      container.querySelector('[data-sl-ai-markdown-inline-code]')
    ).toBeNull()
  })

  it('forwards ref and props to the root div and never forwards node', () => {
    const ref = createRef<HTMLDivElement>()
    const { container } = render(
      <AIMarkdownCodeBlock
        ref={ref}
        data-x="1"
        {...({ node: { type: 'element' } } as Record<string, unknown>)}
      >
        <code>x</code>
      </AIMarkdownCodeBlock>
    )
    const block = container.querySelector(BLOCK)

    expect(block?.tagName).toBe('DIV')
    expect(ref.current).toBe(block)
    expect(block).toHaveAttribute('data-x', '1')
    expect(block).not.toHaveAttribute('node')
  })

  it('keeps a consumer pre override free of the inline attribute on its inner code', () => {
    const { container } = render(
      <AIMarkdown
        components={{
          pre: ({ children }) => <pre data-mine>{children}</pre>,
        }}
      >
        {JS}
      </AIMarkdown>
    )
    const code = container.querySelector('pre[data-mine] > code')

    expect(code).not.toBeNull()
    expect(container.querySelector(BLOCK)).toBeNull()
    // the css resets this attribute inside any pre: see ai-markdown-css.test
    expect(code).toHaveAttribute('data-sl-ai-markdown-inline-code')
  })

  it('renders no button with actions={null}', () => {
    render(
      <AIMarkdownCodeBlock actions={null}>
        <code>x</code>
      </AIMarkdownCodeBlock>
    )

    expect(screen.queryByRole('button')).toBeNull()
  })

  it('renders custom actions instead of the copy button', () => {
    render(
      <AIMarkdownCodeBlock actions={<span>mine</span>}>
        <code>x</code>
      </AIMarkdownCodeBlock>
    )

    expect(screen.getByText('mine')).toBeInTheDocument()
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('throws when the copy button is rendered outside a code block', () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

    expect(() => render(<AIMarkdownCodeBlockCopy />)).toThrow()
    errorSpy.mockRestore()
  })

  it('works with no i18n provider and uses the provider strings when there is one', () => {
    const { unmount } = render(<AIMarkdown>{JS}</AIMarkdown>)

    expect(screen.getByRole('button', { name: 'Copy code' })).toBeVisible()
    unmount()

    render(
      <AIMessagesI18nProvider messages={{ copyCode: 'Copy snippet' }}>
        <AIMarkdown>{JS}</AIMarkdown>
      </AIMessagesI18nProvider>
    )
    expect(
      screen.getByRole('button', { name: 'Copy snippet' })
    ).toBeInTheDocument()
  })

  describe('copy', () => {
    let writeText: ReturnType<typeof vi.fn>

    beforeEach(() => {
      vi.useFakeTimers({ shouldAdvanceTime: false })
      writeText = vi.fn().mockResolvedValue(undefined)
      setClipboard({ writeText })
    })

    afterEach(() => {
      vi.useRealTimers()
      setClipboard(undefined)
    })

    async function click(button: HTMLElement) {
      await act(async () => {
        button.click()
      })
    }

    it('copies the code and shows the copied name for 2 seconds', async () => {
      render(<AIMarkdown>{JS}</AIMarkdown>)
      const button = screen.getByRole('button', { name: 'Copy code' })

      await click(button)

      expect(writeText).toHaveBeenCalledTimes(1)
      expect(writeText).toHaveBeenCalledWith('const a = 1')
      expect(button).toHaveAccessibleName('Copied!')
      expect(button).toHaveAttribute('data-copied')
      expect(document.querySelector('[aria-live="polite"]')).toHaveTextContent(
        'Code copied'
      )

      act(() => {
        vi.advanceTimersByTime(1999)
      })
      expect(button).toHaveAccessibleName('Copied!')

      act(() => {
        vi.advanceTimersByTime(1)
      })
      expect(button).toHaveAccessibleName('Copy code')
      expect(button).not.toHaveAttribute('data-copied')
    })

    it('calls onCopied with the code', async () => {
      const onCopied = vi.fn()

      render(
        <AIMarkdownCodeBlock
          actions={<AIMarkdownCodeBlockCopy onCopied={onCopied} />}
        >
          <code>{'let b = 2\n'}</code>
        </AIMarkdownCodeBlock>
      )

      await click(screen.getByRole('button', { name: 'Copy code' }))

      expect(onCopied).toHaveBeenCalledTimes(1)
      expect(onCopied).toHaveBeenCalledWith('let b = 2')
    })

    it('removes only one trailing newline', async () => {
      render(
        <AIMarkdownCodeBlock>
          <code>{'a\n\n'}</code>
        </AIMarkdownCodeBlock>
      )

      await click(screen.getByRole('button', { name: 'Copy code' }))

      expect(writeText).toHaveBeenCalledWith('a\n')
    })

    it('does not copy when onClick prevents the default', async () => {
      const onCopied = vi.fn()

      render(
        <AIMarkdownCodeBlock
          actions={
            <AIMarkdownCodeBlockCopy
              onCopied={onCopied}
              onClick={(event) => event.preventDefault()}
            />
          }
        >
          <code>x</code>
        </AIMarkdownCodeBlock>
      )
      const button = screen.getByRole('button', { name: 'Copy code' })

      await click(button)

      expect(writeText).not.toHaveBeenCalled()
      expect(onCopied).not.toHaveBeenCalled()
      expect(button).not.toHaveAttribute('data-copied')
    })

    it('does nothing when the clipboard is missing', async () => {
      setClipboard(undefined)
      render(<AIMarkdown>{JS}</AIMarkdown>)
      const button = screen.getByRole('button', { name: 'Copy code' })

      await click(button)

      expect(button).not.toHaveAttribute('data-copied')
      expect(button).toHaveAccessibleName('Copy code')
    })

    it('does nothing when writeText rejects', async () => {
      writeText.mockRejectedValue(new Error('denied'))
      render(<AIMarkdown>{JS}</AIMarkdown>)
      const button = screen.getByRole('button', { name: 'Copy code' })

      await click(button)

      expect(button).not.toHaveAttribute('data-copied')
    })

    it('clears the pending timer when unmounted', async () => {
      const { unmount } = render(<AIMarkdown>{JS}</AIMarkdown>)

      await click(screen.getByRole('button', { name: 'Copy code' }))
      expect(vi.getTimerCount()).toBe(1)
      unmount()
      expect(vi.getTimerCount()).toBe(0)
    })

    it('shows markup-like code as text and copies it verbatim', async () => {
      const code = '<script>alert(1)</script>\nuse `tick` and ``double``'
      const source = `\`\`\`\`html\n${code}\n\`\`\`\``
      const { container } = render(<AIMarkdown>{source}</AIMarkdown>)

      expect(container.querySelector('script')).toBeNull()
      expect(container.querySelector('pre')).toHaveTextContent(
        '<script>alert(1)</script>'
      )

      await click(screen.getByRole('button', { name: 'Copy code' }))

      expect(writeText).toHaveBeenCalledWith(code)
    })

    it('keeps the copied state of an existing block when the source grows', async () => {
      const { rerender } = render(<AIMarkdown>{JS}</AIMarkdown>)
      const block = document.querySelector(BLOCK)
      const button = screen.getByRole('button', { name: 'Copy code' })

      await click(button)
      expect(button).toHaveAccessibleName('Copied!')

      rerender(<AIMarkdown>{`${JS}\n\nMore text after the block.`}</AIMarkdown>)

      expect(document.querySelector(BLOCK)).toBe(block)
      expect(screen.getByRole('button', { name: 'Copied!' })).toBe(button)
    })
  })
})
