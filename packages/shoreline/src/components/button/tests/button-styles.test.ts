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
  const iconStart = css.indexOf('\n[data-sl-icon-button] {')

  expect(iconStart, 'the IconButton overrides are missing').toBeGreaterThan(0)

  return { css, button: css.slice(0, iconStart), icon: css.slice(iconStart) }
}

describe('horizon button stylesheet', () => {
  it('does not use primitive colour tokens', () => {
    expect(horizon().css).not.toMatch(/var\(--sl-color-/)
  })

  it('lets a button follow its content instead of the Sunrise 100px minimum', () => {
    const { button } = horizon()
    const root = button.slice(0, button.indexOf('&[data-size="small"]'))

    expect(root).toMatch(/min-width:\s*auto/)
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

  it('sets the side padding of every size', () => {
    const { button } = horizon()
    const sides = {
      small: 'var(--sl-space-2)',
      normal: 'calc(var(--sl-space-2) + var(--sl-space-05))',
      large: 'var(--sl-space-4)',
    }

    for (const [size, value] of Object.entries(sides)) {
      const body = block(button, `&[data-size="${size}"]`)

      expect(body).toContain(`--sl-element-space-right: ${value}`)
      expect(body).toContain(`--sl-element-space-left: ${value}`)
    }
  })

  it('gives the large size a vertical padding that fits its 24px line in 36px', () => {
    const large = block(horizon().button, '&[data-size="large"]')
    const padding = 'calc(var(--sl-space-1) + var(--sl-space-05))'

    // 36px height - 24px line height = 6px above and 6px below.
    expect(large).toContain(`--sl-element-space-top: ${padding}`)
    expect(large).toContain(`--sl-element-space-bottom: ${padding}`)
  })

  it('makes the IconButton content fill the square so a link centres its icon too', () => {
    expect(block(horizon().icon, '& > [data-sl-button-content]')).toContain(
      'height: 100%'
    )
  })

  it('sets the radius and font of normal and large', () => {
    const { button } = horizon()
    const normal = block(button, '&[data-size="normal"]')
    const large = block(button, '&[data-size="large"]')

    expect(normal).toContain('border-radius: var(--sl-radius-1)')
    expect(normal).toContain('font: var(--sl-text-emphasis-font)')
    expect(large).toContain('border-radius: calc(var(--sl-radius-1) * 1.25)')
    expect(large).toContain(
      'font: var(--sl-font-weight-medium) var(--sl-font-size-3) /'
    )
    expect(large).toContain('var(--sl-line-height-3)')
    expect(large).toContain('letter-spacing: var(--sl-letter-spacing-1)')
  })

  // The icon size is explicit in the icon used (Icon 20px, IconSmall 16px),
  // so the Button never resizes it.
  it('does not size the icons', () => {
    const { css } = horizon()

    expect(css).not.toContain('--sl-button-icon-size')
    expect(css).not.toMatch(
      /\[data-sl-icon(-small)?\][^{]*\{[^}]*\b(width|height):/
    )
  })

  it('sizes the loading spinner of every size', () => {
    const { button } = horizon()
    const sizes = {
      small: 'var(--sl-space-3)',
      normal: 'calc(var(--sl-space-3) + var(--sl-space-05))',
      large: 'var(--sl-space-4)',
    }

    for (const [size, value] of Object.entries(sizes)) {
      expect(block(button, `&[data-size="${size}"]`)).toContain(
        `--sl-button-spinner-size: ${value}`
      )
    }
  })

  it('widens the gap and the leading icon offset of large', () => {
    const { button } = horizon()
    const large = block(button, '&[data-size="large"]')

    expect(large).toContain(
      '--sl-button-gap: calc(var(--sl-space-1) + var(--sl-space-05))'
    )
    expect(block(button, '& > [data-sl-button-content]')).toContain(
      'gap: var(--sl-button-gap, var(--sl-space-1))'
    )
    expect(button).toContain('margin-left: calc(var(--sl-button-gap) * -1)')
  })

  it('draws the secondary contour with the semantic border token', () => {
    const secondary = block(horizon().button, '&[data-variant="secondary"]')

    expect(secondary).toContain('outline: var(--sl-border-base)')
    expect(secondary).toContain('background: var(--sl-bg-base)')
  })

  it('draws disabled primary and critical like the other disabled variants', () => {
    const rule = block(
      horizon().button,
      '&:is([data-variant="primary"], [data-variant="critical"]):disabled'
    )

    expect(rule).toContain('background: var(--sl-bg-base-disabled)')
    expect(rule).toContain('color: var(--sl-fg-base-disabled)')
    expect(rule).toContain('color: var(--sl-fg-base-soft)')
    expect(rule).not.toMatch(/--sl-color-/)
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

  it('applies the spinner size to the loading spinner', () => {
    const spinner = block(
      horizon().button,
      '&[data-loading="true"] [data-sl-spinner] svg'
    )

    expect(spinner).toContain('width: var(--sl-button-spinner-size)')
    expect(spinner).toContain('height: var(--sl-button-spinner-size)')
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

    // The icon is centred in a square box, so no size needs padding.
    for (const size of ['small', 'normal', 'large']) {
      const body = block(icon, `&[data-size="${size}"]`)

      for (const edge of ['top', 'bottom', 'right', 'left']) {
        expect(body).toContain(`--sl-element-space-${edge}: var(--sl-space-0)`)
      }
    }
  })
})

describe('sunrise button stylesheets', () => {
  it('keeps the 100px minimum width of the Sunrise button', () => {
    expect(block(sunrise.button, '[data-sl-button]')).toMatch(
      /min-width:\s*6\.25rem/
    )
  })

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
