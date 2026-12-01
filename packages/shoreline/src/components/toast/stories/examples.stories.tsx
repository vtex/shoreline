import { IconSparkle } from '../../../icons'
import { Button } from '../../button'
import { Stack } from '../../stack'
import { ToastStack, toast } from '../index'

export default {
  title: 'components/toast',
  parameters: {
    chromatic: { disableSnapshot: true },
  },
}

export function ToastFunction() {
  return (
    <Stack>
      <ToastStack />
      <Button
        onClick={() => {
          toast.informational('Informational!')
        }}
      >
        Informational
      </Button>
      <Button
        onClick={() => {
          toast.success('Success!')
        }}
      >
        Success
      </Button>
      <Button
        onClick={() => {
          toast.warning('Warning!')
        }}
      >
        Warning
      </Button>
      <Button
        onClick={() => {
          toast.critical('Critical!')
        }}
      >
        Critical
      </Button>
      <Button
        onClick={() => {
          toast.promise(
            new Promise((resolve) => {
              setTimeout(resolve, 2000)
            }),
            {
              success: 'Resolved',
              error: 'Promisse has error',
              loading: 'Loading',
            }
          )
        }}
      >
        Promise
      </Button>
      <Button
        onClick={() => {
          toast.dismiss()
        }}
      >
        Cleanup all
      </Button>
      <Button
        onClick={() => {
          const id = toast.loading('Loading...')
          setTimeout(() => toast.dismiss(id), 2000)
        }}
      >
        Cleanup loading toast after 2 seconds!
      </Button>
    </Stack>
  )
}

export function ToastOptions() {
  return (
    <Stack>
      <ToastStack />
      <Button
        onClick={() => {
          toast.critical('Not saved', {
            description: 'Check your connection and try again',
          })
        }}
      >
        Description
      </Button>
      <Button
        onClick={() => {
          toast.critical('Not saved', {
            description: 'Check your connection and try again',
            action: { label: 'Try again', onClick: () => {} },
          })
        }}
      >
        Action
      </Button>
      <Button
        onClick={() => {
          toast.informational('The agent finished', {
            description: 'Improve winter collection titles',
            action: { label: 'Review', variant: 'primary', onClick: () => {} },
            duration: 8000,
          })
        }}
      >
        Primary action, 8 seconds
      </Button>
      <Button
        onClick={() => {
          toast.informational('Suggestions ready', { icon: <IconSparkle /> })
        }}
      >
        Custom icon
      </Button>
      <Button
        onClick={() => {
          toast.loading('Saving', { id: 'save', description: 'Step 1 of 2' })
          setTimeout(() => toast.success('Saved', { id: 'save' }), 2000)
        }}
      >
        Same id updates the toast
      </Button>
      <Button
        onClick={() => {
          toast.promise(
            new Promise((_, reject) => {
              setTimeout(reject, 2000)
            }),
            { loading: 'Saving', success: 'Saved', error: 'Not saved' },
            { error: { action: { label: 'Try again', onClick: () => {} } } }
          )
        }}
      >
        Promise with an action on error
      </Button>
    </Stack>
  )
}
