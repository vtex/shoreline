import { describe, expect, it, vi } from '@vtex/shoreline-test-utils'
import { renderToString } from 'react-dom/server'

import { MockRuntimeProvider } from '../../test-utils'
import type { StreamTransport } from '../../runtime/types'
import { useAIStatus } from '../use-ai-status'
import { useAIThread } from '../use-ai-thread'

const transport: StreamTransport = {
  // biome-ignore lint/correctness/useYield: the run is never started here
  async *run() {
    return { parts: [], status: 'ready' }
  },
}

function Probe() {
  const { status } = useAIStatus()
  const { messages } = useAIThread()

  return <span>{`${status}:${messages.length}`}</span>
}

describe('server render', () => {
  it('renders the status and thread hooks without a client snapshot error', () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})

    let html = ''

    expect(() => {
      html = renderToString(
        <MockRuntimeProvider transport={transport}>
          <Probe />
        </MockRuntimeProvider>
      )
    }).not.toThrow()

    expect(html).toContain('idle:0')
    expect(consoleError.mock.calls.flat().join(' ')).not.toContain(
      'getServerSnapshot'
    )

    consoleError.mockRestore()
  })
})
