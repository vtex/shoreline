// Builds the machine-readable copy of the docs for LLMs and agents
// (https://llmstxt.org):
//
// - public/llms.txt       index of every page, with a one-line summary each
// - public/llms-full.txt  every page in one Markdown file
// - public/<route>.md     one Markdown file per page, e.g. /components/button.md
// - public/sitemap.xml    every page, for crawlers
//
// MDX components are resolved to plain Markdown: <Preview> becomes the example
// source, <PropsDocs> a props table, <TokensGrid> a token table, and so on.
// Run after gen:props and before `next build`.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const docsRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..'
)
const pagesDir = path.join(docsRoot, 'content')
const publicDir = path.join(docsRoot, 'public')
const examplesDir = path.join(docsRoot, 'examples')
const shorelineSrc = path.join(docsRoot, '../shoreline/src')

export const siteUrl = (
  process.env.NEXT_PUBLIC_SITE_URL || 'https://shoreline.vtex.com'
).replace(/\/$/, '')

const siteTitle = 'Shoreline'
const siteSummary =
  'Shoreline is the VTEX design system for back-office (VTEX Admin) experiences: a React component library (`@vtex/shoreline`), design tokens exposed as `--sl-*` CSS custom properties, and TypeScript utilities.'

// Pages that are not documentation: event pages, per-person and live GitHub data.
const excluded = [
  /^\/eng-onsite-2024$/,
  /^\/guides\/contributor(\/|$)/,
  /^\/guides\/activity$/,
]

// Top-level sections, in the order of content/_meta.ts.
const sections = [
  { key: 'guides', title: 'Guides' },
  { key: 'foundations', title: 'Foundations' },
  { key: 'components', title: 'Components' },
]

/* -------------------------------------------------------------------------- */
/* Data sources                                                               */
/* -------------------------------------------------------------------------- */

function readJson(file, fallback) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'))
  } catch {
    return fallback
  }
}

const allProps = readJson(path.join(docsRoot, '__props__/index.json'), null)

if (!allProps) {
  console.warn(
    '⚠️  __props__/index.json not found: run `npm run gen:props` first. Props tables will be empty.'
  )
}

function getTokens(theme) {
  const css = fs.readFileSync(
    path.join(shorelineSrc, `themes/${theme}/tokens.css`),
    'utf8'
  )
  const tokens = []
  for (const match of css.matchAll(/(--sl-[\w-]+)\s*:\s*([^;]+);/g)) {
    tokens.push({ name: match[1], value: match[2].trim().replace(/\s+/g, ' ') })
  }
  return tokens
}

const sunriseTokens = getTokens('sunrise')

// Mirrors components/tokens-grid/theme-utils.ts.
const foundationPrefixes = {
  color: ['color'],
  bg: ['bg'],
  fg: ['fg'],
  space: ['space'],
  border: ['border'],
  radius: ['radius'],
  typography: [
    'font-size',
    'font-weight',
    'letter-spacing',
    'line-height',
    'text',
  ],
  elevation: ['z', 'focus-ring', 'shadow'],
}

function tokensFor(foundation) {
  const prefixes = foundationPrefixes[foundation] ?? [foundation]
  return sunriseTokens.filter(({ name }) => {
    const bare = name.slice('--sl-'.length)
    if (foundation === 'border' && bare.includes('radius')) return false
    if (foundation === 'border' || foundation === 'radius') {
      return bare.includes(foundation)
    }
    return prefixes.some((p) => bare === p || bare.startsWith(`${p}-`))
  })
}

function iconList() {
  const source = fs.readFileSync(
    path.join(docsRoot, 'components/icons-grid/icons.ts'),
    'utf8'
  )
  const icons = []
  for (const m of source.matchAll(
    /name:\s*'([^']+)',\s*description:\s*'([^']*)'/g
  )) {
    icons.push({ name: `Icon${m[1]}`, description: m[2] === '–' ? '' : m[2] })
  }
  return icons
}

/* -------------------------------------------------------------------------- */
/* Markdown renderers for the docs' MDX components                            */
/* -------------------------------------------------------------------------- */

const escapeCell = (text) =>
  String(text ?? '')
    .replace(/\|/g, '\\|')
    .replace(/\r?\n+/g, ' ')
    .trim()

