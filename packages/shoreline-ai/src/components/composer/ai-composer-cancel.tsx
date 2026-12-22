import { IconButton } from '@vtex/shoreline'
import { forwardRef } from '@vtex/shoreline'

import { useAIStatus } from '../../hooks/use-ai-status'
import { useStopGeneration } from '../../hooks/use-stop-generation'
import { IconSquareFill } from '../icons/icon-square-fill'
import { useComposerMessagesContext } from './composer-messages-context'
import type { AIComposerCancelProps } from './types'

/**
 * Stop button for an in-flight assistant run. It is disabled while no run is
 * active. A click calls `stopGeneration`, so when the transport implements
 * `cancelRun` the button is disabled and shows a loading state (`aria-busy`)
 * while the status is `'canceling'`, and stays enabled in `'cancel_failed'`,
 * where a click tries the cancel again.
 *
 * @status experimental
 */
export const AIComposerCancel = forwardRef<
  HTMLButtonElement,
  AIComposerCancelProps
>(function AIComposerCancel(props, ref) {
  const { onClick, disabled, ...rest } = props
  const getMessage = useComposerMessagesContext()
  const stopGeneration = useStopGeneration()
  const { status, isLoading } = useAIStatus()
  const canceling = status === 'canceling'

  return (
    <IconButton
      {...rest}
      ref={ref}
      label={getMessage('cancel')}
      variant="secondary"
      loading={canceling}
      disabled={disabled || !isLoading}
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
