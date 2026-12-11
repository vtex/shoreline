import { dirname, join } from 'node:path'
import ts from 'typescript'
import { describe, expect, it } from 'vitest'

/**
 * The package `typecheck` skips test files, so these cases compile a snippet
 * against the real types and fail `vitest run` when the type changes.
 */

const packageDir = join(__dirname, '..', '..', '..', '..')
const virtualFile = join(__dirname, '__types-snippet.tsx')

function diagnose(snippet: string): string[] {
  const configFile = ts.readConfigFile(
    join(packageDir, 'tsconfig.json'),
    ts.sys.readFile
  )
  const options = ts.parseJsonConfigFileContent(
    configFile.config,
    ts.sys,
    packageDir
  ).options
  const host = ts.createCompilerHost(options)
  const readFile = host.readFile.bind(host)
  const fileExists = host.fileExists.bind(host)
  const getSourceFile = host.getSourceFile.bind(host)

  host.fileExists = (file) => file === virtualFile || fileExists(file)
  host.readFile = (file) => (file === virtualFile ? snippet : readFile(file))
  host.getSourceFile = (file, languageVersion, onError, shouldCreate) =>
    file === virtualFile
      ? ts.createSourceFile(file, snippet, languageVersion)
      : getSourceFile(file, languageVersion, onError, shouldCreate)

  const program = ts.createProgram([virtualFile], options, host)

  return ts
    .getPreEmitDiagnostics(program, program.getSourceFile(virtualFile))
    .filter(
      (diagnostic) =>
        diagnostic.file?.fileName === virtualFile &&
        // unused locals and imports of the shared prelude
        ![6133, 6192].includes(diagnostic.code)
    )
    .map((diagnostic) =>
      ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n')
    )
}

const dir = dirname(__dirname)
const PRELUDE = `
import { forwardRef } from 'react'
import type { ReactNode } from 'react'

import { AIMarkdownBlockquote } from '${join(dir, 'ai-markdown-blockquote')}'
import { AIMarkdownCodeBlock } from '${join(dir, 'ai-markdown-code-block')}'
import { AIMarkdownInlineCode } from '${join(dir, 'ai-markdown-inline-code')}'
import { AIMarkdownDivider } from '${join(dir, 'ai-markdown-divider')}'
import { AIMarkdownHeading } from '${join(dir, 'ai-markdown-heading')}'
import { AIMarkdownImage } from '${join(dir, 'ai-markdown-image')}'
import { AIMarkdownDelete, AIMarkdownEmphasis, AIMarkdownStrong } from '${join(dir, 'ai-markdown-inline')}'
import { AIMarkdownLink } from '${join(dir, 'ai-markdown-link')}'
import { AIMarkdownListItem, AIMarkdownOrderedList, AIMarkdownTaskCheckbox, AIMarkdownUnorderedList } from '${join(dir, 'ai-markdown-list')}'
import { AIMarkdownTable, AIMarkdownTableBody, AIMarkdownTableCell, AIMarkdownTableHeader, AIMarkdownTableHeaderCell, AIMarkdownTableRow } from '${join(dir, 'ai-markdown-table')}'
import type { AIMarkdownCodeBlockProps } from '${join(dir, 'ai-markdown-code-block')}'
import type { AIMarkdownHeadingProps } from '${join(dir, 'ai-markdown-heading')}'
import type { AIMarkdownTextProps } from '${join(dir, 'ai-markdown-text')}'
import type { AIMarkdownDividerProps } from '${join(dir, 'ai-markdown-divider')}'
import type { AIMarkdownLinkProps } from '${join(dir, 'ai-markdown-link')}'
import { AIMarkdownText } from '${join(dir, 'ai-markdown-text')}'
import type { AIMarkdownComponents } from '${join(dir, 'types')}'

const TrackedLink = forwardRef<HTMLAnchorElement, AIMarkdownLinkProps>(
  function TrackedLink(props, ref) {
    return <AIMarkdownLink ref={ref} {...props} />
  }
)
const Callout = ({ children }: { children?: ReactNode }) => <aside>{children}</aside>
`