function renderExample(name) {
  const file = ['tsx', 'ts', 'jsx']
    .map((ext) => path.join(examplesDir, `${name}.${ext}`))
    .find((f) => fs.existsSync(f))
  if (!file) return ''
  const code = fs.readFileSync(file, 'utf8').trim()
  return `\n\`\`\`tsx\n${code}\n\`\`\`\n`
}

function renderProps(name, required) {
  const reference = allProps?.[name]
  if (!reference) return ''
  const props = reference.props.filter((p) =>
    required ? !p.optional : p.optional
  )
  if (props.length === 0) return '\n-\n'

  const rows = props.map((p) => {
    const type = p.type
      .split('|')
      .map((t) => t.trim())
      .filter((t) => (p.optional ? t !== 'undefined' : t))
      .join(' | ')
    const def = p.defaultValue == null ? '' : String(p.defaultValue).trim()
    const deprecated = p.deprecated ? ' **Deprecated.**' : ''
    return `| \`${p.name}\` | \`${escapeCell(type)}\` | ${def ? `\`${escapeCell(def)}\`` : '-'} | ${escapeCell(p.description)}${deprecated} |`
  })

  return `\n| Prop | Type | Default | Description |\n| --- | --- | --- | --- |\n${rows.join('\n')}\n`
}

function describe(name) {
  return allProps?.[name]?.description?.trim() ?? ''
}

function renderTokens(foundation) {
  const tokens = tokensFor(foundation)
  if (tokens.length === 0) return ''
  const rows = tokens.map(
    ({ name, value }) => `| \`${name}\` | \`${escapeCell(value)}\` |`
  )
  return `\n| Token | Value (Sunrise theme) |\n| --- | --- |\n${rows.join('\n')}\n`
}

function renderIcons() {
  const rows = iconList().map(
    ({ name, description }) => `| \`${name}\` | ${escapeCell(description)} |`
  )
  return `\nEvery icon also has a \`Small\` and a \`Fill\` variant where available (for example \`IconCheckSmall\`).\n\n| Icon | Keywords |\n| --- | --- |\n${rows.join('\n')}\n`
}

/* -------------------------------------------------------------------------- */
/* MDX → Markdown                                                             */
/* -------------------------------------------------------------------------- */

