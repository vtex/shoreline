import { describe, expect, it } from 'vitest'

import * as family from '../index'
import * as root from '../../../index'

/**
 * FR-01: every runtime export of the markdown family is also exported from
 * the package root, as the same value. Types are checked by the declaration
 * emit of `public-api-isolation.test.ts`.
 */
describe('markdown public exports', () => {
  it.each(Object.keys(family))('exports %s from the package root', (name) => {
    expect(root).toHaveProperty(name)
    expect((root as Record<string, unknown>)[name]).toBe(
      (family as Record<string, unknown>)[name]
    )
  })
})
