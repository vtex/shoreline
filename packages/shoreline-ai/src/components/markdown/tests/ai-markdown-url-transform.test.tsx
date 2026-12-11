import { describe, expect, it, render, vi } from '@vtex/shoreline-test-utils'

import { AIMarkdown } from '../ai-markdown'
import { AIMarkdownProvider } from '../ai-markdown-provider'

const ONLY_ACME = (url: string) =>
  url.startsWith('https://acme.dev/') ? url : ''

describe('AIMarkdown urlTransform', () => {
  it('blanks an image from another host and keeps the allowed one', () => {
    const { container } = render(
      <AIMarkdown urlTransform={ONLY_ACME}>
        {'![a](https://evil.dev/?q=secret) ![b](https://acme.dev/x.png)'}
      </AIMarkdown>
    )
    const srcs = [...container.querySelectorAll('img')].map((img) =>
      img.getAttribute('src')
    )

    expect(srcs).toContain('https://acme.dev/x.png')
    expect(srcs).not.toContain('https://evil.dev/?q=secret')
    expect(srcs.filter((src) => src?.includes('evil'))).toHaveLength(0)
  })

  it('passes the key: href for links and src for images', () => {
    const calls: Array<[string, string, string]> = []
    const spy = (url: string, key: string, node: { tagName: string }) => {
      calls.push([url, key, node.tagName])
      return url
    }

    render(
      <AIMarkdown urlTransform={spy}>
        {'[l](https://a.dev) ![i](https://b.dev/i.png)'}
      </AIMarkdown>
    )

    expect(calls).toContainEqual(['https://a.dev', 'href', 'a'])
    expect(calls).toContainEqual(['https://b.dev/i.png', 'src', 'img'])
  })

  it('still drops a javascript: link when the custom function allows everything', () => {
    const { container } = render(
      <AIMarkdown urlTransform={(url) => url}>
        {'[x](javascript:alert(1)) [ok](https://ok.dev)'}
      </AIMarkdown>
    )
    const hrefs = [...container.querySelectorAll('a')].map((a) =>
      a.getAttribute('href')
    )

    expect(hrefs).not.toContain('javascript:alert(1)')
    expect(hrefs).toContain('https://ok.dev')
  })

  it('does not call the custom function for a URL the default blocked', () => {
    const custom = vi.fn((url: string) => url)

    render(
      <AIMarkdown urlTransform={custom}>
        {'[x](javascript:alert(1))'}
      </AIMarkdown>
    )

    expect(custom).not.toHaveBeenCalled()
  })

  it('lets the prop win over the provider', () => {
    const { container } = render(
      <AIMarkdownProvider urlTransform={() => 'https://provider.dev'}>
        <AIMarkdown urlTransform={() => 'https://prop.dev'}>
          {'[x](https://a.dev)'}
        </AIMarkdown>
      </AIMarkdownProvider>
    )

    expect(container.querySelector('a')?.getAttribute('href')).toBe(
      'https://prop.dev'
    )
  })

  it('applies the provider function when the prop is absent', () => {
    const { container } = render(
      <AIMarkdownProvider urlTransform={() => 'https://provider.dev'}>
        <AIMarkdown>{'[x](https://a.dev)'}</AIMarkdown>
      </AIMarkdownProvider>
    )

    expect(container.querySelector('a')?.getAttribute('href')).toBe(
      'https://provider.dev'
    )
  })

  it('lets the inner provider win over the outer one', () => {
    const { container } = render(
      <AIMarkdownProvider urlTransform={() => 'https://outer.dev'}>
        <AIMarkdownProvider urlTransform={() => 'https://inner.dev'}>
          <AIMarkdown>{'[x](https://a.dev)'}</AIMarkdown>
        </AIMarkdownProvider>
      </AIMarkdownProvider>
    )

    expect(container.querySelector('a')?.getAttribute('href')).toBe(
      'https://inner.dev'
    )
  })

  it('keeps the outer function when the inner provider sets none', () => {
    const { container } = render(
      <AIMarkdownProvider urlTransform={() => 'https://outer.dev'}>
        <AIMarkdownProvider>
          <AIMarkdown>{'[x](https://a.dev)'}</AIMarkdown>
        </AIMarkdownProvider>
      </AIMarkdownProvider>
    )

    expect(container.querySelector('a')?.getAttribute('href')).toBe(
      'https://outer.dev'
    )
  })

  it('keeps the default behavior with no custom function', () => {
    const { container } = render(
      <AIMarkdown>
        {'[x](javascript:alert(1)) [ok](https://ok.dev/a?b=1) ![i](/rel.png)'}
      </AIMarkdown>
    )
    const hrefs = [...container.querySelectorAll('a')].map((a) =>
      a.getAttribute('href')
    )

    expect(hrefs).not.toContain('javascript:alert(1)')
    expect(hrefs).toContain('https://ok.dev/a?b=1')
    expect(container.querySelector('img')?.getAttribute('src')).toBe('/rel.png')
  })

  it('does not re-render when the parent re-renders with the same function', () => {
    let calls = 0
    const P = ({ children }: { children?: React.ReactNode }) => {
      calls++
      return <p>{children}</p>
    }
    const components = { p: P }
    const transform = (url: string) => url
    const Parent = ({ n }: { n: number }) => (
      <div data-n={n}>
        <AIMarkdown components={components} urlTransform={transform}>
          {'same'}
        </AIMarkdown>
      </div>
    )

    const { rerender } = render(<Parent n={1} />)
    const before = calls
    rerender(<Parent n={2} />)

    expect(before).toBeGreaterThan(0)
    expect(calls).toBe(before)
  })

  it.each([[null], [undefined], ['']])(
    'a %j return from the custom function leaves no usable URL',
    (returned) => {
      const { container } = render(
        <AIMarkdown urlTransform={() => returned as string}>
          {'[x](https://a.dev) ![i](https://b.dev/i.png)'}
        </AIMarkdown>
      )

      expect(container.querySelector('a')?.getAttribute('href') || '').toBe('')
      expect(container.querySelector('img')?.getAttribute('src') || '').toBe('')
    }
  )
})