function parseFrontmatter(source) {
  const match = source.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/)
  if (!match) return { data: {}, body: source }
  const data = {}
  for (const line of match[1].split(/\r?\n/)) {
    const m = line.match(/^(\w+):\s*(.*)$/)
    if (m) data[m[1]] = m[2].replace(/^['"]|['"]$/g, '')
  }
  return { data, body: source.slice(match[0].length) }
}

// Reads a JSX tag that starts at `start` (on '<'). Balances {} and quotes so
// attributes like `image={<img />}` don't end the tag early.
function readTag(text, start) {
  let i = start + 1
  const closing = text[i] === '/'
  if (closing) i++
  const nameMatch = text.slice(i).match(/^[A-Za-z][\w.]*/)
  if (!nameMatch) return null
  const name = nameMatch[0]
  i += name.length
  const attrStart = i
  let depth = 0
  let quote = null
  for (; i < text.length; i++) {
    const c = text[i]
    if (quote) {
      if (c === quote) quote = null
      continue
    }
    if (c === '"' || c === "'" || c === '`') {
      if (depth > 0 || /[=\s]/.test(text[i - 1])) quote = c
      continue
    }
    if (c === '{') depth++
    else if (c === '}') depth--
    else if (c === '>' && depth === 0) {
      const selfClosing = text[i - 1] === '/'
      const attrs = text.slice(attrStart, selfClosing ? i - 1 : i)
      return {
        name,
        closing,
        selfClosing,
        attrs: parseAttrs(attrs),
        end: i + 1,
      }
    }
  }
  return null
}

function parseAttrs(source) {
  const attrs = {}
  const re =
    /([\w-]+)(?:=(?:"([^"]*)"|'([^']*)'|\{([\s\S]*?)\}(?=\s+[\w-]+=|\s*$)))?/g
  for (const m of source.matchAll(re)) {
    attrs[m[1]] = m[2] ?? m[3] ?? (m[4] !== undefined ? m[4].trim() : true)
  }
  return attrs
}

const unquote = (value) =>
  typeof value === 'string' ? value.replace(/^['"`]|['"`]$/g, '') : value

function renderComponent(tag, state) {
  const { name, attrs } = tag
  switch (name) {
    case 'Preview':
      return renderExample(attrs.name)
    case 'PropsDocs':
      return renderProps(attrs.name, Boolean(attrs.required))
    case 'ComponentDescription':
      return tag.selfClosing ? `\n${describe(attrs.name)}\n` : ''
    case 'ComponentSummary': {
      const href = attrs.href || `/components/${attrs.name}`
      const title = allProps?.[attrs.name]?.name ?? attrs.name
      const description = describe(attrs.name)
      return `- [${title}](${href}.md)${description ? `: ${description}` : ''}\n`
    }
    case 'RelatedComponent':
    case 'ImgCard':
    case 'Cards.Card': {
      const href = unquote(attrs.href)
      const title = unquote(attrs.title) ?? unquote(attrs.name) ?? href
      const description = unquote(attrs.description)
      if (!href) return ''
      const link = href.startsWith('/') ? `${href}.md` : href
      return `- [${title}](${link})${description ? `: ${description}` : ''}\n`
    }
    case 'TokensGrid':
      return renderTokens(unquote(attrs.foundation) ?? 'color')
    case 'IconsGrid':
      return renderIcons()
    case 'Callout': {
      const type = unquote(attrs.type) ?? 'info'
      return `\n**${type[0].toUpperCase()}${type.slice(1)}:** `
    }
    case 'Tabs': {
      const items = String(attrs.items ?? '').match(/['"]([^'"]+)['"]/g) ?? []
      state.tabs.push(items.map(unquote))
      return ''
    }
    case 'Tabs.Tab': {
      const label = state.tabs.at(-1)?.shift()
      return label ? `\n**${label}**\n` : ''
    }
    case 'video':
      return attrs.src ? `\n[Video: ${attrs.src}](${attrs.src})\n` : ''
    case 'img':
      return attrs.src ? `![${unquote(attrs.alt) ?? ''}](${attrs.src})` : ''
    case 'br':
      return ''
    default:
      // Layout wrappers (Steps, Cards, grids, Showcase…) and live demos:
      // keep their text children, drop the tag.
      return ''
  }
}

function onClose(name, state) {
  if (name === 'Tabs') state.tabs.pop()
  return ''
}

const jsxStart = /^<\/?([A-Z][\w.]*|video|img|br|div|span)\b/

// Converts a run of text outside fenced code blocks.
function convertProse(prose, state) {
  // Drop import/export statements (may span several lines), then MDX comments: {/* … */}
  const text = prose
    .replace(
      /^(import|export)\s[\s\S]*?(?:from\s+['"][^'"]+['"]|['"][^'"]+['"]);?[ \t]*$/gm,
      ''
    )
    .replace(/\{\/\*[\s\S]*?\*\/\}/g, '')

  let out = ''
  let i = 0
  while (i < text.length) {
    const c = text[i]
    if (c === '`') {
      // Copy inline code verbatim.
      const run = text.slice(i).match(/^`+/)[0]
      const close = text.indexOf(run, i + run.length)
      const end = close === -1 ? i + run.length : close + run.length
      out += text.slice(i, end)
      i = end
      continue
    }
    if (c === '<' && jsxStart.test(text.slice(i, i + 40))) {
      const tag = readTag(text, i)
      if (tag) {
        out += tag.closing
          ? onClose(tag.name, state)
          : renderComponent(tag, state)
        i = tag.end
        continue
      }
    }
    out += c
    i++
  }
  return out
}

const internalHosts = new Set([new URL(siteUrl).host])

// Turns a docs link into an absolute URL of its Markdown copy, so agents can
// follow links without leaving Markdown. Leaves external links alone.
function resolveLink(href, route) {
  if (/^(mailto:|tel:|#)/.test(href)) return href
  let url
  try {
    url = new URL(href, `${siteUrl}${route === '/' ? '/' : `${route}`}`)
  } catch {
    return href
  }
  if (!internalHosts.has(url.host)) return href
  if (
    /\.[a-z0-9]+$/i.test(url.pathname) ||
    url.pathname.startsWith('/assets/')
  ) {
    return `${siteUrl}${url.pathname}`
  }
  const pathname = url.pathname.replace(/\/$/, '') || '/'
  return `${siteUrl}${pathname === '/' ? '/index.md' : `${pathname}.md`}${url.hash}`
}

function resolveLinks(markdown, route) {
  return markdown
    .split(/^(```[\s\S]*?^```)[ \t]*$/m)
    .map((part, index) =>
      index % 2 === 1
        ? part
        : part.replace(
            /(!?)\[([^\]]*)\]\(((?:[^()\s]|\([^()]*\))+)\)/g,
            (match, bang, text, href) =>
              bang
                ? `![${text}](${resolveLink(href, route).replace(/\.md$/, '')})`
                : `[${text}](${resolveLink(href, route)})`
          )
    )
    .join('')
}

// First sentence of a paragraph, links flattened, capped for llms.txt.
function summarize(paragraph) {
  const plain = paragraph
    .replace(/\s+/g, ' ')
    .replace(/\[([^\]]+)\]\((?:[^()\s]|\([^()]*\))+\)/g, '$1')
    .replace(/\*\*/g, '')
    .trim()
  const sentence = plain.match(/^.+?[.!?](?=\s|$)/)?.[0] ?? plain
  return sentence.length > 200
    ? `${sentence.slice(0, 197).trimEnd()}…`
    : sentence
}

export function mdxToMarkdown(source, route = '/') {
  const { data, body } = parseFrontmatter(source)
  const state = { tabs: [] }
  const parts = body.split(/^(```[\s\S]*?^```)[ \t]*$/m)
  let markdown = parts
    .map((part, index) => {
      if (index % 2 === 1) {
        // Fenced code: drop Nextra-only meta (`copy`, `npm2yarn`, filename=…).
        return part.replace(/^```(\w*)[^\n]*/, '```$1')
      }
      return convertProse(part, state)
    })
    .join('')

  // Tidy up: strip indentation left by removed wrappers outside code, collapse blank lines.
  markdown = markdown
    .split(/^(```[\s\S]*?^```)[ \t]*$/m)
    .map((part, index) =>
      index % 2 === 1
        ? part
        : part
            .replace(
              /^[ \t]+(?=(#|- |\| |\*\*|\d+\. |\S))/gm,
              (m, _g, offset, str) => {
                // Keep list nesting: only strip indentation that isn't under a list item.
                const prev = str.slice(0, offset).split('\n').at(-2) ?? ''
                return /^\s*(-|\*|\d+\.)\s/.test(prev) ? m : ''
              }
            )
            .replace(/[ \t]+$/gm, '')
    )
    .join('')
    .replace(/\n{3,}/g, '\n\n')
    .trim()

  const title = data.title ?? markdown.match(/^#\s+(.+)$/m)?.[1]?.trim() ?? ''

  if (!/^#\s/m.test(markdown) && title) {
    markdown = `# ${title}\n\n${markdown}`
  }

  const description =
    data.description ??
    markdown
      .replace(/^#.*$/gm, '')
      .split(/\n{2,}/)
      .map((p) => p.trim())
      .find((p) => p && !/^(```|\||-|\*\*|>|!\[|\[Video)/.test(p))

  return {
    title,
    description: description ? summarize(description) : '',
    markdown: `${resolveLinks(markdown, route)}\n`,
  }
}

// Shrinks a page for llms-small.txt: keeps the first code example, turns
// props tables into one line per prop, and drops the remaining examples,
// token tables and the page footer. The per-page .md keeps everything.
function compact(markdown) {
  let examples = 0
  return (
    markdown
      .replace(/\n---\n\nSource: .*\n?$/, '\n')
      .split(/^(```[\s\S]*?^```)[ \t]*$/m)
      .map((part, index) => {
        if (index % 2 === 1) return examples++ === 0 ? part : ''
        return part
          .replace(
            /^\| Prop \| Type \| Default \| Description \|\n\| --- \| --- \| --- \| --- \|\n((?:\|.*\n?)*)/gm,
            (_, rows) =>
              rows
                .trim()
                .split('\n')
                .map((row) => {
                  const [name, type, def] = row
                    .split(/(?<!\\)\|/)
                    .slice(1, 4)
                    .map((cell) => cell.trim())
                  return `- ${name}: ${type.replace(/\\\|/g, '|')}${def && def !== '-' ? ` = ${def}` : ''}`
                })
                .join('\n')
                .concat('\n')
          )
          .replace(
            /^\| Token \| Value \(Sunrise theme\) \|\n\| --- \| --- \|\n((?:\|.*\n?)*)/gm,
            (_, rows) =>
              `Tokens: ${rows
                .trim()
                .split('\n')
                .map((row) => row.match(/`([^`]+)`/)?.[1])
                .filter(Boolean)
                .join(', ')}\n`
          )
          .replace(/^#{2,4} (Examples|Usage)\n(?=\s*(#|$))/gm, '')
      })
      .join('')
      // Related components: the same links are in llms.txt.
      .replace(/^## Related components\n[\s\S]*?(?=^#{1,2} |(?![\s\S]))/m, '')
      // Images carry no information for a model.
      .replace(/^!\[[^\]]*\]\([^)]*\)\n?/gm, '')
      .replace(/\n{3,}/g, '\n\n')
      // Headings left empty by the removals above.
      .replace(
        /^(#{2,6}) .*\n+(?=(#{1,6}) |(?![\s\S]))/gm,
        (match, level, next) =>
          next && next.length > level.length ? match : ''
      )
  )
}

/* -------------------------------------------------------------------------- */
/* Page discovery (ordered like the sidebar)                                  */
/* -------------------------------------------------------------------------- */

function readMeta(dir) {
  const file = path.join(dir, '_meta.ts')
  if (!fs.existsSync(file)) return {}
  const source = fs
    .readFileSync(file, 'utf8')
    .replace(/^\s*export\s+default\s+/m, 'return ')
  try {
    // _meta.ts files are plain object literals.
    return new Function(source)() ?? {}
  } catch {
    return {}
  }
}

function metaTitle(entry) {
  if (typeof entry === 'string') return entry
  return entry?.title
}

function collectPages(dir, route) {
  const meta = readMeta(dir)
  const entries = fs.readdirSync(dir, { withFileTypes: true })
  const names = new Set()
  for (const entry of entries) {
    if (entry.name.startsWith('_') || entry.name.startsWith('.')) continue
    if (entry.isDirectory()) names.add(entry.name)
    else if (entry.name.endsWith('.mdx')) names.add(entry.name.slice(0, -4))
  }

  const ordered = [
    ...Object.keys(meta).filter(
      (key) => names.has(key) || meta[key]?.type === 'separator'
    ),
    ...[...names].filter((n) => !(n in meta)).sort(),
  ]
  // index first
  ordered.sort((a, b) => (a === 'index' ? -1 : b === 'index' ? 1 : 0))

  const pages = []
  let group
  for (const name of ordered) {
    const entry = meta[name]
    if (entry && typeof entry === 'object' && entry.type === 'separator') {
      group = entry.title
      continue
    }
    const file = path.join(dir, `${name}.mdx`)
    const subdir = path.join(dir, name)
    const pageRoute = name === 'index' ? route : `${route}/${name}`
    if (fs.existsSync(file)) {
      pages.push({
        file,
        route: pageRoute || '/',
        navTitle: metaTitle(entry),
        group,
      })
    }
    if (
      name !== 'index' &&
      fs.existsSync(subdir) &&
      fs.statSync(subdir).isDirectory()
    ) {
      pages.push(...collectPages(subdir, pageRoute))
    }
  }
  return pages
}

/* -------------------------------------------------------------------------- */
/* Output                                                                     */
/* -------------------------------------------------------------------------- */

function markdownPath(route) {
  return route === '/' ? '/index.md' : `${route}.md`
}

function write(relative, content) {
  const target = path.join(publicDir, relative)
  fs.mkdirSync(path.dirname(target), { recursive: true })
  fs.writeFileSync(target, content)
}

function cleanPreviousOutput() {
  for (const { key } of sections) {
    fs.rmSync(path.join(publicDir, key), { recursive: true, force: true })
    fs.rmSync(path.join(publicDir, `${key}.md`), { force: true })
  }
  for (const file of [
    'index.md',
    'llms.txt',
    'llms-full.txt',
    ...sections.map(({ key }) => `llms-${key}.txt`),
    'llms-small.txt',
    'sitemap.xml',
  ]) {
    fs.rmSync(path.join(publicDir, file), { force: true })
  }
}

function main() {
  cleanPreviousOutput()

  const pages = collectPages(pagesDir, '')
    .filter(({ route }) => route !== '/')
    .filter(({ route }) => !excluded.some((re) => re.test(route)))
    .map((page) => {
      const converted = mdxToMarkdown(
        fs.readFileSync(page.file, 'utf8'),
        page.route
      )
      const title =
        page.navTitle || converted.title || path.basename(page.route)
      const source = path.relative(path.join(docsRoot, '../..'), page.file)
      const markdown = `${converted.markdown}\n---\n\nSource: ${siteUrl}${page.route} · Edit: https://github.com/vtex/shoreline/blob/main/${source}\n`
      return { ...page, ...converted, title, markdown }
    })

  // Disambiguate repeated titles ("Introduction", "Best practices"…) with the parent page's title.
  const byRoute = new Map(pages.map((p) => [p.route, p]))
  const counts = pages.reduce(
    (acc, p) => acc.set(p.title, (acc.get(p.title) ?? 0) + 1),
    new Map()
  )
  for (const page of pages) {
    if (counts.get(page.title) > 1) {
      const parentRoute = page.route.slice(0, page.route.lastIndexOf('/'))
      const parent = byRoute.get(parentRoute)
      const parentTitle =
        parent?.title ??
        readMeta(path.dirname(path.dirname(page.file)))[
          path.basename(parentRoute)
        ]
      const label =
        page.group ?? metaTitle(parentTitle) ?? path.basename(parentRoute)
      page.listTitle = `${label}: ${page.title}`
    }
  }

  for (const page of pages) {
    write(markdownPath(page.route), page.markdown)
  }

  const header = `# ${siteTitle}\n\n> ${siteSummary}`
  const usage = [
    'Key facts for writing code with Shoreline:',
    '',
    "- Install with `npm install @vtex/shoreline` (React >= 18.3) and import the theme CSS once at the app root: `import '@vtex/shoreline/css'` (Sunrise, the default) or `import '@vtex/shoreline/themes/horizon'`.",
    "- Import components and icons from the package root: `import { Button, IconPlus } from '@vtex/shoreline'`.",
    '- Style with the `--sl-*` design tokens (for example `var(--sl-space-4)`, `var(--sl-color-gray-12)`) instead of hard-coded values.',
    '- Every page below is available as Markdown: add `.md` to its URL. `llms-guides.txt`, `llms-foundations.txt` and `llms-components.txt` bundle one section each; `llms-small.txt` is a compact bundle of everything and `llms-full.txt` the complete one.',
  ].join('\n')

  const pagesOf = (key) =>
    pages.filter((p) => p.route === `/${key}` || p.route.startsWith(`/${key}/`))

  const index = [header, usage]
  for (const { key, title } of sections) {
    const sectionPages = pagesOf(key)
    if (sectionPages.length === 0) continue
    index.push(
      `## ${title}\n\n${sectionPages
        .map(
          (p) =>
            `- [${p.listTitle ?? p.title}](${siteUrl}${markdownPath(p.route)})${p.description ? `: ${p.description}` : ''}`
        )
        .join('\n')}`
    )
  }
  index.push(
    [
      '## Optional',
      '',
      ...sections.map(
        ({ key, title }) =>
          `- [All ${title.toLowerCase()} in one file](${siteUrl}/llms-${key}.txt): every ${title.toLowerCase()} page above in one Markdown file`
      ),
      `- [Compact documentation](${siteUrl}/llms-small.txt): every page in one file, trimmed to the first example per page and one line per prop`,
      `- [Full documentation](${siteUrl}/llms-full.txt): every page above in one Markdown file (large: prefer the per-page .md files or the per-section files)`,
      '- [Source code](https://github.com/vtex/shoreline): the `@vtex/shoreline` packages on GitHub',
      '- [Storybook](https://www.chromatic.com/library?appId=63d76125e10d05b48de72bb1): live component stories',
    ].join('\n')
  )
  write('llms.txt', `${index.join('\n\n')}\n`)

  const bundle = (bundlePages, transform = (markdown) => markdown) =>
    `${[
      header,
      usage,
      ...bundlePages.map(
        (p) =>
          `<!-- ${siteUrl}${p.route} -->\n\n${transform(p.markdown).trim()}`
      ),
    ].join('\n\n')}\n`

  // llms-full.txt is large (~150k tokens), more than many context windows
  // hold. Per-section bundles let an agent load only what it needs.
  write('llms-full.txt', bundle(pages))
  for (const { key } of sections) {
    write(`llms-${key}.txt`, bundle(pagesOf(key)))
  }
  // Every page, trimmed to fit small context windows.
  write('llms-small.txt', bundle(pages, compact))

  const today = new Date().toISOString().slice(0, 10)
  const urls = ['/', ...pages.map((p) => p.route)]
    .map(
      (route) =>
        `  <url><loc>${siteUrl}${route === '/' ? '' : route}</loc><lastmod>${today}</lastmod></url>`
    )
    .join('\n')
  write(
    'sitemap.xml',
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`
  )

  console.log(
    `✅ LLM docs generated: llms.txt, llms-full.txt, sitemap.xml and ${pages.length} Markdown pages`
  )
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main()
}
