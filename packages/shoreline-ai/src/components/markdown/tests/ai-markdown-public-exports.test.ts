import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import ts from 'typescript'
import { describe, expect, it } from 'vitest'

import * as family from '../index'
import * as root from '../../../index'

/**
 * FR-01: everything the markdown family exports is also exported from the
 * package root. Values must be the same identity; types are compared by name,
 * read from the `export type { ... }` declarations of both entry files.
 */

const srcDir = join(__dirname, '..', '..', '..')

function typeExportNames(file: string): string[] {
  const source = ts.createSourceFile(
    file,
    readFileSync(file, 'utf8'),
    ts.ScriptTarget.Latest
  )
  const names: string[] = []

  for (const statement of source.statements) {
    if (
      ts.isExportDeclaration(statement) &&
      statement.isTypeOnly &&
      statement.exportClause &&
      ts.isNamedExports(statement.exportClause)
    ) {
      for (const element of statement.exportClause.elements) {
        names.push(element.name.text)
      }
    }
  }

  return names
}

const familyTypes = typeExportNames(
  join(srcDir, 'components', 'markdown', 'index.ts')
)
const rootTypes = new Set(typeExportNames(join(srcDir, 'index.ts')))

describe('markdown public exports', () => {
  it.each(Object.keys(family))('exports the value %s from the root', (name) => {
    expect(root).toHaveProperty(name)
    expect((root as Record<string, unknown>)[name]).toBe(
      (family as Record<string, unknown>)[name]
    )
  })

  it('finds the type exports of the family', () => {
    expect(familyTypes).toContain('AIMarkdownTableProps')
  })

  it.each(familyTypes)('exports the type %s from the root', (name) => {
    expect(rootTypes.has(name)).toBe(true)
  })
})
