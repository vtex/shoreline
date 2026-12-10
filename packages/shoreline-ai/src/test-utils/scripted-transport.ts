import type { RuntimeSnapshot, StreamTransport } from '../runtime/types'

export interface ScriptedTransportOptions {
  /**
   * Resolve this promise to let the last snapshot through. Until then the run
   * stays in its previous state, so a test can assert the running state.
   * @default undefined
   */
  waitBeforeLast?: Promise<void>
}

/**
 * Test transport that yields the given snapshots in order. The last one is the
 * final snapshot of the run.
 *
 * @status experimental
 * @example
 * const transport = createScriptedTransport([
 *   { parts: [], status: 'streaming' },
 *   { parts: [{ type: 'text', text: 'Hi' }], status: 'ready' },
 * ])
 */
export function createScriptedTransport(
  steps: RuntimeSnapshot[],
  options: ScriptedTransportOptions = {}
): StreamTransport {
  const { waitBeforeLast } = options

  return {
    async *run() {
      const last = steps.length - 1

      for (let index = 0; index < last; index++) {
        yield steps[index]
      }

      if (waitBeforeLast) await waitBeforeLast

      return steps[last]
    },
  }
}
