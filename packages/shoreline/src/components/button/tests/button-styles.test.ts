import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const themes = path.resolve(__dirname, '../../../themes')

function read(file: string) {
  return readFileSync(path.join(themes, file), 'utf8').replace(
    /\/\*[\s\S]*?\*\//g,
    ''
  )
}

/**
 * Returns the body of the first block whose selector starts with `selector`,
 * balancing nested braces.
 */
function block(css: string, selector: string) {
  const start = css.indexOf(selector)

  expect(start, `${selector} is missing`).toBeGreaterThanOrEqual(0)

  const open = css.indexOf('{', start)
  let depth = 0

  for (let i = open; i < css.length; i++) {
    if (css[i] === '{') depth++
    if (css[i] === '}') depth--
    if (depth === 0) return css.slice(open + 1, i)
  }

  throw new Error(`${selector} is not closed`)
}

const sunrise = {
  button: read('sunrise/components/button.css'),
  iconButton: read('sunrise/components/icon-button.css'),
}

/** Reads lazily so a missing file fails the test, not the module. */
function horizon() {
  const css = read('horizon/components/button.css')
  const iconStart = css.indexOf('[data-sl-icon-button]')

  expect(iconStart, 'the IconButton overrides are missing').toBeGreaterThan(0)

  return { css, button: css.slice(0, iconStart), icon: css.slice(iconStart) }
}

describe('horizon button stylesheet', () => {
  it('does not use primitive colour tokens', () => {
    expect(horizon().css).not.toMatch(/var\(--sl-color-/)
  })

  it('sets the Horizon heights', () => {
    const { button } = horizon()

    expect(block(button, '&[data-size="small"]')).toContain(
      '--sl-element-height: var(--sl-space-6)'
    )
    expect(block(button, '&[data-size="normal"]')).toContain(
      '--sl-element-height: var(--sl-space-7)'
    )
    expect(block(button, '&[data-size="large"]')).toContain(
      '--sl-element-height: 2.25rem'
    )
  })

  it('uses the small radius and caption font', () => {
    const small = block(horizon().button, '&[data-size="small"]')

    expect(small).toContain('border-radius: calc(var(--sl-radius-1) * 0.75)')
    expect(small).toContain('font: var(--sl-text-caption-1-font)')
  })

  it('draws the secondary contour with the semantic border token', () => {
    const secondary = block(horizon().button, '&[data-variant="secondary"]')

    expect(secondary).toContain('outline: var(--sl-border-base)')
    expect(secondary).toContain('background: var(--sl-bg-base)')
  })

  it('keeps secondary hover below pressed and disabled', () => {
    const secondary = block(horizon().button, '&[data-variant="secondary"]')
    const hover = secondary.indexOf('&:hover')
    const active = secondary.indexOf('&:active')
    const disabled = secondary.indexOf('&:disabled')

    expect(hover).toBeGreaterThanOrEqual(0)
    expect(active).toBeGreaterThan(hover)
    expect(disabled).toBeGreaterThan(active)
  })

  it('shrinks the loading spinner in small', () => {
    const small = block(horizon().button, '&[data-size="small"]')

    expect(small).toMatch(
      /\[data-loading="true"\]\s*\[data-sl-spinner\]\s*svg\s*\{[^}]*width:\s*12px/
    )
  })

  it('keeps the ContextualHelp trigger transparent and without a contour', () => {
    const { css } = horizon()
    const trigger = block(
      css,
      '[data-sl-contextual-help] > [data-sl-contextual-help-trigger]'
    )

    expect(trigger).toContain('background: transparent')
    expect(trigger).toContain('outline: none')
    expect(block(trigger, '&:is(:hover, :focus-visible)')).toContain(
      'background: transparent'
    )
    // Same specificity as the secondary rules, so it must come after them.
    expect(css.indexOf('[data-sl-contextual-help]')).toBeGreaterThan(
      css.indexOf('&[data-variant="secondary"]')
    )
  })

  it('keeps selected Calendar cells square', () => {
    const { css } = horizon()
    const selector = '[data-sl-calendar-cell-button][data-selected="true"]'

    expect(block(css, selector)).toContain('border-radius: 0')
    expect(css.indexOf(selector)).toBeGreaterThan(
      css.indexOf('&[data-size="normal"]')
    )
  })

  it('overrides every IconButton size after the Button sizes', () => {
    const { icon } = horizon()

    for (const [size, side] of [
      ['small', 'var(--sl-space-1)'],
      ['normal', 'var(--sl-space-1)'],
      ['large', 'var(--sl-space-2)'],
    ]) {
      const body = block(icon, `&[data-size="${size}"]`)

      for (const edge of ['top', 'bottom', 'right', 'left']) {
        expect(body).toContain(`--sl-element-space-${edge}: ${side}`)
      }
    }
  })
})

describe('sunrise button stylesheets', () => {
  it.each(Object.entries(sunrise))(
    'does not use primitive colour tokens in %s',
    (_name, css) => {
      expect(css).not.toMatch(/var\(--sl-color-/)
    }
  )

  it('defines the Sunrise small size', () => {
    const small = block(sunrise.button, '&[data-size="small"]')

    expect(small).toContain('--sl-element-height: var(--sl-space-7)')
    expect(small).toContain('--sl-element-space-top: var(--sl-space-1)')
    expect(small).toContain('--sl-element-space-right: var(--sl-space-3)')
    expect(small).toContain('font: var(--sl-text-emphasis-font)')
  })

  it('defines the IconButton small padding', () => {
    const small = block(sunrise.iconButton, '&[data-size="small"]')

    for (const side of ['top', 'bottom', 'right', 'left']) {
      expect(small).toContain(`--sl-element-space-${side}: var(--sl-space-1)`)
    }
  })
})
