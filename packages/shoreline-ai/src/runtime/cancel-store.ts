/**
 * The phase of a cancel that waits for the backend to confirm it. Internal.
 */

/**
 * - `idle`: no cancel is waiting.
 * - `canceling`: the run was stopped and `cancelRun` of the transport is
 *   pending.
 * - `cancel_failed`: `cancelRun` rejected; the thread stays busy until a
 *   retry confirms the cancel or the thread changes.
 */
export type CancelPhase = 'idle' | 'canceling' | 'cancel_failed'

/** Holds the cancel phase and tells its subscribers when it changes. */
export interface CancelStore {
  getPhase(): CancelPhase
  setPhase(phase: CancelPhase): void
  subscribe(listener: () => void): () => void
}

export function createCancelStore(): CancelStore {
  let phase: CancelPhase = 'idle'
  const listeners = new Set<() => void>()

  return {
    getPhase: () => phase,
    setPhase(next) {
      if (next === phase) return

      phase = next

      for (const listener of [...listeners]) listener()
    },
    subscribe(listener) {
      listeners.add(listener)

      return () => {
        listeners.delete(listener)
      }
    },
  }
}
