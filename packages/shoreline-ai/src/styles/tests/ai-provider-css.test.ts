import { describe, expect, it } from 'vitest'

import { loadCss } from './css-test-utils'

const { flat, ruleFor } = loadCss('ai-provider.css')

describe('ai-provider.css', () => {
  it('the wrapper does not take part in layout', () => {
    expect(flat).toContain('@layer sl-components')
    expect(ruleFor('[data-sl-ai-provider]')).toMatch(/display:\s*contents/)
  })
})
