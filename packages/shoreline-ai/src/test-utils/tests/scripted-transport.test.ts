import { describe, expect, it } from 'vitest'

import type { RuntimeRunInput, RuntimeSnapshot } from '../../runtime/types'
import { createScriptedTransport } from '../scripted-transport'

const input = {} as RuntimeRunInput

const steps: RuntimeSnapshot[] = [
  { parts: [{ type: 'text', text: 'a' }], status: 'streaming' },
  { parts: [{ type: 'text', text: 'ab' }], status: 'ready' },
]

describe('createScriptedTransport', () => {
  it('yields the steps in order and returns the last one', async () => {
    const generator = createScriptedTransport(steps).run(input)
    const yielded: RuntimeSnapshot[] = []
    let result = await generator.next()

    while (!result.done) {
      yielded.push(result.value)
      result = await generator.next()
    }

    expect(yielded).toEqual([steps[0]])
    expect(result.value).toEqual(steps[1])
  })

  it('waits for waitBeforeLast before the last step', async () => {
    let release!: () => void
    const gate = new Promise<void>((resolve) => {
      release = resolve
    })
    const generator = createScriptedTransport(steps, {
      waitBeforeLast: gate,
    }).run(input)

    expect((await generator.next()).value).toEqual(steps[0])

    let finished = false
    const last = generator.next().then((result) => {
      finished = true
      return result
    })

    await Promise.resolve()
    await Promise.resolve()
    expect(finished).toBe(false)

    release()
    const result = await last

    expect(result.done).toBe(true)
    expect(result.value).toEqual(steps[1])
  })
})
