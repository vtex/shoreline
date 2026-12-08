import {
  IconArrowUp,
  IconArrowUpRightSmall,
  IconPencil,
  IconPlus,
} from '../../../icons'

import { Button } from '../index'
import { Stack } from '../../stack'
import { VisuallyHidden } from '../../visually-hidden'

export default {
  title: 'components/button',
  parameters: {
    chromatic: { disableSnapshot: true },
  },
}

export function AsLink() {
  return (
    <Button asChild>
      <a href="https://vtex.com" target="_blank" rel="noreferrer">
        Preview site <IconArrowUpRightSmall />
      </a>
    </Button>
  )
}

export function UploadButton() {
  return (
    <>
      <Button asChild>
        <label htmlFor="file-input">
          <IconArrowUp /> Upload file
        </label>
      </Button>
      <VisuallyHidden>
        <input id="file-input" type="file" />
      </VisuallyHidden>
    </>
  )
}

const sizes = ['small', 'normal', 'large'] as const

/**
 * Icons before and after the label, in every size. In the Horizon theme the
 * Button sets the size of its icons; in Sunrise they keep their own size.
 */
export function WithIcon() {
  return (
    <Stack>
      {sizes.map((size) => (
        <Stack key={size} horizontal align="center">
          <Button size={size} variant="primary">
            <IconPlus />
            New product
          </Button>
          <Button size={size}>
            <IconPencil />
            Edit
          </Button>
          <Button size={size} variant="tertiary">
            Preview site
            <IconArrowUpRightSmall />
          </Button>
        </Stack>
      ))}
    </Stack>
  )
}
