import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

import { loadCss, weight } from './css-test-utils'

const css = readFileSync(
  resolve(__dirname, '../components/ai-reasoning.css'),
  'utf8'
)

function ruleBody(blocks: string[], selector: string): string {
  const joined = blocks.join('\n')
  const rules = [...joined.matchAll(/([^{}]+)\{([^{}]*)\}/g)]

  return rules
    .filter(([, selectors]) =>
      selectors.replace(/\s+/g, ' ').includes(selector)
    )
    .map(([, , body]) => body)
    .join('\n')
}

describe('ai-reasoning.css header', () => {
  it('drops the dots loader, the meta and the row rules', () => {
    expect(css).not.toContain('[data-sl-ai-dots-loader]')
    expect(css).not.toContain('[data-sl-ai-reasoning-meta]')
    expect(css).not.toContain('[data-sl-ai-reasoning-row]')
  })

  it('grows with a wrapping label: min-height, not a fixed height', () => {
    const header = ruleBody([css], '[data-sl-ai-reasoning-header] ')

    expect(header).toContain('min-height: var(--sl-space-5)')
    expect(header).not.toMatch(/(^|[^-])height:/)
  })

  it('colors the label, the elapsed time and the chevron with the soft foreground', () => {
    expect(ruleBody([css], '[data-sl-ai-reasoning-label]')).toContain(
      'color: var(--sl-fg-base-soft)'
    )
    expect(ruleBody([css], '[data-sl-ai-reasoning-elapsed]')).toContain(
      'color: var(--sl-fg-base-soft)'
    )
    expect(ruleBody([css], '[data-sl-ai-reasoning-trigger] ')).toContain(
      'color: var(--sl-fg-base-soft)'
    )
  })

  it('does not say the trigger sits left of the content', () => {
    // Comments wrap: compare the text with line breaks and stars removed.
    const prose = css.replace(/\s*\n\s*\*?\s*/g, ' ')

    expect(prose).not.toContain('sits left of the content')
  })

  it('darkens the chevron on hover with token colors', () => {
    const hover = ruleBody([css], '[data-sl-ai-reasoning-trigger]:hover')

    expect(hover).toContain('color: var(--sl-color-gray-9)')
    expect(hover).toContain('background: var(--sl-bg-muted-plain-hover)')
  })

  it('shows a keyboard focus ring on the chevron', () => {
    expect(
      ruleBody([css], '[data-sl-ai-reasoning-trigger]:focus-visible')
    ).toContain('box-shadow: var(--sl-focus-ring-base)')
  })

  it('skips the mark enter animation on the group that continues the pending header', () => {
    const glyph = ruleBody(
      [css],
      '[data-sl-ai-reasoning][data-continued] [data-sl-ai-working-mark]'
    )

    expect(glyph).toMatch(/animation:\s*none/)
  })
})

