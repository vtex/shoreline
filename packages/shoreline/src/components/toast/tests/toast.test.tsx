import {
  act,
  afterEach,
  describe,
  expect,
  fireEvent,
  it,
  render,
  renderHook,
  vi,
  waitFor,
} from '@vtex/shoreline-test-utils'
import {
  toast as toastFactory,
  useToasterStore,
} from 'react-hot-toast/headless'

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

  it('renders a description of 0', () => {
    const { container } = render(<Toast description={0}>Items left</Toast>)

    expect(part(container, 'description')).toHaveTextContent('0')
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

    const child = container.querySelector(
      '[data-sl-toast-container] [data-sl-button]:not([data-sl-toast-action])'
    )

    expect(container.querySelectorAll('[data-sl-toast-action]')).toHaveLength(1)
    expect(child).toHaveTextContent('Child')
    expect(child?.closest('[data-sl-bleed]')).not.toBeNull()
    expect(part(container, 'action')?.closest('[data-sl-bleed]')).toBeNull()
  })

  it('does not dismiss other toasts when it has no id', () => {
    const stack = render(<ToastStack />)

    act(() => {
      toast.success('Stays')
    })
    const alone = render(
      <Toast action={{ label: 'Review', onClick: () => {} }}>Alone</Toast>
    )

    fireEvent.click(part(alone.container, 'action') as Element)
    fireEvent.click(part(alone.container, 'dismiss') as Element)

    expect(
      stack.container.querySelector('[data-sl-toast-appear]')
    ).toHaveAttribute('data-visible', 'true')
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

    try {
      fireEvent.click(part(container, 'action') as Element)

      expect(onClick).toHaveBeenCalledTimes(1)
      await waitFor(() => expect(isVisible(container)).not.toBe('true'))
    } finally {
      window.removeEventListener('error', swallow)
    }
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

describe('toast stack', () => {
  it('uses the icon of toastOptions when the toast has none', () => {
    const { container } = render(
      <ToastStack toastOptions={{ icon: <i data-testid="stack-icon" /> }} />
    )

    act(() => {
      toast.success('Saved')
    })

    expect(
      part(container, 'icon-container')?.querySelector(
        '[data-testid="stack-icon"]'
      )
    ).not.toBeNull()
  })

  it('prefers the icon of the toast over the icon of toastOptions', () => {
    const { container } = render(
      <ToastStack toastOptions={{ icon: <i data-testid="stack-icon" /> }} />
    )

    act(() => {
      toast.success('Saved', { icon: <i data-testid="own-icon" /> })
    })

    const box = part(container, 'icon-container')

    expect(box?.querySelector('[data-testid="own-icon"]')).not.toBeNull()
    expect(box?.querySelector('[data-testid="stack-icon"]')).toBeNull()
  })

  it('pauses the timers while focus is inside the stack', () => {
    const { result } = renderHook(() => useToasterStore())
    const { container } = render(
      <>
        <button type="button">Outside</button>
        <ToastStack />
      </>
    )
    const outside = container.querySelector('button') as HTMLElement

    act(() => {
      toast.success('Done', { action: { label: 'Review', onClick: () => {} } })
    })
    expect(result.current.pausedAt).toBeUndefined()

    act(() => (part(container, 'action') as HTMLElement).focus())
    expect(result.current.pausedAt).toBeDefined()

    act(() => (part(container, 'dismiss') as HTMLElement).focus())
    expect(result.current.pausedAt).toBeDefined()

    act(() => outside.focus())
    expect(result.current.pausedAt).toBeUndefined()
  })

  it('returns focus to where it was after the action is clicked', () => {
    const { result } = renderHook(() => useToasterStore())
    const { container } = render(
      <>
        <button type="button">Outside</button>
        <ToastStack />
      </>
    )
    const outside = container.querySelector('button') as HTMLElement

    act(() => outside.focus())
    act(() => {
      toast.success('Done', { action: { label: 'Review', onClick: () => {} } })
    })
    act(() => (part(container, 'action') as HTMLElement).focus())

    fireEvent.click(part(container, 'action') as Element)

    expect(document.activeElement).toBe(outside)
    expect(result.current.pausedAt).toBeUndefined()
  })
})
