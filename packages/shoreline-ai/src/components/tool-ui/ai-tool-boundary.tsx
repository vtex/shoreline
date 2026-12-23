/**
 * Internal: isolates one tool UI so a slow or failing tool never breaks the
 * message list. Suspense covers lazy tools, the error boundary covers throws.
 */

import { Component, Suspense, type ReactNode } from 'react'
import { Spinner } from '@vtex/shoreline'

import type { AIToolErrorHandler, ToolStatus } from '../../types/public'
import {
  useMessageCatalog,
  useOptionalMessageMessages,
} from '../messages/message-messages-context'
import { AIToolFallback } from './ai-tool-fallback'
import { useAIToolkit } from './tools-context'

/** The strings of the closest message catalog, with provider overrides. */
function useToolMessages() {
  // Inside AIMessages the provider's overrides apply; the canvas sits outside.
  const fromProvider = useOptionalMessageMessages()
  const fromCatalog = useMessageCatalog()

  return fromProvider ?? fromCatalog
}

export function AIToolLoading() {
  const getMessage = useToolMessages()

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
  status: ToolStatus
  loading: ReactNode
  children: ReactNode
}

interface ErrorBoundaryProps {
  toolName: string
  toolCallId: string
  args: Record<string, unknown>
  status: ToolStatus
  errorMessage: string
  onToolError?: AIToolErrorHandler
  children: ReactNode
}

interface ErrorBoundaryState {
  failed: boolean
}

class ToolErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { failed: false }

  // True from a reported failure until the tool renders again, so a tool
  // that keeps throwing while its args stream is reported once.
  private reported = false

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { failed: true }
  }

  componentDidCatch(error: unknown) {
    if (this.reported) return

    this.reported = true

    const { onToolError, toolName, toolCallId } = this.props

    onToolError?.(error, { toolName, toolCallId })
  }

  componentDidUpdate(previous: ErrorBoundaryProps) {
    if (!this.state.failed) {
      this.reported = false
      return
    }

    // New args or a new status may be what the tool was waiting for: try
    // again. A tool that still throws comes back here without a new report.
    if (
      previous.args !== this.props.args ||
      previous.status !== this.props.status
    ) {
      this.setState({ failed: false })
    }
  }

  render() {
    if (!this.state.failed) return this.props.children

    // The error itself goes to `onToolError`; people see a generic message.
    return (
      <AIToolFallback
        toolName={this.props.toolName}
        args={this.props.args}
        status="error"
        output={this.props.errorMessage}
      />
    )
  }
}

export function AIToolBoundary(props: AIToolBoundaryProps) {
  const { toolName, toolCallId, args, status, loading, children } = props
  const { onToolError } = useAIToolkit()
  const getMessage = useToolMessages()

  return (
    <ToolErrorBoundary
      key={toolCallId}
      toolName={toolName}
      toolCallId={toolCallId}
      args={args}
      status={status}
      errorMessage={getMessage('toolError')}
      onToolError={onToolError}
    >
      <Suspense fallback={loading}>{children}</Suspense>
    </ToolErrorBoundary>
  )
}
