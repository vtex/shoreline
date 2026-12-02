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
    expect(
      reasoning.rules.filter((rule) =>
        rule.selector.includes('[data-sl-ai-markdown-inline-code]')
      )
    ).toEqual([])
  })

  it('gives the list markers the caption-2 scale, variable first', () => {
    const rule = body(`${SCOPE} [data-sl-ai-markdown-list]`)

    expect(rule).toContain(
      'font: var(--sl-ai-markdown-text-font, var(--sl-text-caption-2-font))'
    )
    expect(rule).toContain(
      'letter-spacing: var(--sl-ai-markdown-text-letter-spacing, var(--sl-text-caption-2-letter-spacing))'
    )
    expect(weight(`${SCOPE} [data-sl-ai-markdown-list]`)).toBeGreaterThan(
      heaviestMarkdownRule('[data-sl-ai-markdown-list]', 'font')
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

  it('gives no scoped margin to an element an edge reset hits', () => {
    // A scoped margin may only apply where it is heavier than the reset, or
    // the element it targets cannot be the edge it resets.
    const resets = markdown.rules.filter((rule) =>
      /margin-block-(start|end)\s*:\s*0\s*;?\s*$/.test(rule.body.trim())
    )
    const startResets = resets.filter((r) =>
      r.body.includes('margin-block-start')
    )
    const endResets = resets.filter((r) => r.body.includes('margin-block-end'))

    expect(startResets.length).toBeGreaterThanOrEqual(2)
    expect(endResets.length).toBeGreaterThanOrEqual(2)

    const scoped = reasoning.rules.filter(
      (r) =>
        r.selector.includes(SCOPE) &&
        /margin-block-(start|end)\s*:/.test(r.body)
    )

    expect(scoped.length).toBeGreaterThan(0)
    for (const rule of scoped) {
      const isStart = rule.body.includes('margin-block-start')
      const edge = isStart
        ? ':nth-child(1)|:first-child'
        : ':nth-last-child(1)|:last-child'
      const excludesEdge = new RegExp(
        `:not\\((${edge.replace(/[()]/g, '\\$&')})\\)`
      ).test(rule.selector)

      for (const reset of isStart ? startResets : endResets) {
        // Either the scoped rule cannot match an edge element, or the reset
        // is strictly heavier. Equal weight would let the later file win.
        expect(
          excludesEdge || weight(reset.selector) > weight(rule.selector),
          `${rule.selector} vs ${reset.selector}`
        ).toBe(true)
      }
    }
  })

  it('makes every nested reset at least as heavy as every scoped margin', () => {
    const nested = markdown.rules.filter((r) => r.selector.includes('> :nth-'))
    const scoped = reasoning.rules.filter(
      (r) =>
        r.selector.includes(SCOPE) &&
        /margin-block-(start|end)\s*:/.test(r.body)
    )

    expect(nested.length).toBeGreaterThan(0)
    for (const reset of nested) {
      for (const rule of scoped) {
        expect(weight(reset.selector), reset.selector).toBeGreaterThanOrEqual(
          weight(rule.selector)
        )
      }
    }
  })

  it('shrinks bold text to caption-1, heavier than the markdown strong rule', () => {
    const STRONG = `${SCOPE} [data-sl-ai-markdown-strong]`
    const text = body(STRONG)
    const theirs = markdown.rules.filter(
      (r) =>
        r.selector.includes('[data-sl-ai-markdown-strong]') &&
        /(^|[\s;])font\s*:/.test(r.body)
    )

    expect(text).toContain(
      'font: var(--sl-ai-markdown-strong-font, var(--sl-text-caption-1-font))'
    )
    expect(text).toContain(
      'letter-spacing: var(--sl-text-caption-1-letter-spacing)'
    )
    expect(theirs.length).toBeGreaterThan(0)
    for (const rule of theirs) {
      expect(weight(STRONG), rule.selector).toBeGreaterThan(
        weight(rule.selector)
      )
    }
  })

  it('shrinks every table cell to caption-2 in the soft color, header cells included', () => {
    const TABLE = `${SCOPE} [data-sl-ai-markdown-table]`
    const header = `${TABLE} [data-sl-ai-markdown-table-header-cell][data-sl-table-header-cell]`
    const cell = `${TABLE} [data-sl-ai-markdown-table-cell][data-sl-table-cell]`
    const SOFT = 'color: var(--sl-ai-markdown-color, var(--sl-fg-base-soft))'
    // Shoreline's heaviest cell rule: [data-sl-table][sticky] [header-cell]
    // and [data-sl-table-cell][data-sl-align]
    const SHORELINE_WEIGHT = 3

    for (const [selector, name] of [
      [header, 'header'],
      [cell, 'cell'],
    ] as const) {
      const text = body(selector)

      expect(text, name).toContain(
        'font: var(--sl-ai-markdown-text-font, var(--sl-text-caption-2-font))'
      )
      expect(text, name).toContain(
        'letter-spacing: var(--sl-ai-markdown-text-letter-spacing, var(--sl-text-caption-2-letter-spacing))'
      )
      expect(text, name).toContain(SOFT)
      expect(weight(selector), name).toBeGreaterThan(SHORELINE_WEIGHT)
      for (const rule of markdown.rules.filter(
        (r) =>
          r.selector.includes('[data-sl-ai-markdown-table-') &&
          /(^|[\s;])font\s*:/.test(r.body) &&
          r.selector.includes(name === 'header' ? 'header-cell' : 'table-cell]')
      )) {
        expect(weight(selector), `${name} vs ${rule.selector}`).toBeGreaterThan(
          weight(rule.selector)
        )
      }
    }
  })

  it('has no caption-1 or first-cell rule for table cells', () => {
    for (const rule of reasoning.rules.filter((r) =>
      r.selector.includes('[data-sl-ai-markdown-table-')
    )) {
      expect(rule.selector).not.toMatch(/:nth-child|:first-child/)
      expect(rule.body).not.toContain('caption-1')
    }
  })

  it('keeps list items one space-1 apart in a step, above the answer gap', () => {
    const LIST = `${SCOPE} [data-sl-ai-markdown-list]`

    expect(body(LIST)).toContain(
      'gap: var(--sl-ai-markdown-list-gap, var(--sl-space-1))'
    )
    expect(weight(LIST)).toBeGreaterThan(
      heaviestMarkdownRule('[data-sl-ai-markdown-list]', 'gap')
    )
  })

  it('leaves the link color to ai-markdown.css: a link in a step is the accent too', () => {
    expect(
      reasoning.rules.filter((r) =>
        r.selector.includes('[data-sl-ai-markdown-link]')
      )
    ).toEqual([])
    expect(body(SCOPE)).not.toMatch(/(^|[\s;])text-decoration\s*:/)
  })

  it('keeps the gap above a block that follows text in a list item', () => {
    for (const rule of reasoning.rules) {
      if (!rule.selector.includes('[data-sl-ai-markdown-list-item-content]'))
        continue
      if (!/:(nth-child\(1\)|first-child)/.test(rule.selector)) continue
      expect(rule.body, rule.selector).not.toMatch(
        /margin(-block(-start)?)?\s*:\s*0\b/
      )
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
