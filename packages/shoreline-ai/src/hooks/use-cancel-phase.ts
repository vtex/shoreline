import { useSyncExternalStore } from 'react'

import { useAIContextInternal } from '../components/provider/ai-context'
import type { CancelPhase } from '../runtime/cancel-store'
import { getRuntimeCore } from '../runtime/runtime-core'

const getServerPhase = (): CancelPhase => 'idle'

/**
 * The phase of a cancel that waits for the backend, from the runtime of the
 * nearest provider. Internal.
 */
export function useCancelPhase(): CancelPhase {
  const { cancel } = getRuntimeCore(useAIContextInternal().runtime)

  // On the server no cancel is waiting: the third argument keeps a server
  // render from failing.
  return useSyncExternalStore(cancel.subscribe, cancel.getPhase, getServerPhase)
}
