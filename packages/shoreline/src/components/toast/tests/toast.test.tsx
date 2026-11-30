import {
  act,
  afterEach,
  describe,
  expect,
  fireEvent,
  it,
  render,
  vi,
  waitFor,
} from '@vtex/shoreline-test-utils'
import { toast as toastFactory } from 'react-hot-toast/headless'

import { Button } from '../../button'
import { ToastStack, toast } from '../index'
import { Toast } from '../toast'

afterEach(() => {
  act(() => {
    toastFactory.remove()
  })
})

function part(container: HTMLElement, name: string) {
  return container.querySelector(`[data-sl-toast-${name}]`)
}

describe('toast parts', () => {
  it('renders a plain string message with the message attribute only', () => {
    const { container } = render(<Toast variant="success">Saved</Toast>)

    expect(part(container, 'message')).toHaveTextContent('Saved')
    expect(part(container, 'description')).toBeNull()
    expect(part(container, 'action')).toBeNull()
    expect(part(container, 'dismiss')).toHaveAccessibleName('dismiss')
  })

  it('renders the description', () => {
    const { container } = render(
      <Toast description="Check the connection">Failed</Toast>
    )

    expect(part(container, 'description')).toHaveTextContent(
      'Check the connection'
    )
  })

  it('replaces the variant icon with the custom icon', () => {
    const { container } = render(
      <Toast icon={<i data-testid="custom" />}>Hi</Toast>
    )
    const box = part(container, 'icon-container')

    expect(box?.querySelector('[data-testid="custom"]')).not.toBeNull()
    expect(box?.querySelectorAll('svg')).toHaveLength(0)
  })

  it('shows the spinner while loading even with a custom icon', () => {
    const { container } = render(
      <Toast loading icon={<i data-testid="custom" />}>
        Hi
      </Toast>
    )
    const box = part(container, 'icon-container')

    expect(box?.querySelector('[data-sl-spinner]')).not.toBeNull()
    expect(box?.querySelector('[data-testid="custom"]')).toBeNull()
  })

  it.each([
    [undefined, 'secondary'],
    ['primary', 'primary'],
    ['criticalTertiary', 'criticalTertiary'],
  ] as const)(
    'renders the action with variant %s as %s',
    (variant, expected) => {
      const { container } = render(
        <Toast action={{ label: 'Review', onClick: () => {}, variant }}>
          Done
        </Toast>
      )

      expect(part(container, 'action')).toHaveAttribute(
        'data-variant',
        expected
      )
      expect(part(container, 'action')).toHaveTextContent('Review')
    }
  )

  it('keeps a Button child untouched next to the action option', () => {
    const { container } = render(
      <Toast action={{ label: 'Review', onClick: () => {} }}>
        Text
        <Button variant="tertiary">Child</Button>
      </Toast>
    )

    expect(container.querySelectorAll('[data-sl-toast-action]')).toHaveLength(1)
    expect(
      container.querySelectorAll('[data-sl-toast-container] [data-sl-button]')
    ).toHaveLength(2)
  })
})

describe('toast action', () => {
  function isVisible(container: HTMLElement) {
    return container
      .querySelector('[data-sl-toast-appear]')
      ?.getAttribute('data-visible')
  }

  it('calls onClick and dismisses the toast', async () => {
    const onClick = vi.fn()
    const { container } = render(<ToastStack />)

    act(() => {
      toast.success('Done', { action: { label: 'Review', onClick } })
    })
    expect(isVisible(container)).toBe('true')

    fireEvent.click(part(container, 'action') as Element)

    expect(onClick).toHaveBeenCalledTimes(1)
    await waitFor(() => expect(isVisible(container)).not.toBe('true'))
  })

  it('dismisses the toast even when onClick throws', async () => {
    // React rethrows handler errors on the window; keep them out of the run
    const swallow = (event: ErrorEvent) => event.preventDefault()
    window.addEventListener('error', swallow)
    const onClick = vi.fn(() => {
      throw new Error('failed')
    })
    const { container } = render(<ToastStack />)

    act(() => {
      toast.success('Done', { action: { label: 'Review', onClick } })
    })

    fireEvent.click(part(container, 'action') as Element)

    expect(onClick).toHaveBeenCalledTimes(1)
    await waitFor(() => expect(isVisible(container)).not.toBe('true'))
    window.removeEventListener('error', swallow)
  })

  it('renders the options dispatched through the stack', () => {
    const { container } = render(<ToastStack />)

    act(() => {
      toast.critical('Failed', {
        description: 'Check the connection',
        icon: <i data-testid="custom" />,
      })
    })

    expect(part(container, 'description')).toHaveTextContent(
      'Check the connection'
    )
    expect(
      part(container, 'icon-container')?.querySelector('[data-testid="custom"]')
    ).not.toBeNull()
  })
})
