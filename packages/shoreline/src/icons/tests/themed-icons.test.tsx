import { readdirSync } from 'node:fs'
import { join } from 'node:path'
import type { ElementType, ReactNode } from 'react'
import { createElement, createRef } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, render } from '@vtex/shoreline-test-utils'

import { ThemeProvider } from '../../components/theme'
import * as pkg from '../../index'
import * as root from '../index'
import * as material from '../material'
import reference from '../material/reference.json'
import * as phosphor from '../phosphor'

type Entry = { group: 'shoreline' | 'ai-workspace' }

const entries = Object.entries(reference) as Array<[string, Entry]>

const names = entries
  .filter(([, entry]) => entry.group === 'shoreline')
  .map(([name]) => `Icon${name}`)

const materialOnlyNames = entries
  .filter(([, entry]) => entry.group === 'ai-workspace')
  .map(([name]) => `Icon${name}`)

const rootIcons = root as unknown as Record<string, ElementType>
const phosphorIcons = phosphor as unknown as Record<string, ElementType>
const materialIcons = material as unknown as Record<string, ElementType>

function horizon(children: ReactNode) {
  return createElement(ThemeProvider, { theme: 'horizon' }, children)
}

function svgOf(container: HTMLElement) {
  const svg = container.querySelector('svg')

  if (!svg) throw new Error('svg not found')

  return svg
}

describe('themed root icons', () => {
  it('covers every Phosphor icon', () => {
    const phosphorFiles = readdirSync(join(__dirname, '..', 'phosphor')).filter(
      (file) => file.endsWith('.tsx')
    )

    expect(names).toHaveLength(phosphorFiles.length)
    expect(Object.keys(root).sort()).toEqual(
      [...names, ...materialOnlyNames].sort()
    )
  })

  it('Phosphor entry lists only the Phosphor icons', () => {
    expect(Object.keys(phosphor).sort()).toEqual([...names].sort())
  })

  it('without a provider every root icon renders the Phosphor markup', () => {
    for (const name of names) {
      expect(renderToStaticMarkup(createElement(rootIcons[name]))).toBe(
        renderToStaticMarkup(createElement(phosphorIcons[name]))
      )
    }
  })

  it('under horizon every root icon renders the Material markup', () => {
    for (const name of names) {
      expect(
        renderToStaticMarkup(horizon(createElement(rootIcons[name])))
      ).toBe(renderToStaticMarkup(createElement(materialIcons[name])))
    }
  })

  it('switches drawing when the provider theme changes', () => {
    const { container, rerender } = render(
      <ThemeProvider theme="sunrise">
        <root.IconBell />
      </ThemeProvider>
    )

    expect(svgOf(container).getAttribute('viewBox')).toBe('0 0 20 20')
    expect(svgOf(container).getAttribute('width')).toBe('20')

    rerender(
      <ThemeProvider theme="horizon">
        <root.IconBell />
      </ThemeProvider>
    )

    expect(svgOf(container).getAttribute('viewBox')).toBe('0 -960 960 960')
    expect(svgOf(container).getAttribute('width')).toBe('18')
  })

  it('forwards the ref to the svg in both themes', () => {
    const sunriseRef = createRef<SVGSVGElement>()
    const horizonRef = createRef<SVGSVGElement>()

    render(<root.IconBell ref={sunriseRef} />)
    render(
      <ThemeProvider theme="horizon">
        <root.IconBell ref={horizonRef} />
      </ThemeProvider>
    )

    expect(sunriseRef.current).toBeInstanceOf(SVGSVGElement)
    expect(sunriseRef.current?.getAttribute('viewBox')).toBe('0 0 20 20')
    expect(horizonRef.current).toBeInstanceOf(SVGSVGElement)
    expect(horizonRef.current?.getAttribute('viewBox')).toBe('0 -960 960 960')
  })

  it('props win in both themes', () => {
    const icon = <root.IconBell width={32} className="x" aria-label="Bell" />

    for (const container of [
      render(icon).container,
      render(<ThemeProvider theme="horizon">{icon}</ThemeProvider>).container,
    ]) {
      const svg = svgOf(container)

      expect(svg.getAttribute('width')).toBe('32')
      expect(svg.getAttribute('class')).toBe('x')
      expect(svg.getAttribute('aria-label')).toBe('Bell')
    }
  })

  it('sizes', () => {
    const cases: Array<[ElementType, string, string]> = [
      [root.IconBell, '20', '18'],
      [root.IconInfoFill, '20', '18'],
      [root.IconCheckSmall, '16', '16'],
    ]

    for (const [Icon, sunrise, horizonSize] of cases) {
      const plain = svgOf(render(<Icon />).container)
      const themed = svgOf(
        render(<ThemeProvider theme="horizon">{<Icon />}</ThemeProvider>)
          .container
      )

      expect(plain.getAttribute('width')).toBe(sunrise)
      expect(plain.getAttribute('height')).toBe(sunrise)
      expect(themed.getAttribute('width')).toBe(horizonSize)
      expect(themed.getAttribute('height')).toBe(horizonSize)
    }
  })

  it('sets the displayName', () => {
    expect(
      (root.IconBell as unknown as { displayName?: string }).displayName
    ).toBe('IconBell')
  })

  it('Material-only icons are root exports and always render Material', () => {
    expect(materialOnlyNames.length).toBeGreaterThan(0)

    for (const name of materialOnlyNames) {
      expect(Object.keys(pkg)).toContain(name)

      const expected = renderToStaticMarkup(createElement(materialIcons[name]))

      expect(renderToStaticMarkup(createElement(rootIcons[name]))).toBe(
        expected
      )
      expect(
        renderToStaticMarkup(horizon(createElement(rootIcons[name])))
      ).toBe(expected)
    }
  })

  it('every root icon is exported from src/index.ts', () => {
    const exports = Object.keys(pkg)

    for (const name of [...names, ...materialOnlyNames]) {
      expect(exports).toContain(name)
    }
  })
})
