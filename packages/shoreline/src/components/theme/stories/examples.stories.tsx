import { IconBell, IconCheckSmall } from '../../../icons'
import { Button } from '../../button'
import { Stack } from '../../stack'
import { ThemeProvider } from '../index'

export default {
  title: 'components/theme',
  parameters: {
    chromatic: { disableSnapshot: true },
  },
}

/**
 * Horizon setup: load the Horizon stylesheet and wrap the app in a
 * ThemeProvider with the same theme. Icons follow it.
 */
export function HorizonSetup() {
  return (
    <ThemeProvider theme="horizon">
      <Stack horizontal>
        <IconBell />
        <IconCheckSmall />
        <Button>
          <IconBell /> Notifications
        </Button>
      </Stack>
    </ThemeProvider>
  )
}
