import type {
  ComponentPropsWithoutRef,
  CSSProperties,
  ReactElement,
  RefAttributes,
} from 'react'
import type { ExtraProps } from 'react-markdown'
import {
  Table,
  TableBody,
  TableCell,
  TableHeader,
  TableHeaderCell,
  TableRow,
  forwardRef,
} from '@vtex/shoreline'
import type {
  TableBodyProps,
  TableCellProps,
  TableHeaderCellProps,
  TableHeaderProps,
  TableRowProps,
} from '@vtex/shoreline'

type Node = NonNullable<ExtraProps['node']>
type Child = Node['children'][number]

/**
 * `auto`, not `max-content`, as the upper bound: an auto track still sizes to
 * its content but takes an even share of the extra room when the table is
 * stretched by `min-width: 100%`.
 */
const COLUMN_WIDTH = 'minmax(min-content, auto)'

const isElement = (child: Child, tagName?: string): child is Node =>
  child.type === 'element' &&
  (tagName === undefined || child.tagName === tagName)

/** The first row of the head, or of the body when there is no head. */
function firstRow(node: Node | undefined): Node | undefined {
  const section =
    node?.children.find((child) => isElement(child, 'thead')) ??
    node?.children.find((child) => isElement(child, 'tbody'))

  return section && isElement(section)
    ? section.children.find((child) => isElement(child, 'tr'))
    : undefined
}

const textOf = (child: Child): string =>
  child.type === 'text'
    ? child.value
    : child.type === 'element'
      ? child.children.map(textOf).join('')
      : ''

/** Alignment values of an `td` / `th`, plus the Shoreline ones. */
type CellAlign =
  | 'start'
  | 'end'
  | 'left'
  | 'right'
  | 'center'
  | 'justify'
  | 'char'

/**
 * Reads the GFM column alignment, which reaches a cell as a `text-align`
 * style. An explicit `align` prop is the fallback.
 */
function cellAlignment(style: CSSProperties | undefined, align?: CellAlign) {
  const { textAlign, ...otherStyle } = style ?? {}
  const value = textAlign ?? align

  return {
    align: value === 'right' || value === 'end' ? 'end' : 'start',
    center: value === 'center',
    style: Object.keys(otherStyle).length > 0 ? otherStyle : undefined,
  } as const
}

/**
 * Table of markdown: a scroll wrapper around the Shoreline `Table`. The
 * column count comes from the `node` that react-markdown passes, so a replaced
 * `thead` or `tr` keeps the grid. It is meant to be used through the element
 * map (the `table` key): rendered by hand there is no `node`, the grid has no
 * column widths and the region has no name. Its props and `ref` are those of
 * the wrapper `div`; the wrapper is a focusable region named after the header
 * row.
 *
 * @status experimental
 *
 * @example
 * <AIMarkdown components={{ table: AIMarkdownTable }}>{source}</AIMarkdown>
 */
export const AIMarkdownTable: (
  props: AIMarkdownTableProps & RefAttributes<HTMLDivElement>
) => ReactElement | null = forwardRef<HTMLDivElement, AIMarkdownTableProps>(
  function AIMarkdownTable(props, ref) {
    const { node, children, ...otherProps } = props
    const row = firstRow(node)
    const cells = row?.children.filter((child) => isElement(child)) ?? []
    const label = cells.map(textOf).join(', ')

    return (
      <div
        ref={ref}
        // A scrollable region must be reachable by keyboard so its content
        // can be scrolled without a pointer. The wrapper is a div, not a
        // section, because its public props and ref are those of a div.
        // biome-ignore lint/a11y/useSemanticElements: the wrapper is a div by contract
        role="region"
        // biome-ignore lint/a11y/noNoninteractiveTabindex: scrollable region
        tabIndex={0}
        aria-label={label || undefined}
        data-sl-ai-markdown-table
        {...otherProps}
      >
        <Table columnWidths={Array(cells.length).fill(COLUMN_WIDTH)}>
          {children}
        </Table>
      </div>
    )
  }
)

export interface AIMarkdownTableOptions {
  /**
   * The syntax tree node that react-markdown passes. It is never forwarded
   * to the DOM.
   * @default undefined
   */
  node?: ExtraProps['node']
}

export type AIMarkdownTableProps = AIMarkdownTableOptions &
  ComponentPropsWithoutRef<'div'>

/**
 * Head of a markdown table.
 *
 * @status experimental
 *
 * @example
 * <AIMarkdownTableHeader>
 *   <AIMarkdownTableRow>...</AIMarkdownTableRow>
 * </AIMarkdownTableHeader>
 */
export const AIMarkdownTableHeader: (
  props: AIMarkdownTableHeaderProps & RefAttributes<HTMLDivElement>
) => ReactElement | null = forwardRef<
  HTMLDivElement,
  AIMarkdownTableHeaderProps
>(function AIMarkdownTableHeader(props, ref) {
  const { node: _node, ...otherProps } = props

  return (
    <TableHeader ref={ref} data-sl-ai-markdown-table-header {...otherProps} />
  )
})

export interface AIMarkdownTableHeaderOptions {
  /**
   * The syntax tree node that react-markdown passes. It is never forwarded
   * to the DOM.
   * @default undefined
   */
  node?: ExtraProps['node']
}

export type AIMarkdownTableHeaderProps = AIMarkdownTableHeaderOptions &
  TableHeaderProps

