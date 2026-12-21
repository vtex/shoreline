import { IconButton } from '@vtex/shoreline'
import { forwardRef } from '@vtex/shoreline'

import { useAIStatus } from '../../hooks/use-ai-status'
import { useAIThread } from '../../hooks/use-ai-thread'
import { IconSquareFill } from '../icons/icon-square-fill'
import { useComposerMessagesContext } from './composer-messages-context'
import type { AIComposerCancelProps } from './types'

/**
 * Stop button for an in-flight assistant run. A click calls
 * `stopGeneration`, so when the transport implements `cancelRun` the button is
 * disabled (`aria-busy`) while the status is `'canceling'` and stays enabled in
 * `'cancel_failed'`, where a click tries the cancel again.
 *
 * @status experimental
 */
export const AIComposerCancel = forwardRef<
  HTMLButtonElement,
  AIComposerCancelProps
>(function AIComposerCancel(props, ref) {
  const { onClick, disabled, ...rest } = props
  const getMessage = useComposerMessagesContext()
  const { stopGeneration } = useAIThread()
  const { status } = useAIStatus()
  const canceling = status === 'canceling'

  return (
    <IconButton
      {...rest}
      ref={ref}
      label={getMessage('cancel')}
      variant="secondary"
      disabled={disabled || canceling}
      aria-busy={canceling || undefined}
      data-sl-ai-composer-cancel
      onClick={(event) => {
        onClick?.(event)

        if (event.defaultPrevented) return

        stopGeneration()
      }}
    >
      <IconSquareFill />
    </IconButton>
  )
})
