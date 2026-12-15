// Pages without a Markdown copy (see `excluded` in scripts/build-llms.mjs).
const excluded = [
  /^\/eng-onsite-2024$/,
  /^\/guides\/contributor(\/|$)/,
  /^\/guides\/activity$/,
]

/**
 * Returns the path of the Markdown copy of a docs page, built by
 * scripts/build-llms.mjs, or `null` when the page has none.
 */
export function getMarkdownPath(asPath: string): string | null {
  const route = asPath.split(/[?#]/)[0].replace(/\/$/, '') || '/'

  if (route === '/' || excluded.some((re) => re.test(route))) return null

  return `${route}.md`
}
