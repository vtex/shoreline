import type { ComponentType } from 'react'

import type {
  AIToolRenderMode,
  AIToolUIRenderProps,
  AIToolUITriggerProps,
} from '../../types/public'

/**
 * How one tool call renders.
 *
 * @status experimental
 * @example
 * const search: AIToolDefinition<{ query: string }> = {
 *   render: ({ args }) => <p>{args.query}</p>,
 * }
 */
export interface AIToolDefinition<TArgs = unknown, TResult = unknown> {
  /**
   * `widget` renders inside the message. `canvas` shows a trigger in the
   * message and the component in `AICanvas`.
   * @default 'widget'
   */
  mode?: AIToolRenderMode
  /**
   * Text of the default canvas trigger.
   * @default undefined
   */
  label?: string
  /** Component that renders the tool call. */
  render: ComponentType<AIToolUIRenderProps<TArgs, TResult>>
  /**
   * Component shown in the message in `canvas` mode.
   * @default undefined
   */
  trigger?: ComponentType<AIToolUITriggerProps<TArgs, TResult>>
  /**
   * Opens the canvas when the tool call appears.
   * @default false
   */
  defaultOpen?: boolean
}

/**
 * Tool UIs by tool name. Pass it to `AIProvider` with `tools`.
 *
 * @status experimental
 * @example
 * const toolkit: AIToolkit = { search: { render: Search } }
 */
export type AIToolkit = Record<string, AIToolDefinition<any, any>>

/**
 * Types a toolkit and returns it unchanged.
 *
 * @status experimental
 * @example
 * const tools = defineAIToolkit({ search: { render: Search } })
 */
export function defineAIToolkit<T extends AIToolkit>(toolkit: T): T {
  return toolkit
}
