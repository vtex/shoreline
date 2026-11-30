import {
  act,
  afterEach,
  describe,
  expect,
  it,
  render,
  waitFor,
} from '@vtex/shoreline-test-utils'
import { toast as toastFactory } from 'react-hot-toast/headless'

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
