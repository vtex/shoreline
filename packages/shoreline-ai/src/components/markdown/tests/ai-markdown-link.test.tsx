import { renderToString } from 'react-dom/server'
import { hydrateRoot } from 'react-dom/client'
import {
  act,
  describe,
  expect,
  it,
  render,
  screen,
  vi,
} from '@vtex/shoreline-test-utils'

import { AIMarkdown } from '../ai-markdown'

describe('AIMarkdownLink', () => {
  it('opens an external link in a new tab safely', () => {
    render(<AIMarkdown>{'[x](https://other.example/a)'}</AIMarkdown>)
    const a = screen.getByRole('link', { name: 'x' })

    expect(a).toHaveAttribute('target', '_blank')
    expect(a).toHaveAttribute('rel', 'noopener noreferrer')
    expect(a).toHaveAttribute('data-sl-link')
    expect(a).toHaveAttribute('data-sl-ai-markdown-link')
  })

  it('keeps a relative link in the same tab', () => {
    render(<AIMarkdown>{'[x](/tasks)'}</AIMarkdown>)
    const a = screen.getByRole('link', { name: 'x' })

    expect(a).not.toHaveAttribute('target')
    expect(a).not.toHaveAttribute('rel')
  })

  it('treats an absolute URL of the page origin as internal after mount', () => {
    render(<AIMarkdown>{`[x](${window.location.origin}/tasks)`}</AIMarkdown>)
    const a = screen.getByRole('link', { name: 'x' })

    expect(a).not.toHaveAttribute('target')
    expect(a).not.toHaveAttribute('rel')
  })

  it('drops an unsafe href', () => {
    render(<AIMarkdown>{'[x](javascript:alert(1))'}</AIMarkdown>)
    const a = screen.getByText('x')

    expect(a).not.toHaveAttribute('href')
  })

  it.each([['[x]()'], ['[x][missing]']])('does not throw for %s', (source) => {
    const { container } = render(<AIMarkdown>{source}</AIMarkdown>)
    const a = container.querySelector('a')

    expect(container.textContent).toContain('x')
    expect(a?.hasAttribute('target') ?? false).toBe(false)
  })

  it('renders on the server as on the first client render', async () => {
    const source = `[x](${window.location.origin}/tasks)`
    const html = renderToString(<AIMarkdown>{source}</AIMarkdown>)

    expect(html).toContain('target="_blank"')

    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const host = document.createElement('div')
    host.innerHTML = html
    document.body.appendChild(host)

    await act(async () => {
      hydrateRoot(host, <AIMarkdown>{source}</AIMarkdown>)
    })

    expect(error).not.toHaveBeenCalled()
    expect(host.querySelector('a')).not.toHaveAttribute('target')

    error.mockRestore()
    host.remove()
  })
})
