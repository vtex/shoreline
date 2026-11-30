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
      toast.loading('Running', {
        id: 'job',
        description: 'Step 1',
        icon: 'I',
        action: { label: 'Stop', onClick: () => {} },
      })
    })
    act(() => {
      toast.success('Done', { id: 'job' })
    })

    expect(toasts()).toHaveLength(1)
    expect(toasts()[0]).toMatchObject({ id: 'job', variant: 'success' })
    expect(toasts()[0].description).toBeUndefined()
    expect(toasts()[0].icon).toBeUndefined()
    expect(toasts()[0].action).toBeUndefined()
  })
})

describe('toast options on id reuse', () => {
  it('restores the default duration when the new call omits it', () => {
    const toasts = renderStore()

    act(() => {
      toast.critical('Failed', { id: 'job', duration: 8000 })
    })
    act(() => {
      toast.success('Saved', { id: 'job' })
    })

    expect(toasts()).toHaveLength(1)
    expect(toasts()[0].duration).toBe(2000)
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

  it('applies the options of the error state only', async () => {
    const { container } = render(<ToastStack />)

    await act(async () => {
      await toast
        .promise(Promise.reject(new Error('failed')), messages, {
          error: {
            description: 'Try again later',
            action: { label: 'Retry', onClick: () => {} },
          },
        })
        .catch(() => {})
    })

    await waitFor(() =>
      expect(
        container.querySelector('[data-sl-toast-description]')
      ).toHaveTextContent('Try again later')
    )
    expect(container.querySelector('[data-sl-toast-action]')).toHaveTextContent(
      'Retry'
    )
    expect(toastElement(container)).toHaveAttribute('data-variant', 'critical')
  })

  it('shows the spinner on the loading state even with a custom icon', () => {
    const { container } = render(<ToastStack />)

    act(() => {
      toast.promise(new Promise(() => {}), messages, {
        loading: {
          icon: <i data-testid="custom" />,
          description: 'Step 1',
        },
      })
    })

    expect(
      container.querySelector('[data-sl-toast-description]')
    ).toHaveTextContent('Step 1')
    expect(container.querySelector('[data-sl-spinner]')).not.toBeNull()
    expect(container.querySelector('[data-testid="custom"]')).toBeNull()
  })

  it('does not carry loading options into the settled toast', async () => {
    const { container } = render(<ToastStack />)

    await act(async () => {
      await toast.promise(Promise.resolve(), messages, {
        loading: { description: 'Step 1' },
      })
    })

    await waitFor(() =>
      expect(toastElement(container)).toHaveAttribute('data-variant', 'success')
    )
    expect(container.querySelector('[data-sl-toast-description]')).toBeNull()
  })

  it('replaces the loading toast even when a settled state carries an id', async () => {
    const toasts = renderStore()

    await act(async () => {
      await toast.promise(Promise.resolve(), messages, {
        success: { id: 'done', description: 'All set' } as any,
      })
    })

    await waitFor(() => expect(toasts()[0].type).toBe('success'))
    expect(toasts()).toHaveLength(1)
    expect(toasts()[0].description).toBe('All set')
  })
})
