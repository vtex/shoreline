import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const css = readFileSync(
  resolve(__dirname, '../components/ai-markdown.css'),
  'utf8'
)

/** The stylesheet with whitespace collapsed, so formatting does not matter. */
const flat = css
  .replace(/\s+/g, ' ')
  .replace(/\( /g, '(')
  .replace(/,? \)/g, ')')

const rules = [
  ...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g),
].map(([, selector, body]) => ({
  selector: selector.replace(/\s+/g, ' ').trim(),
  body,
}))

/** Returns the declaration block of every rule whose selector list has `selector` as an entry. */
function ruleFor(selector: string): string {
  return rules
    .filter((rule) =>
      rule.selector.split(',').some((part) => part.trim() === selector)
    )
    .map((rule) => rule.body)
    .join('\n')
}

const levels = [1, 2, 3, 4, 5, 6]

const TEXT_VARIABLES: Array<[string, string]> = [
  ['--sl-ai-markdown-max-width', 'none'],
  ['--sl-ai-markdown-color', 'var(--sl-fg-base)'],
  ['--sl-ai-markdown-block-gap', 'var(--sl-space-4)'],
  ['--sl-ai-markdown-block-gap-tight', 'var(--sl-space-2)'],
  ['--sl-ai-markdown-text-font', 'var(--sl-text-body-font)'],
  [
    '--sl-ai-markdown-text-letter-spacing',
    'var(--sl-text-body-letter-spacing)',
  ],
  ['--sl-ai-markdown-heading-font', 'var(--sl-text-display-3-font)'],
  [
    '--sl-ai-markdown-heading-letter-spacing',
    'var(--sl-text-display-3-letter-spacing)',
  ],
  ['--sl-ai-markdown-heading-space-top', 'var(--sl-space-4)'],
  ['--sl-ai-markdown-heading-space-bottom', 'var(--sl-space-2)'],
  ...levels.flatMap(
    (n): Array<[string, string]> => [
      [
        `--sl-ai-markdown-heading-${n}-font`,
        'var(--sl-ai-markdown-heading-font, var(--sl-text-display-3-font))',
      ],
      [
        `--sl-ai-markdown-heading-${n}-letter-spacing`,
        'var(--sl-ai-markdown-heading-letter-spacing, var(--sl-text-display-3-letter-spacing))',
      ],
      [
        `--sl-ai-markdown-heading-${n}-space-top`,
        'var(--sl-ai-markdown-heading-space-top, var(--sl-space-4))',
      ],
    ]
  ),
  ['--sl-ai-markdown-strong-font', 'var(--sl-text-emphasis-font)'],
  ['--sl-ai-markdown-blockquote-border-width', '0.1875rem'],
  ['--sl-ai-markdown-divider-space', 'var(--sl-space-2)'],
]

describe('ai-markdown.css contract', () => {
  it('keeps every rule inside @layer sl-components', () => {
    expect(css.trimStart().startsWith('@layer sl-components')).toBe(true)
    expect(css.match(/@layer/g)).toHaveLength(1)
  })

  it('never declares a --sl-ai-markdown-* property', () => {
    expect(css).not.toMatch(/--sl-ai-markdown-[a-z0-9-]+\s*:/)
  })

  it('uses no primitive token', () => {
    expect(css).not.toMatch(
      /--sl-(color|font-size|font-weight|line-height|letter-spacing|font-family)-/
    )
  })

  it('uses no hex color', () => {
    expect(css).not.toMatch(/#[0-9a-fA-F]{3,8}\b/)
  })

  it('has no bare tag selector outside a markdown scope', () => {
    for (const { selector } of rules) {
      if (selector.startsWith('@')) continue
      for (const part of selector.split(',')) {
        expect(part, part).toContain('[data-sl-ai-markdown')
      }
    }
  })

  it.each(TEXT_VARIABLES)('reads %s with its default', (name, fallback) => {
    expect(flat).toContain(`var(${name}, ${fallback})`)
  })

  it('matches the font variable defaults to the variants the elements pass', () => {
    expect(
      ruleFor(
        '[data-sl-ai-markdown] [data-sl-ai-markdown-heading][data-sl-heading]'
      )
    ).toContain('--sl-text-display-3-font')
    expect(
      ruleFor('[data-sl-ai-markdown] [data-sl-ai-markdown-text][data-sl-text]')
    ).toContain('--sl-text-body-font')
  })

  it('is a block container that keeps margins collapsing', () => {
    const root = ruleFor('[data-sl-ai-markdown]')

    expect(root).not.toMatch(/display:\s*(flex|grid)/)
    expect(root).toContain('overflow-wrap: anywhere')
  })
})
