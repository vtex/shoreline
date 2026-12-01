import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

export interface CssRule {
  /** Selector list, whitespace collapsed. */
  selector: string
  /** Declaration block, without the braces. */
  body: string
}

export interface CssSource {
  /** The stylesheet as written. */
  css: string
  /** The stylesheet with whitespace collapsed, so formatting does not matter. */
  flat: string
  /** Flat (non-nested) rules, comments removed. */
  rules: CssRule[]
  /** Declaration block of every rule that has `selector` as a list entry. */
  ruleFor: (selector: string) => string
}

/** Reads a stylesheet of `src/styles/components` as text. */
export function loadCss(name: string): CssSource {
  const css = readFileSync(resolve(__dirname, '../components', name), 'utf8')
  const flat = css
    .replace(/\s+/g, ' ')
    .replace(/\( /g, '(')
    .replace(/,? \)/g, ')')
  const rules = [
    ...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g),
  ].map(([, selector, body]) => ({
    selector: selector
      .replace(/\s+/g, ' ')
      .replace(/\( /g, '(')
      .replace(/ \)/g, ')')
      .trim(),
    body,
  }))

  const ruleFor = (selector: string) =>
    rules
      .filter((rule) =>
        rule.selector.split(',').some((part) => part.trim() === selector)
      )
      .map((rule) => rule.body)
      .join('\n')

  return { css, flat, rules, ruleFor }
}

/**
 * Class-level specificity: it counts attributes, classes and pseudo-classes
 * only. It ignores type selectors and ids, so do not trust it for rules that
 * differ by a type selector. `:where` counts 0 and `:not(x)` counts as `x`.
 * For a selector list, the heaviest entry.
 */
export const weight = (selector: string) =>
  selector
    .replace(/:where\([^)]*\)/g, '')
    .replace(/:not\(/g, '(')
    .split(',')
    .map((part) => (part.match(/\[[^\]]*\]|(?<!:):[a-z-]+/g) ?? []).length)
    .reduce((max, n) => Math.max(max, n), 0)
