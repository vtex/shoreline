import { IconCopySimple, IconTrash } from '../../../icons'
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

const sizes = ['small', 'normal', 'large'] as const

/**
 * An IconButton next to the text it acts on, in every size. The icon is
 * centered in the square box of the IconButton.
 */
export function WithText() {
  return (
    <Stack>
      {sizes.map((size) => (
        <Stack key={size} horizontal align="center" space="$space-2">
          <IconButton label="Copy link" size={size} variant="tertiary">
            <IconCopySimple />
          </IconButton>
          <Text variant="body">Copy the link of this product ({size})</Text>
        </Stack>
      ))}
    </Stack>
  )
}
