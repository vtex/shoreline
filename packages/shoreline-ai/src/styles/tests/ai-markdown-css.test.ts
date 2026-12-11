import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { describe, expect, it } from 'vitest'

import { loadCss, weight } from './css-test-utils'

const { css, flat, rules, ruleFor } = loadCss('ai-markdown.css')

const levels = [1, 2, 3, 4, 5, 6]

// Space above a heading by level, as measured on the design reference:
// 40px for h1 and h6, 32px for h2, 24px for h3 to h5.
const HEADING_SPACE: Record<number, number> = {
  1: 10,
  2: 8,
  3: 6,
  4: 6,
  5: 6,
  6: 10,
}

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
  ['--sl-ai-markdown-heading-space-top', 'var(--sl-space-6)'],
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
        `var(--sl-ai-markdown-heading-space-top, var(--sl-space-${HEADING_SPACE[n]}))`,
      ],
    ]
  ),
  ['--sl-ai-markdown-strong-font', 'var(--sl-text-emphasis-font)'],
  ['--sl-ai-markdown-blockquote-border-width', '0.1875rem'],
  ['--sl-ai-markdown-divider-space', 'var(--sl-space-2)'],
  ['--sl-ai-markdown-list-indent', 'var(--sl-space-6)'],
  ['--sl-ai-markdown-list-gap', 'var(--sl-space-2)'],
  ['--sl-ai-markdown-link-color', 'var(--sl-fg-accent)'],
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

  describe('lists', () => {
    const LIST = '[data-sl-ai-markdown] [data-sl-ai-markdown-list]'
    const ITEM = '[data-sl-ai-markdown] [data-sl-ai-markdown-list-item]'

    it('lays the list out as a column with the gap and indent variables', () => {
      const body = ruleFor(LIST)

      expect(body).toMatch(/display:\s*flex/)
      expect(body).toMatch(/flex-direction:\s*column/)
      expect(body).toContain(
        'gap: var(--sl-ai-markdown-list-gap, var(--sl-space-2))'
      )
      expect(body).toContain(
        'padding-inline-start: var(--sl-ai-markdown-list-indent, var(--sl-space-6))'
      )
    })

    it('gives a task list the marker and the indent of a normal list', () => {
      for (const rule of rules.filter((r) =>
        r.selector.includes('[data-task-list]')
      )) {
        expect(rule.body).not.toMatch(/list-style(-type)?:\s*none/)
        expect(rule.body).not.toMatch(/padding-inline-start:\s*0\s*;/)
      }
      expect(flat).not.toContain(':not([data-task-list])')
      expect(
        ruleFor('[data-sl-ai-markdown] [data-sl-ai-markdown-list]')
      ).toContain('padding-inline-start')
    })

    it('cycles the unordered markers by depth and keeps square below', () => {
      const L = '[data-sl-ai-markdown-list]'
      const U = '[data-type="unordered"]'
      const R = '[data-sl-ai-markdown]'

      expect(ruleFor(`${R} ${L}[data-type="ordered"]`)).toContain(
        'list-style-type: decimal'
      )
      expect(ruleFor(`${R} ${L}${U}`)).toContain('list-style-type: disc')
      expect(ruleFor(`${R} ${L} ${L}${U}`)).toContain('list-style-type: circle')
      expect(ruleFor(`${R} ${L} ${L} ${L}${U}`)).toContain(
        'list-style-type: square'
      )
    })

    it('applies the unordered marker rules to a task list too', () => {
      const markerRules = rules.filter((rule) =>
        /list-style-type:\s*(disc|circle|square)/.test(rule.body)
      )

      expect(markerRules).toHaveLength(3)
      for (const rule of markerRules) {
        expect(rule.selector).not.toContain('data-task')
        expect(rule.selector).toContain('[data-type="unordered"]')
      }
    })

    it('applies the text font variables to the content of a list item', () => {
      const body = ruleFor(
        '[data-sl-ai-markdown] [data-sl-ai-markdown-list-item-content][data-sl-text]'
      )

      expect(body).toContain(
        'font: var(--sl-ai-markdown-text-font, var(--sl-text-body-font))'
      )
      expect(body).toContain('--sl-ai-markdown-text-letter-spacing')
      expect(body).toContain('color: inherit')
      expect(body).not.toMatch(/margin/)
    })

    it('does not add a bottom margin to a list item (the gap comes from the list)', () => {
      const body = ruleFor(ITEM)

      expect(body).toContain('padding-inline-start: var(--sl-space-1)')
      expect(body).not.toMatch(/margin-bottom/)
      expect(body).not.toMatch(/margin-block(-end)?\s*:\s*(?!0)/)
    })

    it('gives the list markers the text font, variable first', () => {
      const body = ruleFor(LIST)

      expect(body).toContain(
        'font: var(--sl-ai-markdown-text-font, var(--sl-text-body-font))'
      )
      expect(body).toMatch(
        /letter-spacing:\s*var\(\s*--sl-ai-markdown-text-letter-spacing,\s*var\(--sl-text-body-letter-spacing\)\s*\)/
      )
    })

    describe('task checkbox', () => {
      // The markdown attribute lands on the hidden input; the label is the
      // Shoreline root, a flex block by default.
      const TASK =
        '[data-sl-ai-markdown] [data-sl-ai-markdown-list-item][data-task]'
      const LABEL = `${TASK} [data-sl-checkbox]`
      const CONTENT = `${TASK} > [data-sl-ai-markdown-list-item-content]`

      it('sits inline with the text, centered on the line', () => {
        const body = ruleFor(LABEL)

        expect(body).toMatch(/display:\s*inline-flex/)
        expect(body).toMatch(/vertical-align:\s*middle/)
      })

      it('keeps a space-2 gap before the text, with no hanging indent or literal', () => {
        expect(ruleFor(LABEL)).toContain('margin-inline-end: var(--sl-space-2)')

        const taskRules = rules.filter((r) => r.selector.includes('data-task'))

        expect(taskRules.length).toBeGreaterThan(0)
        for (const rule of taskRules) {
          expect(rule.body).not.toContain('1.25rem')
          expect(rule.body).not.toContain('0.25em')
          expect(rule.body).not.toMatch(/padding-inline-start|margin-inline:/)
        }
        expect(rules.filter((r) => r.selector === CONTENT)).toHaveLength(0)
      })

      it('out-specifies the Shoreline checkbox root', () => {
        // [data-sl-checkbox] is one attribute
        expect(weight(LABEL)).toBeGreaterThan(1)
      })

      it('rounds the box to half of the radius token, through its variable', () => {
        const BOX = `${LABEL} [data-sl-checkbox-input]`

        expect(
          ruleFor(BOX)
            .replace(/\s+/g, ' ')
            .replace(/\( /g, '(')
            .replace(/,? \)/g, ')')
        ).toContain(
          'border-radius: var(--sl-ai-markdown-task-checkbox-radius, calc(var(--sl-radius-1) / 2))'
        )
        // Shoreline sets the radius once, on [data-sl-checkbox-input], with
        // the state variants only changing border and shadow.
        const SHORELINE_BOX_WEIGHT = 1

        expect(weight(BOX)).toBeGreaterThan(SHORELINE_BOX_WEIGHT)
      })

      it('does not change the size of the box', () => {
        for (const rule of rules.filter((r) =>
          r.selector.includes('[data-sl-checkbox-input]')
        )) {
          expect(rule.body).not.toMatch(/(^|[\s;])(width|height)\s*:/)
        }
      })

      it('has no rule on the hidden input', () => {
        expect(flat).not.toMatch(/\[data-sl-ai-markdown-task-checkbox\]\s*\{/)
      })
    })
  })

  describe('tables', () => {
    const R = '[data-sl-ai-markdown]'
    const TABLE = `${R} [data-sl-ai-markdown-table]`
    const CELLS = `${TABLE} [data-sl-ai-markdown-table-cell]`

    it('scrolls horizontally inside the wrapper', () => {
      const body = ruleFor(TABLE)

      expect(body).toContain('overflow-x: auto')
      expect(body).toContain(
        'margin-block: var(--sl-ai-markdown-block-gap-tight, var(--sl-space-2))'
      )
    })

    it('sizes the Shoreline table to its content', () => {
      const body = ruleFor(`${TABLE} [data-sl-table]`)

      expect(body).toContain('width: max-content')
      expect(body).toContain('min-width: 100%')
    })

    it('never caps a column at max-content, or min-width could not stretch it', () => {
      expect(css).not.toMatch(/minmax\([^)]*max-content\)/)
    })

    it('wraps the cell text and caps its width on the content, not on the cell', () => {
      for (const cell of ['cell', 'header-cell']) {
        const body = ruleFor(
          `${TABLE} [data-sl-ai-markdown-table-${cell}][data-sl-table-${cell}]`
        )

        expect(body, cell).toContain('white-space: normal')
      }

      const content = ruleFor(
        `${TABLE} [data-sl-ai-markdown-table-cell-content]`
      )

      expect(content).toContain('max-width: 20rem')
      expect(content).toContain('min-width: 0')
      expect(content).toContain('white-space: normal')
    })

    it('never sets max-width on a cell itself, or it would stop short of its stretched track', () => {
      const offenders = rules.filter(
        (rule) =>
          /(^|[\s;])max-width\s*:/.test(rule.body) &&
          /\[data-sl-ai-markdown-table-(header-)?cell\](?!-)/.test(
            rule.selector
          )
      )

      expect(offenders).toEqual([])
    })

    it('gives header cells and body cells the text font, regular weight', () => {
      for (const kind of ['header-cell', 'cell']) {
        const body = ruleFor(
          `${TABLE} [data-sl-ai-markdown-table-${kind}][data-sl-table-${kind}]`
        )

        expect(body, kind).toContain(
          'font: var(--sl-ai-markdown-text-font, var(--sl-text-body-font))'
        )
        expect(body, kind).toContain('--sl-ai-markdown-text-letter-spacing')
      }
    })

    it('never gives a table cell the action or the emphasis font', () => {
      const cellRules = rules.filter((rule) =>
        rule.selector.includes('[data-sl-ai-markdown-table-')
      )

      expect(cellRules.length).toBeGreaterThan(0)
      for (const rule of cellRules) {
        expect(rule.body, rule.selector).not.toMatch(
          /--sl-text-(action|emphasis)-/
        )
      }
    })

    it('has no first-cell rule: the first column is a body cell like the others', () => {
      expect(
        rules.filter(
          (rule) =>
            rule.selector.includes('[data-sl-ai-markdown-table-') &&
            /:nth-child|:first-child/.test(rule.selector)
        )
      ).toEqual([])
    })

    it('centers the cells that the source centers', () => {
      for (const cell of ['cell', 'header-cell']) {
        const body = ruleFor(
          `${TABLE} [data-sl-ai-markdown-table-${cell}][data-align="center"]`
        )

        expect(body, cell).toContain('justify-content: center')
        expect(body, cell).toContain('text-align: center')
      }
    })

    it('lets --sl-ai-markdown-color reach the cells, with the Shoreline color as default', () => {
      // Shoreline: [data-sl-table-cell] and [data-sl-table-header-cell] set
      // their own color (fg-base and fg-base-soft), weight 1; the sticky
      // header rule is [data-sl-table][data-...] [data-sl-table-header-cell],
      // weight 3.
      const SHORELINE_STICKY_HEADER_WEIGHT = 3
      const reasoning = loadCss('ai-reasoning.css')
      const cases = [
        ['header-cell', 'var(--sl-ai-markdown-color, var(--sl-fg-base-soft))'],
        ['cell', 'var(--sl-ai-markdown-color, var(--sl-fg-base))'],
      ] as const

      for (const [kind, color] of cases) {
        const selector = `${TABLE} [data-sl-ai-markdown-table-${kind}][data-sl-table-${kind}]`

        expect(ruleFor(selector), kind).toContain(`color: ${color}`)
        expect(weight(selector), kind).toBeGreaterThan(
          SHORELINE_STICKY_HEADER_WEIGHT
        )
      }

      // The reasoning cell rules re-apply the variable and outweigh the base.
      const base = weight(
        `${TABLE} [data-sl-ai-markdown-table-cell][data-sl-table-cell]`
      )
      const reasoningCells = reasoning.rules.filter((rule) =>
        rule.selector.includes('[data-sl-ai-markdown-table-')
      )

      expect(reasoningCells.length).toBeGreaterThan(0)
      for (const rule of reasoningCells) {
        expect(rule.body).toContain('color: var(--sl-ai-markdown-color')
        expect(weight(rule.selector), rule.selector).toBeGreaterThan(base)
      }
    })

    it('keeps every table rule that overrides Shoreline more specific than it', () => {
      // Shoreline's most specific own rule for a cell:
      // [data-sl-table-cell][data-sl-align="start"]
      const SHORELINE_WEIGHT = 2
      const overrides = rules.filter(
        (rule) =>
          rule.selector.includes('[data-sl-ai-markdown-table-') &&
          /(^|[\s;])(font|letter-spacing|white-space|max-width|justify-content|text-align)\s*:/.test(
            rule.body
          )
      )

      expect(overrides.length).toBeGreaterThanOrEqual(4)
      for (const rule of overrides) {
        expect(weight(rule.selector), rule.selector).toBeGreaterThan(
          SHORELINE_WEIGHT
        )
      }
    })
  })

  describe('links', () => {
    const LINK =
      '[data-sl-ai-markdown] [data-sl-ai-markdown-link][data-sl-link]'
    // Shoreline's own rule, in both themes: [data-sl-link]
    const SHORELINE_LINK_WEIGHT = 1

    it('takes size, line height and letter spacing from the surrounding text', () => {
      const body = ruleFor(LINK)

      expect(body).toContain('font-size: inherit')
      expect(body).toContain('line-height: inherit')
      expect(body).toContain('letter-spacing: inherit')
      expect(body).not.toMatch(/(^|[\s;])font\s*:/)
    })

    it('outweighs the Shoreline link selector', () => {
      expect(weight(LINK)).toBeGreaterThan(SHORELINE_LINK_WEIGHT)
    })

    it('is the accent color with no underline at rest, and keeps it when visited', () => {
      const accent =
        'color: var(--sl-ai-markdown-link-color, var(--sl-fg-accent))'

      expect(ruleFor(LINK)).toContain(accent)
      expect(ruleFor(LINK)).toContain('text-decoration: none')
      expect(ruleFor(`${LINK}:visited`)).toContain(accent)
      expect(ruleFor(`${LINK}:visited`)).toContain('text-decoration: none')
    })

    it('takes the hover accent on hover and focus, and underlines on hover only', () => {
      const hover =
        'color: var(--sl-ai-markdown-link-color, var(--sl-fg-accent-hover))'

      expect(ruleFor(`${LINK}:hover`)).toContain(hover)
      expect(ruleFor(`${LINK}:focus`)).toContain(hover)

      expect(ruleFor(`${LINK}:hover`)).toContain('text-decoration: underline')
      expect(ruleFor(`${LINK}:focus`)).not.toContain('text-decoration')

      // Only the hover rule underlines.
      const underlining = rules.filter(
        (rule) =>
          rule.selector.includes('[data-sl-ai-markdown-link]') &&
          /text-decoration:\s*underline/.test(rule.body)
      )

      expect(underlining.map((rule) => rule.selector)).toEqual([
        `${LINK}:hover`,
      ])
    })

    it('does not touch the focus ring of the theme', () => {
      const linkRules = rules.filter((rule) =>
        rule.selector.includes('[data-sl-ai-markdown-link]')
      )

      for (const rule of linkRules) {
        expect(rule.selector).not.toContain(':focus-visible')
        expect(rule.body).not.toMatch(/box-shadow|outline/)
      }
    })

    it('outweighs every color state both themes pin on [data-sl-link]', () => {
      // Real selectors, read from the theme sources: [data-sl-link] with
      // :hover, :focus, :visited, :visited:hover, :visited:focus.
      const themes = ['sunrise', 'horizon'].map((theme) =>
        readFileSync(
          resolve(
            __dirname,
            `../../../../shoreline/src/themes/${theme}/components/link.css`
          ),
          'utf8'
        )
      )

      // Nesting: the heaviest state is `&:visited { &:hover }` = 3 pieces.
      for (const source of themes) {
        expect(source).toContain('&:visited')
        expect(source).toContain('&:hover')
      }
      const THEME_HEAVIEST_STATE = weight('[data-sl-link]:visited:hover')

      for (const state of ['', ':visited', ':hover', ':focus']) {
        const selector = `${LINK}${state}`

        // A visited link that is hovered matches `:visited` and `:hover`; the
        // later rule of equal weight is the hover one.
        expect(weight(selector), selector).toBeGreaterThan(
          THEME_HEAVIEST_STATE - (state === '' ? 1 : 0)
        )
      }
      expect(
        rules.findIndex((r) => r.selector.includes(`${LINK}:hover`))
      ).toBeGreaterThan(
        rules.findIndex((r) => r.selector === `${LINK}:visited`)
      )
    })
  })

  describe('code', () => {
    const INLINE = '[data-sl-ai-markdown] [data-sl-ai-markdown-inline-code]'
    const BLOCK = '[data-sl-ai-markdown] [data-sl-ai-markdown-code-block]'
    const COPY = '[data-sl-ai-markdown] [data-sl-ai-markdown-code-block-copy]'

    it('reads the code font family, background and max height with their defaults', () => {
      expect(flat).toContain(
        '--sl-ai-markdown-code-font-family, ui-monospace, SFMono-Regular, Menlo, Consolas, monospace)'
      )
      expect(flat).toContain(
        '--sl-ai-markdown-code-bg, var(--sl-bg-base-soft))'
      )
      expect(flat).toContain('--sl-ai-markdown-code-block-max-height, 40rem)')
    })

    it('never declares a code variable in the package css', () => {
      expect(css).not.toMatch(/^\s*--sl-ai-markdown-code[\w-]*\s*:/m)
    })

    it('styles inline code with caption-2 in the sans family of the theme, with 2px beside it', () => {
      const body = ruleFor(INLINE)

      expect(body).toMatch(/font:\s*var\(--sl-text-caption-2-font\)/)
      expect(body).not.toMatch(/font-family/)
      expect(body).not.toContain('--sl-ai-markdown-code-font-family')
      expect(body).toContain('--sl-ai-markdown-code-bg')
      expect(body).toContain('color: var(--sl-fg-base-soft)')
      expect(body).toContain('padding: var(--sl-space-05) var(--sl-space-1)')
      expect(body).toContain('margin-inline: var(--sl-space-05)')
      expect(body).toContain('border-radius: var(--sl-radius-1)')
    })

    it('applies the code font family to code blocks only', () => {
      const users = rules.filter((rule) =>
        rule.body.includes('--sl-ai-markdown-code-font-family')
      )

      expect(users.map((rule) => rule.selector)).toEqual([`${BLOCK} pre`])
    })

    it('styles the block root and its pre', () => {
      const root = ruleFor(BLOCK)
      const pre = ruleFor(`${BLOCK} pre`)

      expect(root).toContain('position: relative')
      expect(root).toContain('max-width: 100%')
      expect(root).toContain('--sl-ai-markdown-block-gap-tight')
      expect(pre).toMatch(/font:\s*var\(--sl-text-body-font\)/)
      expect(pre.indexOf('font-family')).toBeGreaterThan(pre.indexOf('font:'))
      expect(pre).toContain('color: var(--sl-fg-base)')
      expect(pre).toContain('padding: var(--sl-space-4)')
      expect(pre).toContain('border-radius: var(--sl-radius-1)')
      expect(pre).toContain('overflow: auto')
      expect(pre).toContain('--sl-ai-markdown-code-block-max-height')
      expect(pre).toContain('tab-size: 2')
      expect(pre).toContain('white-space: pre')
    })

    it('resets the inline look of the code inside a block', () => {
      const body = ruleFor(`${BLOCK} code`)

      expect(body).toMatch(/background:\s*none|background:\s*transparent/)
      expect(body).toContain('padding: 0')
      expect(body).toContain('border-radius: 0')
    })

    it('resets the inline look of inline code inside any pre, with more weight than the inline rule', () => {
      const selector =
        '[data-sl-ai-markdown] pre [data-sl-ai-markdown-inline-code]'
      const body = ruleFor(selector)

      expect(body).toContain('font: inherit')
      expect(body).toMatch(/background:\s*none/)
      expect(body).toContain('color: inherit')
      expect(body).toContain('padding: 0')
      expect(body).toContain('margin-inline: 0')
      expect(body).toContain('border-radius: 0')
      // `weight` counts classes only; the `pre` type selector adds (0,0,1), so
      // this rule is also more specific, and it comes later in the source.
      expect(weight(selector)).toBeGreaterThanOrEqual(weight(INLINE))
      expect(selector).toContain(' pre ')
      expect(
        rules.findIndex((rule) => rule.selector === selector)
      ).toBeGreaterThan(rules.findIndex((rule) => rule.selector === INLINE))
    })

    it('shows the copy button on hover, focus and touch devices', () => {
      expect(ruleFor(COPY)).toContain('opacity: 0')
      expect(ruleFor(COPY)).toContain('position: absolute')
      expect(ruleFor(COPY)).toContain('inset-block-start: var(--sl-space-2)')
      expect(ruleFor(COPY)).toContain('inset-inline-end: var(--sl-space-2)')
      expect(css).toMatch(
        /\[data-sl-ai-markdown-code-block\]:hover\s+\[data-sl-ai-markdown-code-block-copy\][^{]*\{[^}]*opacity: 1/
      )
      expect(css).toMatch(
        /\[data-sl-ai-markdown-code-block\]:focus-within\s+\[data-sl-ai-markdown-code-block-copy\][^{]*\{[^}]*opacity: 1/
      )
      expect(flat).toMatch(
        /@media \(hover: none\) \{[^@]*\[data-sl-ai-markdown-code-block-copy\][^{]*\{ opacity: 1/
      )
    })

    it('keeps the button visible while it has focus, and removes the transition for reduced motion', () => {
      expect(flat).toMatch(
        /\[data-sl-ai-markdown-code-block-copy\]:focus-visible[^{]*\{[^}]*opacity: 1/
      )
      expect(ruleFor(COPY)).toContain('transition: opacity')
      expect(flat).toMatch(
        /@media \(prefers-reduced-motion: reduce\) \{[^@]*\[data-sl-ai-markdown-code-block-copy\][^{]*\{ transition: none/
      )
    })
  })

  describe('edge margin reset', () => {
    const FIRST = '[data-sl-ai-markdown] > :first-child:first-child:first-child'
    const LAST = '[data-sl-ai-markdown] > :last-child:last-child:last-child'

    const marginRules = rules.filter(
      (rule) =>
        /(^|[\s;])margin(-block(-start|-end)?)?\s*:/.test(rule.body) &&
        !rule.selector.includes(':first-child:first-child') &&
        !rule.selector.includes(':last-child:last-child') &&
        !rule.selector.includes(':nth-child(1):nth-child(1)') &&
        !rule.selector.includes(':nth-last-child(1):nth-last-child(1)')
    )
    const indexOf = (selector: string) =>
      rules.findIndex((rule) => rule.selector === selector)

    it('declares the exact reset selectors', () => {
      expect(ruleFor(FIRST)).toContain('margin-block-start: 0')
      expect(ruleFor(LAST)).toContain('margin-block-end: 0')
    })

    it('comes after every rule that sets a margin', () => {
      expect(marginRules.length).toBeGreaterThan(0)
      for (const idx of [indexOf(FIRST), indexOf(LAST)]) {
        expect(idx).toBeGreaterThan(
          rules.indexOf(marginRules[marginRules.length - 1])
        )
      }
    })

    it('is at least as specific as the most specific margin rule', () => {
      const strongest = Math.max(...marginRules.map((r) => weight(r.selector)))

      expect(weight(FIRST)).toBeGreaterThanOrEqual(strongest)
      expect(weight(LAST)).toBeGreaterThanOrEqual(strongest)
    })

    describe('nested edges', () => {
      const CONTAINERS = [
        '[data-sl-ai-markdown] [data-sl-ai-markdown-blockquote]',
        '[data-sl-ai-markdown] [data-sl-ai-markdown-list-item-content]',
      ]
      const nested = (property: string) =>
        rules.filter(
          (rule) =>
            CONTAINERS.some((c) => rule.selector.includes(`${c} > `)) &&
            rule.body.includes(property)
        )
      const first = nested('margin-block-start: 0')
      const last = nested('margin-block-end: 0')

      const BLOCKQUOTE = CONTAINERS[0]
      const ITEM = CONTAINERS[1]
      const targets = (group: typeof first, container: string) =>
        group.filter((r) => r.selector.includes(`${container} > `))

      it('resets both edges of a blockquote and only the last block of list item content', () => {
        expect(targets(first, BLOCKQUOTE).length).toBeGreaterThan(0)
        expect(targets(last, BLOCKQUOTE).length).toBeGreaterThan(0)
        expect(targets(last, ITEM).length).toBeGreaterThan(0)
      })

      it('never zeroes the top margin of a block in list item content', () => {
        // Item content may start with bare text, which :nth-child cannot
        // see: `- a\n  - b` has the nested list as its first element child,
        // and its top margin is the gap after "a".
        expect(targets(first, ITEM)).toEqual([])
        for (const rule of rules) {
          if (
            !rule.selector.includes('[data-sl-ai-markdown-list-item-content]')
          )
            continue
          if (!/:(nth-child\(1\)|first-child)/.test(rule.selector)) continue
          expect(rule.body, rule.selector).not.toMatch(
            /margin(-block(-start)?)?\s*:\s*0\b/
          )
        }
      })

      it('uses :nth-child(1) / :nth-last-child(1), never :first-child / :last-child', () => {
        for (const rule of [...first, ...last]) {
          expect(rule.selector).not.toMatch(/:(first|last)-child/)
        }
        expect(first.every((r) => r.selector.includes(':nth-child(1)'))).toBe(
          true
        )
        expect(
          last.every((r) => r.selector.includes(':nth-last-child(1)'))
        ).toBe(true)
      })

      it('is at least as specific as the heaviest element margin rule', () => {
        const strongest = Math.max(
          ...marginRules.map((r) => weight(r.selector))
        )

        for (const rule of [...first, ...last]) {
          expect(weight(rule.selector), rule.selector).toBeGreaterThanOrEqual(
            strongest
          )
        }
      })

      it('comes after every rule that sets a margin and before the root reset', () => {
        const lastMargin = rules.indexOf(marginRules[marginRules.length - 1])

        for (const rule of [...first, ...last]) {
          expect(rules.indexOf(rule)).toBeGreaterThan(lastMargin)
          expect(rules.indexOf(rule)).toBeLessThan(indexOf(FIRST))
        }
      })
    })

    it('leaves no other rule that resets the edges', () => {
      expect(
        rules.filter((r) => /:(first|last)-child/.test(r.selector))
      ).toHaveLength(2)
    })
  })
})
