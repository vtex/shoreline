import { IconTrash, IconX, IconXSmall } from '../../../icons'
import { AccessibleIcon } from '../../accessible-icon'

import { Stack } from '../../stack'
import { Text } from '../../text'
import { IconButton } from '../index'

export default {
  title: 'components/icon-button',
  parameters: {
    chromatic: {
      disableSnapshot: true,
    },
  },
}

export function AsAnchor() {
  return (
    <Stack>
      <IconButton label="Preview" asChild>
        <a href="https://vtex.com" target="_blank" rel="noreferrer">
          <AccessibleIcon label="Preview">
            <IconTrash />
          </AccessibleIcon>
        </a>
      </IconButton>
    </Stack>
  )
}

/**
 * An IconButton next to the text it acts on, in every size. The icon is
 * centered in the square box and keeps its own size: `Small` (16px) in a
 * `small` IconButton, regular (20px) in the other sizes.
 */
export function WithText() {
  return (
    <Stack>
      {(['small', 'normal', 'large'] as const).map((size) => (
        <Stack key={size} horizontal align="center" space="$space-2">
          <IconButton label="Remove filter" size={size} variant="tertiary">
            {size === 'small' ? <IconXSmall /> : <IconX />}
          </IconButton>
          <Text variant="body">Remove the Status filter ({size})</Text>
        </Stack>
      ))}
    </Stack>
  )
}