describe('ai-reasoning.css markdown inside a reasoning step', () => {
  const reasoning = loadCss('ai-reasoning.css')
  const markdown = loadCss('ai-markdown.css')
  const SCOPE = '[data-sl-ai-reasoning-content] [data-sl-ai-markdown]'
  const TEXT = `${SCOPE} [data-sl-ai-markdown-text][data-sl-text]`
  const ITEM = `${SCOPE} [data-sl-ai-markdown-list-item-content][data-sl-text]`
  const HEADING = `${SCOPE} [data-sl-ai-markdown-heading][data-sl-heading]`
  // Shoreline's own most specific Text / Heading rule: [data-sl-text][data-variant]
  const SHORELINE_WEIGHT = 2
  const levels = [1, 2, 3, 4, 5, 6]

  /** Declaration blocks of a selector, whitespace collapsed. */
  const body = (selector: string) =>
    reasoning
      .ruleFor(selector)
      .replace(/\s+/g, ' ')
      .replace(/\( /g, '(')
      .replace(/,? \)/g, ')')

  /** Heaviest ai-markdown.css rule that sets `property` on `hook`. */
  const heaviestMarkdownRule = (hook: string, property: string) =>
    Math.max(
      ...markdown.rules
        .filter(
          (rule) =>
            rule.selector.includes(hook) &&
            new RegExp(`(^|[\\s;])${property}\\s*:`).test(rule.body)
        )
        .map((rule) => weight(rule.selector))
    )

  it('sets reasoning defaults for markdown text through the consumer variable first', () => {
    for (const selector of [TEXT, ITEM]) {
      const text = body(selector)

      expect(text, selector).toContain(
        'font: var(--sl-ai-markdown-text-font, var(--sl-text-caption-2-font))'
      )
      expect(text, selector).toContain(
        'letter-spacing: var(--sl-ai-markdown-text-letter-spacing, var(--sl-text-caption-2-letter-spacing))'
      )
    }
  })

  it('uses caption-1 for headings of every level, keeping the per-level chain', () => {
    for (const n of levels) {
      const text = body(`${HEADING}[data-level="${n}"]`)

      expect(text, `level ${n}`).toContain(
        `font: var(--sl-ai-markdown-heading-${n}-font, var(--sl-ai-markdown-heading-font, var(--sl-text-caption-1-font))`
      )
    }
    expect(reasoning.flat).not.toContain('--sl-text-display')
  })

  it('colors the markdown root with the soft foreground unless the consumer sets one', () => {
    expect(body(SCOPE)).toContain(
      'color: var(--sl-ai-markdown-color, var(--sl-fg-base-soft))'
    )
    const root = markdown.rules.find(
      (rule) => rule.selector === '[data-sl-ai-markdown]'
    )

    expect(root?.body).toContain('color: var(--sl-ai-markdown-color')
    expect(weight(SCOPE)).toBeGreaterThan(weight('[data-sl-ai-markdown]'))
  })

  it('defaults block gap and heading spaces to space-2 through the consumer variables', () => {
    expect(body(`${TEXT}:not(:last-child)`)).toContain(
      'margin-block-end: var(--sl-ai-markdown-block-gap, var(--sl-space-2))'
    )
    expect(body(`${HEADING}:not(:last-child)`)).toContain(
      'margin-block-end: var(--sl-ai-markdown-heading-space-bottom, var(--sl-space-2)'
    )
    for (const n of levels) {
      const text = body(`${HEADING}[data-level="${n}"]:not(:first-child)`)

      expect(text, `level ${n}`).toContain(
        `margin-block-start: var(--sl-ai-markdown-heading-${n}-space-top, var(--sl-ai-markdown-heading-space-top, var(--sl-space-2))`
      )
    }
  })

  it('sets code blocks in caption-2 with the code font family', () => {
    const pre = body(`${SCOPE} [data-sl-ai-markdown-code-block] pre`)

    expect(pre).toContain('font: var(--sl-text-caption-2-font)')
    expect(pre).toContain('--sl-ai-markdown-code-font-family')
  })

  it('leaves inline code, already caption-2 in ai-markdown.css, without a heavier rule', () => {
    expect(
      markdown.ruleFor(
        '[data-sl-ai-markdown] [data-sl-ai-markdown-inline-code]'
      )
    ).toContain('font: var(--sl-text-caption-2-font)')
    expect(css).not.toContain('[data-sl-ai-markdown-inline-code] {')
  })

  it('sets table cells in caption-2', () => {
    const cell = `${SCOPE} [data-sl-ai-markdown-table] [data-sl-ai-markdown-table-cell][data-sl-table-cell]:not(:nth-child(1))`

    expect(body(cell)).toContain(
      'font: var(--sl-ai-markdown-text-font, var(--sl-text-caption-2-font))'
    )
  })

  it('out-specifies the markdown rule and Shoreline for every retargeted font', () => {
    const targets: Array<[string, string, string]> = [
      ['text', '[data-sl-ai-markdown-text]', 'font'],
      ['text', '[data-sl-ai-markdown-text]', 'letter-spacing'],
      ['text', '[data-sl-ai-markdown-text]', 'margin'],
      ['item', '[data-sl-ai-markdown-list-item-content]', 'font'],
      ['item', '[data-sl-ai-markdown-list-item-content]', 'letter-spacing'],
      ['heading', '[data-sl-ai-markdown-heading]', 'font'],
      ['heading', '[data-sl-ai-markdown-heading]', 'margin'],
      ['cell', '[data-sl-ai-markdown-table-cell]', 'font'],
      ['pre', '[data-sl-ai-markdown-code-block] pre', 'font'],
    ]

    for (const [name, hook, property] of targets) {
      const mine = reasoning.rules.filter(
        (rule) =>
          rule.selector.includes('[data-sl-ai-reasoning-content]') &&
          rule.selector.includes(hook) &&
          (property === 'margin'
            ? /margin-block-(start|end)\s*:/.test(rule.body)
            : new RegExp(`(^|[\\s;])${property}\\s*:`).test(rule.body))
      )

      expect(mine.length, `${name} ${property}`).toBeGreaterThan(0)
      const theirs = heaviestMarkdownRule(hook, property)

      for (const rule of mine) {
        expect(weight(rule.selector), rule.selector).toBeGreaterThan(theirs)
        expect(weight(rule.selector), rule.selector).toBeGreaterThan(
          SHORELINE_WEIGHT
        )
      }
    }
  })

  it('keeps the first and last child resets of ai-markdown.css above the scoped margins', () => {
    // A scoped margin on an edge child would undo the reset, so every
    // scoped margin excludes that edge.
    for (const rule of reasoning.rules.filter(
      (r) =>
        r.selector.includes(SCOPE) &&
        /margin-block-(start|end)\s*:/.test(r.body)
    )) {
      expect(rule.selector).toMatch(/:not\(:(first|last)-child\)/)
    }
  })

  it('declares no --sl-ai-markdown-* property and uses semantic tokens only', () => {
    expect(reasoning.css).not.toMatch(/^\s*--sl-ai-markdown-[a-z0-9-]*\s*:/m)
    expect(reasoning.css).not.toMatch(
      /--sl-(font-size|font-weight|line-height|letter-spacing|font-family)-/
    )
  })

  it('adds no space between steps on top of the paragraph gap', () => {
    // Steps are separated by the content flex gap; paragraphs of one step by
    // the markdown margin. The last block of a step has no margin (edge reset).
    expect(body('[data-sl-ai-reasoning-content]')).toContain(
      'gap: var(--sl-space-2)'
    )
    expect(markdown.flat).toContain(
      '[data-sl-ai-markdown] > :last-child:last-child:last-child { margin-block-end: 0; }'
    )
  })
})
