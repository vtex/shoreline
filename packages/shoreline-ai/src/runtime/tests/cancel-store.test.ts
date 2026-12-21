import { describe, expect, it, vi } from 'vitest'

import { createCancelStore } from '../cancel-store'

describe('createCancelStore', () => {
  it('starts idle', () => {
    expect(createCancelStore().getPhase()).toBe('idle')
  })

  it('notifies subscribers once per change', () => {
    const store = createCancelStore()
    const first = vi.fn()
    const second = vi.fn()

    store.subscribe(first)
    store.subscribe(second)
    store.setPhase('canceling')

    expect(store.getPhase()).toBe('canceling')
    expect(first).toHaveBeenCalledTimes(1)
    expect(second).toHaveBeenCalledTimes(1)

    store.setPhase('cancel_failed')

    expect(store.getPhase()).toBe('cancel_failed')
    expect(first).toHaveBeenCalledTimes(2)
  })

  it('does not notify when the phase is unchanged', () => {
    const store = createCancelStore()
    const listener = vi.fn()

    store.subscribe(listener)
    store.setPhase('idle')

    expect(listener).not.toHaveBeenCalled()
  })

  it('unsubscribe stops notifications', () => {
    const store = createCancelStore()
    const listener = vi.fn()
    const unsubscribe = store.subscribe(listener)

    unsubscribe()
    store.setPhase('canceling')

    expect(listener).not.toHaveBeenCalled()
  })
})
