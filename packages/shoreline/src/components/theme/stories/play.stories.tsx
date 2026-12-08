import { expect, within } from '@storybook/test'

import material from '../../../icons/material/reference.json'
import { IconBell, IconCheckSmall, IconCaretUpDownSmall } from '../../../icons'
import { Select, SelectItem } from '../../select'
import { Stack } from '../../stack'
import { Field } from '../../field'
import { Label } from '../../label'

export default {
  title: 'components/theme/tests',
  parameters: {
    chromatic: { disableSnapshot: true },
  },
}

type Play = { canvasElement: HTMLElement }

function Icons() {
  return (
    <Stack>
      <IconBell data-testid="bell" />
      <IconCheckSmall data-testid="check-small" />
      <IconCaretUpDownSmall data-testid="caret" />
      <Field>
        <Label>Fruit</Label>
        <Select>
          <SelectItem value="Apple">Apple</SelectItem>
        </Select>
      </Field>
    </Stack>
  )
}

function pathOf(element: Element) {
  return Array.from(element.querySelectorAll('path')).map((path) =>
    path.getAttribute('d')
  )
}

export const IconsFollowTheme = {
  globals: { theme: 'horizon' },
  render: () => <Icons />,
  play: async ({ canvasElement }: Play) => {
    const canvas = within(canvasElement)
    const bell = canvas.getByTestId('bell')

    await expect(bell.getAttribute('width')).toBe('18')
    await expect(pathOf(bell)).toEqual(material.Bell.paths)

    await expect(canvas.getByTestId('check-small').getAttribute('width')).toBe(
      '16'
    )

    const caret = canvasElement.querySelector(
      '[data-sl-select-button] svg'
    ) as Element

    await expect(pathOf(caret)).toEqual(material.CaretUpDownSmall.paths)
  },
}

export const IconsWithoutProvider = {
  render: () => <Icons />,
  play: async ({ canvasElement }: Play) => {
    const canvas = within(canvasElement)
    const bell = canvas.getByTestId('bell')

    await expect(bell.getAttribute('width')).toBe('20')
    await expect(bell.getAttribute('viewBox')).toBe('0 0 20 20')
    await expect(pathOf(bell)).not.toEqual(material.Bell.paths)
    await expect(canvas.getByTestId('check-small').getAttribute('width')).toBe(
      '16'
    )
  },
}
