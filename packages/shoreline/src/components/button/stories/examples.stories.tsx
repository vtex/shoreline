import {
  IconArrowUp,
  IconArrowUpRight,
  IconArrowUpRightSmall,
  IconCheckSmall,
  IconPencil,
  IconPlus,
  IconXSmall,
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
        Preview site <IconArrowUpRight />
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

/**
 * Icons before and after the label, in every size. The Button never resizes
 * icons, so a `small` Button takes the `Small` icons (16px) and the other sizes
 * take the regular ones (20px).
 */
export function WithIcon() {
  return (
    <Stack>
      <Stack horizontal align="center">
        <Button size="small" variant="primary">
          <IconCheckSmall />
          Save
        </Button>
        <Button size="small">
          <IconXSmall />
          Discard
        </Button>
        <Button size="small" variant="tertiary">
          Preview site
          <IconArrowUpRightSmall />
        </Button>
      </Stack>
      {(['normal', 'large'] as const).map((size) => (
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
            <IconArrowUpRight />
          </Button>
        </Stack>
      ))}
    </Stack>
  )
}
