import { createContext, useContext, useId } from 'react'
import type {
  ComponentPropsWithoutRef,
  ReactElement,
  RefAttributes,
} from 'react'
import type { ExtraProps } from 'react-markdown'
import { Checkbox, Text, forwardRef } from '@vtex/shoreline'
import type { CheckboxProps } from '@vtex/shoreline'

/**
 * The id of the text of the task item being rendered, for its checkbox.
 * Internal: `AIMarkdownText` reads it to render a `div` inside a task item,
 * where the checkbox (a `label` holding `div`s) would be invalid in a `p`.
 * Every list item provides it, so a nested plain item resets it.
 */
export const TaskLabelContext = createContext<string | undefined>(undefined)

const hasClass = (className: string | undefined, name: string) =>
  className?.split(/\s+/).includes(name) ?? false

/**
 * Numbered list of markdown. It forwards `start`, `reversed` and `type`.
 *
 * @status experimental
 *
 * @example
 * <AIMarkdownOrderedList start={3}>
 *   <AIMarkdownListItem>Third</AIMarkdownListItem>
 * </AIMarkdownOrderedList>
 */
export const AIMarkdownOrderedList = forwardRef<
  HTMLOListElement,
  AIMarkdownOrderedListProps
>(function AIMarkdownOrderedList(props, ref) {
  const { node: _node, ...otherProps } = props

  return (
    <ol
      ref={ref}
      data-sl-ai-markdown-list
      data-type="ordered"
      {...otherProps}
    />
  )
})

export interface AIMarkdownOrderedListOptions {
  /**
   * The syntax tree node that react-markdown passes. It is never forwarded
   * to the DOM.
   * @default undefined
   */
  node?: ExtraProps['node']
}

export type AIMarkdownOrderedListProps = AIMarkdownOrderedListOptions &
  ComponentPropsWithoutRef<'ol'>

/**
 * Bulleted list of markdown. A list that holds task items (the
 * `contains-task-list` class of `remark-gfm`) keeps its bullets, with the checkbox after the bullet.
 *
 * @status experimental
 *
 * @example
 * <AIMarkdownUnorderedList>
 *   <AIMarkdownListItem>Item</AIMarkdownListItem>
 * </AIMarkdownUnorderedList>
 */
export const AIMarkdownUnorderedList = forwardRef<
  HTMLUListElement,
  AIMarkdownUnorderedListProps
>(function AIMarkdownUnorderedList(props, ref) {
  const { node: _node, ...otherProps } = props

  return (
    <ul
      ref={ref}
      data-sl-ai-markdown-list
      data-type="unordered"
      data-task-list={
        hasClass(otherProps.className, 'contains-task-list') ? '' : undefined
      }
      {...otherProps}
    />
  )
})

export interface AIMarkdownUnorderedListOptions {
  /**
   * The syntax tree node that react-markdown passes. It is never forwarded
   * to the DOM.
   * @default undefined
   */
  node?: ExtraProps['node']
}

export type AIMarkdownUnorderedListProps = AIMarkdownUnorderedListOptions &
  ComponentPropsWithoutRef<'ul'>

/**
 * List item of markdown. Its content sits in a Shoreline `Text` block, so
 * paragraphs and nested lists are valid children.
 *
 * @status experimental
 *
 * @example
 * <AIMarkdownListItem>Item</AIMarkdownListItem>
 */
export const AIMarkdownListItem = forwardRef<
  HTMLLIElement,
  AIMarkdownListItemProps
>(function AIMarkdownListItem(props, ref) {
  const { node: _node, children, ...otherProps } = props
  const textId = useId()
  const isTask = hasClass(otherProps.className, 'task-list-item')

  return (
    <li
      ref={ref}
      data-sl-ai-markdown-list-item
      data-task={isTask ? '' : undefined}
      {...otherProps}
    >
      <TaskLabelContext.Provider value={isTask ? textId : undefined}>
        <Text
          as="div"
          variant="body"
          id={isTask ? textId : undefined}
          data-sl-ai-markdown-list-item-content
        >
          {children}
        </Text>
      </TaskLabelContext.Provider>
    </li>
  )
})

export interface AIMarkdownListItemOptions {
  /**
   * The syntax tree node that react-markdown passes. It is never forwarded
   * to the DOM.
   * @default undefined
   */
  node?: ExtraProps['node']
}

export type AIMarkdownListItemProps = AIMarkdownListItemOptions &
  ComponentPropsWithoutRef<'li'>

/**
 * Checkbox of a task list item. It is always disabled and reflects `checked`;
 * the `type` that react-markdown passes is ignored. Inside an
 * `AIMarkdownListItem` of a task, its accessible name is the item text.
 *
 * @status experimental
 *
 * @example
 * <AIMarkdownTaskCheckbox checked />
 */
export const AIMarkdownTaskCheckbox: (
  props: AIMarkdownTaskCheckboxProps & RefAttributes<HTMLDivElement>
) => ReactElement | null = forwardRef<
  HTMLDivElement,
  AIMarkdownTaskCheckboxProps
>(function AIMarkdownTaskCheckbox(props, ref) {
  const { node: _node, type: _type, value, ...otherProps } = props
  const labelId = useContext(TaskLabelContext)

  return (
    <Checkbox
      ref={ref}
      aria-labelledby={labelId}
      data-sl-ai-markdown-task-checkbox
      value={value === undefined ? undefined : String(value)}
      {...otherProps}
      disabled
    />
  )
})

export interface AIMarkdownTaskCheckboxOptions {
  /**
   * The syntax tree node that react-markdown passes. It is never forwarded
   * to the DOM.
   * @default undefined
   */
  node?: ExtraProps['node']
  /**
   * The `value` of an `input` element. It is wider than the Shoreline
   * `Checkbox` one so the component fits the `input` key of the element map;
   * it is converted to a string.
   * @default undefined
   */
  value?: ComponentPropsWithoutRef<'input'>['value']
}

export type AIMarkdownTaskCheckboxProps = AIMarkdownTaskCheckboxOptions &
  Omit<CheckboxProps, 'value'>
