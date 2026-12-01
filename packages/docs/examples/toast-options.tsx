import { Button, Flex, IconSparkle, ToastStack, toast } from '@vtex/shoreline'

export default function Example() {
  return (
    <Flex>
      <Button
        onClick={() =>
          toast.critical('Not saved', {
            description: 'Check your connection and try again',
            action: { label: 'Try again', onClick: () => {} },
          })
        }
      >
        Description and action
      </Button>
      <Button
        onClick={() =>
          toast.informational('The agent finished', {
            description: 'Improve winter collection titles',
            action: { label: 'Review', variant: 'primary', onClick: () => {} },
            duration: 8000,
          })
        }
      >
        Primary action
      </Button>
      <Button
        onClick={() =>
          toast.informational('Suggestions ready', { icon: <IconSparkle /> })
        }
      >
        Custom icon
      </Button>
      <ToastStack />
    </Flex>
  )
}
