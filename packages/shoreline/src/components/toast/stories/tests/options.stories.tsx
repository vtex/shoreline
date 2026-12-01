import { expect, userEvent, waitFor, within } from '@storybook/test'
import { useState } from 'react'

import { Button } from '../../../button'
import { ToastStack, toast } from '../../index'

export default {
  title: 'components/toast/tests',
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const canvas = within(canvasElement)

    await userEvent.click(canvas.getByText('Dispatch'))

    const description = await canvas.findByText('The agent finished the task')
    const toastElement = description.closest('[data-sl-toast]') as HTMLElement

    await expect(description).toHaveAttribute('data-sl-toast-description')
    await expect(
      within(toastElement).getByTestId('custom-icon')
    ).toBeInTheDocument()

    await userEvent.click(within(toastElement).getByText('Review'))

    await expect(canvas.getByTestId('status')).toHaveTextContent('Reviewed')
    await waitFor(() =>
      expect(
        toastElement.closest('[data-sl-toast-appear]')
      ).not.toHaveAttribute('data-visible', 'true')
    )
  },
  parameters: {
    chromatic: { disableSnapshot: true },
  },
}

export function Options() {
  const [status, setStatus] = useState('Pending')

  return (
    <>
      <ToastStack />
      <span data-testid="status">{status}</span>
      <Button
        onClick={() => {
          toast.success('Done', {
            description: 'The agent finished the task',
            icon: <span data-testid="custom-icon">★</span>,
            action: { label: 'Review', onClick: () => setStatus('Reviewed') },
            duration: 8000,
          })
        }}
      >
        Dispatch
      </Button>
    </>
  )
}
