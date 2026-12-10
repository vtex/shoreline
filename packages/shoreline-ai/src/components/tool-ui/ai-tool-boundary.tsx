/**
 * Internal: isolates one tool UI so a slow or failing tool never breaks the
 * message list. Suspense covers lazy tools, the error boundary covers throws.
 */

import { Component, Suspense, type ReactNode } from 'react'
import { Spinner } from '@vtex/shoreline'

import type { AIToolErrorHandler } from '../../types/public'
import {
  useMessageCatalog,
  useOptionalMessageMessages,
} from '../messages/message-messages-context'
import { AIToolFallback } from './ai-tool-fallback'
import { useAIToolkit } from './tools-context'

export function AIToolLoading() {
  // Inside AIMessages the provider's overrides apply; the canvas sits outside.
  const fromProvider = useOptionalMessageMessages()
  const fromCatalog = useMessageCatalog()
  const getMessage = fromProvider ?? fromCatalog

  return (
    <div data-sl-ai-tool-loading="">
      <Spinner description={getMessage('toolLoading')} />
    </div>
  )
}

export interface AIToolBoundaryProps {
  toolName: string
  toolCallId: string
  args: Record<string, unknown>
  loading: ReactNode
  children: ReactNode
}

interface ErrorBoundaryProps {
  toolName: string
  toolCallId: string
  args: Record<string, unknown>
  onToolError?: AIToolErrorHandler
  children: ReactNode
}

interface ErrorBoundaryState {
  error: unknown
  failed: boolean
}

class ToolErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { error: null, failed: false }

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    return { error, failed: true }
  }

  componentDidCatch(error: unknown) {
    const { onToolError, toolName, toolCallId } = this.props

    onToolError?.(error, { toolName, toolCallId })
  }

  render() {
    if (!this.state.failed) return this.props.children

    const { error } = this.state

    return (
      <AIToolFallback
        toolName={this.props.toolName}
        args={this.props.args}
        status="error"
        output={error instanceof Error ? error.message : String(error)}
      />
    )
  }
}

export function AIToolBoundary(props: AIToolBoundaryProps) {
  const { toolName, toolCallId, args, loading, children } = props
  const { onToolError } = useAIToolkit()

  return (
    <ToolErrorBoundary
      key={toolCallId}
      toolName={toolName}
      toolCallId={toolCallId}
      args={args}
      onToolError={onToolError}
    >
      <Suspense fallback={loading}>{children}</Suspense>
    </ToolErrorBoundary>
  )
}
