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
