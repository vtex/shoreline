import { useAui } from '@assistant-ui/react'
import { useCallback } from 'react'

import { useAIContextInternal } from '../components/provider/ai-context'

/**
 * The `stopGeneration` of `useAIThread`, without a subscription to the
 * messages of the thread. Internal: used by the stop button and the Escape
 * key of the composer input.
 */
export function useStopGeneration(): () => void {
  const { stopRun } = useAIContextInternal()
  const aui = useAui()

  return useCallback(() => {
    if (!aui.thread.source) return

    stopRun()
  }, [aui, stopRun])
}
