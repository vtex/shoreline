import { ComposerPrimitive, useAui } from '@assistant-ui/react'
import { forwardRef } from '@vtex/shoreline'
import type { KeyboardEvent } from 'react'

import { useAIContextInternal } from '../provider/ai-context'
import { useStopGeneration } from '../../hooks/use-stop-generation'
import { getRuntimeCore } from '../../runtime/runtime-core'
import { useComposerMessagesContext } from './composer-messages-context'
import type { AIComposerInputProps } from './types'

/**
 * Text input of the composer. It uses the same markup as the Shoreline
 * `Textarea` (`data-sl-textarea` and `data-sl-textarea-input`), so it gets the
 * same styles.
 *
 * Escape stops the run the same way as the stop button: when the transport
 * implements `cancelRun` it asks the backend to cancel and waits for the
 * answer. To keep Escape for something else, call `event.preventDefault()`
 * in your `onKeyDown`.
 *
 * @status experimental
 * @example
 * <AIComposerInput placeholder="Ask anything" />
 * @example
 * <AIComposerInput asChild>
 *   <ComboboxInput asChild>
 *     <textarea />
 *   </ComboboxInput>
 * </AIComposerInput>
 */
export const AIComposerInput = forwardRef<
  HTMLTextAreaElement,
  AIComposerInputProps
>(function AIComposerInput(props, ref) {
  const {
    placeholder: placeholderProp,
    rows = 1,
    autoFocus = false,
    asChild = false,
    className,
    onKeyDown,
    ...htmlProps
  } = props

  const getMessage = useComposerMessagesContext()
  const placeholder = placeholderProp ?? getMessage('placeholder')
  const aui = useAui()
  const { runtime } = useAIContextInternal()
  const stopGeneration = useStopGeneration()

  // Escape goes through the same stop as the stop button, so a cancel that
  // the backend must confirm is never skipped.
  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    onKeyDown?.(event)

    if (
      event.defaultPrevented ||
      event.key !== 'Escape' ||
      event.nativeEvent.isComposing ||
      !aui.thread.source
    ) {
      return
    }

    const { cancel } = getRuntimeCore(runtime)

    // An idle thread has nothing to stop: Escape keeps its default.
    if (!aui.thread.getState().isRunning && cancel.getPhase() === 'idle') return

    event.preventDefault()
    stopGeneration()
  }

  return (
    <div data-sl-textarea className={className}>
      <ComposerPrimitive.Input
        ref={ref}
        asChild={asChild}
        submitMode="enter"
        rows={rows}
        autoFocus={autoFocus}
        placeholder={placeholder}
        data-sl-textarea-input
        data-resizable={false}
        {...htmlProps}
        // The input's own Escape would stop the run without the backend:
        // it stays off, Escape is handled above.
        cancelOnEscape={false}
        onKeyDown={handleKeyDown}
      />
    </div>
  )
})