describe('AIMarkdownComponents type', () => {
  it('accepts a wrapped element and every element under its own tag, with no cast', () => {
    const errors = diagnose(`${PRELUDE}
export const map: AIMarkdownComponents = {
  a: TrackedLink,
  p: AIMarkdownText,
  h2: ({ children }) => <AIMarkdownHeading level={2}>{children}</AIMarkdownHeading>,
  strong: AIMarkdownStrong,
  em: AIMarkdownEmphasis,
  del: AIMarkdownDelete,
  blockquote: AIMarkdownBlockquote,
  hr: AIMarkdownDivider,
  img: AIMarkdownImage,
  ol: AIMarkdownOrderedList,
  ul: AIMarkdownUnorderedList,
  li: AIMarkdownListItem,
  input: AIMarkdownTaskCheckbox,
  table: AIMarkdownTable,
  thead: AIMarkdownTableHeader,
  tbody: AIMarkdownTableBody,
  tr: AIMarkdownTableRow,
  th: AIMarkdownTableHeaderCell,
  td: AIMarkdownTableCell,
  code: AIMarkdownInlineCode,
  pre: AIMarkdownCodeBlock,
}
`)

    expect(errors).toEqual([])
  })

  it('keeps contextual typing for an inline override under strict mode', () => {
    const errors = diagnose(`${PRELUDE}
export const map: AIMarkdownComponents = {
  blockquote: ({ children }) => <div>{children}</div>,
}
export const preMap: AIMarkdownComponents = {
  pre: ({ children, node }) => <pre data-n={node?.tagName}>{children}</pre>,
}
export const typed: AIMarkdownComponents = {
  a: ({ href }) => <span>{href.length}</span>,
}
`)

    // The second map reads href as possibly undefined: proof that the
    // parameter is typed, not implicitly any.
    expect(errors).toHaveLength(1)
    expect(errors[0]).toMatch(/possibly 'undefined'/)
  })

  it('types wrappers from the Shoreline props of the component they render', () => {
    const errors = diagnose(`${PRELUDE}
const BigHeading = forwardRef<HTMLHeadingElement, Omit<AIMarkdownHeadingProps, 'level'>>(
  function BigHeading(props, ref) {
    return <AIMarkdownHeading ref={ref} level={1} {...props} />
  }
)
const Lead = forwardRef<HTMLParagraphElement, AIMarkdownTextProps>(
  function Lead(props, ref) {
    return <AIMarkdownText ref={ref} {...props} />
  }
)
const Out = forwardRef<HTMLAnchorElement, AIMarkdownLinkProps>(
  function Out(props, ref) {
    return <AIMarkdownLink ref={ref} asChild={false} {...props} />
  }
)
const Vertical = forwardRef<HTMLHRElement, AIMarkdownDividerProps>(
  function Vertical(props, ref) {
    return <AIMarkdownDivider ref={ref} orientation="vertical" {...props} />
  }
)
export const map: AIMarkdownComponents = { h1: BigHeading, p: Lead, a: Out, hr: Vertical }
// @ts-expect-error the variant is fixed: it is not a prop
export const badHeading = <AIMarkdownHeading level={1} variant="display1" />
// @ts-expect-error the variant is fixed: it is not a prop
export const badText = <AIMarkdownText variant="emphasis" />
// @ts-expect-error the color is not a prop: use --sl-ai-markdown-color
export const badColor = <AIMarkdownText color="red" />
const WrapsVariant = forwardRef<HTMLHeadingElement, Omit<AIMarkdownHeadingProps, 'level'>>(
  function WrapsVariant(props, ref) {
    // @ts-expect-error a wrapper cannot pass the variant either
    return <AIMarkdownHeading ref={ref} level={1} variant="display1" {...props} />
  }
)
`)

    expect(errors).toEqual([])
  })

  it('accepts the code block and a wrapper of it under the pre key, ref on the div', () => {
    const errors = diagnose(`${PRELUDE}
const Wrapped = forwardRef<HTMLDivElement, AIMarkdownCodeBlockProps>(
  (props, ref) => <AIMarkdownCodeBlock ref={ref} {...props} />
)
export const map: AIMarkdownComponents = { pre: Wrapped }
export const direct: AIMarkdownComponents = { pre: AIMarkdownCodeBlock }
export const withActions = <AIMarkdownCodeBlock actions={null}><code /></AIMarkdownCodeBlock>
const divRef = { current: null as HTMLDivElement | null }
export const withRef = <AIMarkdownCodeBlock ref={divRef} />
// @ts-expect-error the ref is the root div, not a pre
export const badRef = <AIMarkdownCodeBlock ref={{ current: null as HTMLPreElement | null }} />
`)

    expect(errors).toEqual([])
  })

  it('accepts a tag outside the default set', () => {
    const errors = diagnose(`${PRELUDE}
export const map: AIMarkdownComponents = { callout: Callout }
`)

    expect(errors).toEqual([])
  })

  it('rejects a value that is not a component', () => {
    const errors = diagnose(`${PRELUDE}
export const a: AIMarkdownComponents = {
  // @ts-expect-error a number is not a component
  callout: 1,
}
export const b: AIMarkdownComponents = {
  // @ts-expect-error a string is not a component for an unknown tag
  callout: 'div',
}
`)

    expect(errors).toEqual([])
  })

  it('rejects a string value, under a known tag and under an unknown one', () => {
    const errors = diagnose(`${PRELUDE}
// @ts-expect-error a tag name is not a component, even under another known tag
export const a: AIMarkdownComponents = { h1: 'h2' }
// @ts-expect-error the index signature rejects the string that 'pre' declares
export const b: AIMarkdownComponents = { pre: 'pre' }
// @ts-expect-error a tag name is not a component under the tag's own key
export const c: AIMarkdownComponents = { a: 'a' }
`)

    expect(errors).toEqual([])
  })

  it('has no any in the exported type', () => {
    const source = require('node:fs').readFileSync(
      join(dir, 'types.ts'),
      'utf8'
    )

    expect(source).not.toMatch(/\bany\b(?![- ]?\w*[a-z]* of)/)
  })
})