/**
 * Body of a markdown table.
 *
 * @status experimental
 *
 * @example
 * <AIMarkdownTableBody>
 *   <AIMarkdownTableRow>...</AIMarkdownTableRow>
 * </AIMarkdownTableBody>
 */
export const AIMarkdownTableBody: (
  props: AIMarkdownTableBodyProps & RefAttributes<HTMLDivElement>
) => ReactElement | null = forwardRef<HTMLDivElement, AIMarkdownTableBodyProps>(
  function AIMarkdownTableBody(props, ref) {
    const { node: _node, ...otherProps } = props

    return (
      <TableBody ref={ref} data-sl-ai-markdown-table-body {...otherProps} />
    )
  }
)

export interface AIMarkdownTableBodyOptions {
  /**
   * The syntax tree node that react-markdown passes. It is never forwarded
   * to the DOM.
   * @default undefined
   */
  node?: ExtraProps['node']
}

export type AIMarkdownTableBodyProps = AIMarkdownTableBodyOptions &
  TableBodyProps

/**
 * Row of a markdown table.
 *
 * @status experimental
 *
 * @example
 * <AIMarkdownTableRow>
 *   <AIMarkdownTableCell>Cell</AIMarkdownTableCell>
 * </AIMarkdownTableRow>
 */
export const AIMarkdownTableRow: (
  props: AIMarkdownTableRowProps & RefAttributes<HTMLDivElement>
) => ReactElement | null = forwardRef<HTMLDivElement, AIMarkdownTableRowProps>(
  function AIMarkdownTableRow(props, ref) {
    const { node: _node, ...otherProps } = props

    return <TableRow ref={ref} data-sl-ai-markdown-table-row {...otherProps} />
  }
)

export interface AIMarkdownTableRowOptions {
  /**
   * The syntax tree node that react-markdown passes. It is never forwarded
   * to the DOM.
   * @default undefined
   */
  node?: ExtraProps['node']
}

export type AIMarkdownTableRowProps = AIMarkdownTableRowOptions & TableRowProps

/**
 * Header cell of a markdown table. The GFM column alignment arrives as a
 * `text-align` style: `left` maps to `align="start"`, `right` to
 * `align="end"` and `center` to `data-align="center"`. That style is not
 * forwarded.
 *
 * @status experimental
 *
 * @example
 * <AIMarkdownTableHeaderCell>Name</AIMarkdownTableHeaderCell>
 */
export const AIMarkdownTableHeaderCell: (
  props: AIMarkdownTableHeaderCellProps & RefAttributes<HTMLDivElement>
) => ReactElement | null = forwardRef<
  HTMLDivElement,
  AIMarkdownTableHeaderCellProps
>(function AIMarkdownTableHeaderCell(props, ref) {
  const { node: _node, style, align, children, ...otherProps } = props
  const alignment = cellAlignment(style, align)

  return (
    <TableHeaderCell
      ref={ref}
      data-sl-ai-markdown-table-header-cell
      data-align={alignment.center ? 'center' : undefined}
      align={alignment.align}
      style={alignment.style}
      {...otherProps}
    >
      <span data-sl-ai-markdown-table-cell-content>{children}</span>
    </TableHeaderCell>
  )
})

export interface AIMarkdownTableHeaderCellOptions {
  /**
   * The syntax tree node that react-markdown passes. It is never forwarded
   * to the DOM.
   * @default undefined
   */
  node?: ExtraProps['node']
  /**
   * Cell content alignment. It also accepts the `th` values so the component
   * fits the `th` key of the element map: `left` is `start`, `right` is
   * `end`, `center` sets `data-align="center"`, the rest is `start`.
   * @default 'start'
   */
  align?: CellAlign
}

export type AIMarkdownTableHeaderCellProps = AIMarkdownTableHeaderCellOptions &
  Omit<TableHeaderCellProps, 'align'>

/**
 * Cell of a markdown table. The GFM column alignment arrives as a
 * `text-align` style: `left` maps to `align="start"`, `right` to
 * `align="end"` and `center` to `data-align="center"`. That style is not
 * forwarded.
 *
 * @status experimental
 *
 * @example
 * <AIMarkdownTableCell>Value</AIMarkdownTableCell>
 */
export const AIMarkdownTableCell: (
  props: AIMarkdownTableCellProps & RefAttributes<HTMLDivElement>
) => ReactElement | null = forwardRef<HTMLDivElement, AIMarkdownTableCellProps>(
  function AIMarkdownTableCell(props, ref) {
    const { node: _node, style, align, children, ...otherProps } = props
    const alignment = cellAlignment(style, align)

    return (
      <TableCell
        ref={ref}
        data-sl-ai-markdown-table-cell
        data-align={alignment.center ? 'center' : undefined}
        align={alignment.align}
        style={alignment.style}
        {...otherProps}
      >
        <span data-sl-ai-markdown-table-cell-content>{children}</span>
      </TableCell>
    )
  }
)

export interface AIMarkdownTableCellOptions {
  /**
   * The syntax tree node that react-markdown passes. It is never forwarded
   * to the DOM.
   * @default undefined
   */
  node?: ExtraProps['node']
  /**
   * Cell content alignment. It also accepts the `td` values so the component
   * fits the `td` key of the element map: `left` is `start`, `right` is
   * `end`, `center` sets `data-align="center"`, the rest is `start`.
   * @default 'start'
   */
  align?: CellAlign
}

export type AIMarkdownTableCellProps = AIMarkdownTableCellOptions &
  Omit<TableCellProps, 'align'>
