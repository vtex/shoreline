import { useState } from 'react'

import type { AIReasoningStatus } from './types'

type ReasoningTimer = {
  status: AIReasoningStatus
  /** When the status last turned "running", in epoch ms. */
  startedAt: number | undefined
  /** When that run turned "complete", in epoch ms. */
  endedAt: number | undefined
}

/**
 * Times each run of a reasoning panel: when the status turned "running" and
 * when that run completed. A panel that runs again starts a new count.
 *
 * The times live in state, adjusted while rendering when the status changes,
 * so a render React discards records nothing.
 */
export function useReasoningTimer(status: AIReasoningStatus): ReasoningTimer {
  const [timer, setTimer] = useState<ReasoningTimer>(() => ({
    status,
    startedAt: status === 'running' ? Date.now() : undefined,
    endedAt: undefined,
  }))

  if (timer.status === status) return timer

  const now = Date.now()
  const next: ReasoningTimer =
    status === 'running'
      ? { status, startedAt: now, endedAt: undefined }
      : {
          status,
          startedAt: timer.startedAt,
          endedAt: timer.status === 'running' ? now : timer.endedAt,
        }

  setTimer(next)

  return next
}
