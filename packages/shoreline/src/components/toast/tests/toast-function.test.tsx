import {
  act,
  afterEach,
  describe,
  expect,
  it,
  render,
  renderHook,
  waitFor,
} from '@vtex/shoreline-test-utils'
import {
  toast as toastFactory,
  useToasterStore,
} from 'react-hot-toast/headless'

import { ToastStack, toast } from '../index'

afterEach(() => {
  act(() => {
    toastFactory.remove()
  })
})

const messages = { loading: 'Loading', success: 'Resolved', error: 'Rejected' }

function toastElement(container: HTMLElement) {
  return container.querySelector('[data-sl-toast]')
}

function renderStore() {
  const { result } = renderHook(() => useToasterStore())

  return () => result.current.toasts as any[]
}

describe('toast options', () => {
  it('stores description, icon and action on the toast', () => {
    const toasts = renderStore()
    const action = { label: 'Retry', onClick: () => {} }
    let id = ''

    act(() => {
      id = toast.critical('Failed', {
        description: 'Check the connection',
        icon: 'I',
        action,
      })
    })

    expect(toasts().find((t) => t.id === id)).toMatchObject({
      variant: 'critical',
      description: 'Check the connection',
      icon: 'I',
      action,
    })
  })

  it('forwards duration and id', () => {
    const toasts = renderStore()
    let id = ''

    act(() => {
      id = toast.success('Saved', { duration: 8000, id: 'fixed' })
    })

    expect(id).toBe('fixed')
    expect(toasts()[0].duration).toBe(8000)
  })

  it('keeps the library default duration when none is passed', () => {
    const toasts = renderStore()

    act(() => {
      toast.success('Saved')
    })

    expect(toasts()[0].duration).toBe(2000)
  })

  it('clears options omitted when an id is reused', () => {
    const toasts = renderStore()

    act(() => {
      toast.loading('Running', { id: 'job', description: 'Step 1', icon: 'I' })
    })
    act(() => {
      toast.success('Done', { id: 'job' })
    })

    expect(toasts()).toHaveLength(1)
    expect(toasts()[0]).toMatchObject({ id: 'job', variant: 'success' })
    expect(toasts()[0].description).toBeUndefined()
    expect(toasts()[0].icon).toBeUndefined()
  })
})

describe('toast.promise', () => {
  it('uses the success variant when the promise resolves', async () => {
    const { container } = render(<ToastStack />)

    await act(async () => {
      await toast.promise(Promise.resolve(), messages)
    })

    await waitFor(() =>
      expect(toastElement(container)).toHaveAttribute('data-variant', 'success')
    )
  })

  it('uses the critical variant when the promise rejects', async () => {
    const { container } = render(<ToastStack />)

    await act(async () => {
      await toast
        .promise(Promise.reject(new Error('failed')), messages)
        .catch(() => {})
    })

    await waitFor(() =>
      expect(toastElement(container)).toHaveAttribute(
        'data-variant',
        'critical'
      )
    )
  })
})
