import { AIMarkdownBlockquote } from './ai-markdown-blockquote'
import { AIMarkdownCodeBlock } from './ai-markdown-code-block'
import { AIMarkdownDivider } from './ai-markdown-divider'
import { AIMarkdownHeading } from './ai-markdown-heading'
import type { AIMarkdownHeadingProps } from './ai-markdown-heading'
import { AIMarkdownImage } from './ai-markdown-image'
import {
  AIMarkdownDelete,
  AIMarkdownEmphasis,
  AIMarkdownStrong,
} from './ai-markdown-inline'
import { AIMarkdownInlineCode } from './ai-markdown-inline-code'
import { AIMarkdownLink } from './ai-markdown-link'
import {
  AIMarkdownListItem,
  AIMarkdownOrderedList,
  AIMarkdownTaskCheckbox,
  AIMarkdownUnorderedList,
} from './ai-markdown-list'
import {
  AIMarkdownTable,
  AIMarkdownTableBody,
  AIMarkdownTableCell,
  AIMarkdownTableHeader,
  AIMarkdownTableHeaderCell,
  AIMarkdownTableRow,
} from './ai-markdown-table'
import { AIMarkdownText } from './ai-markdown-text'
import type { AIMarkdownComponents } from './types'

type LevelProps = Omit<AIMarkdownHeadingProps, 'level'>

const AIMarkdownH1 = (props: LevelProps) => (
  <AIMarkdownHeading {...props} level={1} />
)
const AIMarkdownH2 = (props: LevelProps) => (
  <AIMarkdownHeading {...props} level={2} />
)
const AIMarkdownH3 = (props: LevelProps) => (
  <AIMarkdownHeading {...props} level={3} />
)
const AIMarkdownH4 = (props: LevelProps) => (
  <AIMarkdownHeading {...props} level={4} />
)
const AIMarkdownH5 = (props: LevelProps) => (
  <AIMarkdownHeading {...props} level={5} />
)
const AIMarkdownH6 = (props: LevelProps) => (
  <AIMarkdownHeading {...props} level={6} />
)

/** The default element map. A module constant; never mutate it. */
export const aiMarkdownComponents: AIMarkdownComponents = {
  p: AIMarkdownText,
  h1: AIMarkdownH1,
  h2: AIMarkdownH2,
  h3: AIMarkdownH3,
  h4: AIMarkdownH4,
  h5: AIMarkdownH5,
  h6: AIMarkdownH6,
  strong: AIMarkdownStrong,
  em: AIMarkdownEmphasis,
  del: AIMarkdownDelete,
  a: AIMarkdownLink,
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
