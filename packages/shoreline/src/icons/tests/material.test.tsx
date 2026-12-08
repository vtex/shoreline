import { readdirSync } from 'node:fs'
import { join } from 'node:path'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import * as material from '../material'
import reference from '../material/reference.json'

type Entry = {
  symbol: string
  kind: 'base' | 'small' | 'fill'
  group: 'shoreline' | 'ai-workspace'
  paths: string[]
}

const entries = Object.entries(reference) as Array<[string, Entry]>
const icons = material as unknown as Record<string, React.ElementType>

function kebab(name: string) {
  return name.replace(/(?!^)([A-Z])/g, '-$1').toLowerCase()
}

describe('material icons', () => {
  it('reference has one shoreline entry per Phosphor icon plus the AI Workspace names', () => {
    const phosphor = readdirSync(join(__dirname, '..', 'phosphor'))
      .filter((f) => f.endsWith('.tsx'))
      .map((f) => f.replace('.tsx', ''))
      .sort()

    const shoreline = entries
      .filter(([, e]) => e.group === 'shoreline')
      .map(([name]) => kebab(name))
      .sort()

    expect(shoreline).toHaveLength(phosphor.length)
    expect(shoreline).toEqual(phosphor)
    expect(
      entries.filter(([, e]) => e.group === 'ai-workspace').length
    ).toBeGreaterThan(0)
  })

  it.each(entries)('%s matches the reference', (name, entry) => {
    const Icon = icons[`Icon${name}`]

    expect(Icon).toBeDefined()

    const html = renderToStaticMarkup(createElement(Icon))
    const size = entry.kind === 'small' ? '16' : '18'
    const paths = [...html.matchAll(/<path d="([^"]*)"/g)].map((m) => m[1])
    const attribute = {
      base: 'data-sl-icon',
      small: 'data-sl-icon-small',
      fill: 'data-sl-icon-fill',
    }[entry.kind]

    expect(paths).toEqual(entry.paths)
    expect(html).toContain(`width="${size}"`)
    expect(html).toContain(`height="${size}"`)
    expect(html).toContain('viewBox="0 -960 960 960"')
    expect(html).toContain('fill="currentColor"')
    expect(html).toContain('aria-hidden="true"')
    expect(html).toContain(`<svg ${attribute}="true"`)

    for (const other of [
      'data-sl-icon',
      'data-sl-icon-small',
      'data-sl-icon-fill',
    ]) {
      if (other !== attribute) {
        expect(html).not.toContain(`${other}="`)
      }
    }
  })

  it('material index exports one icon per reference entry', () => {
    expect(Object.keys(material)).toHaveLength(entries.length)
  })
})
