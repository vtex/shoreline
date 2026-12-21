import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const pkg = JSON.parse(
  readFileSync(resolve(__dirname, '../../package.json'), 'utf8')
)

describe('package exports', () => {
  it('publishes a single target for ./css', () => {
    expect(pkg.exports['./css']).toEqual({ default: './dist/css/index.css' })
  })
})
