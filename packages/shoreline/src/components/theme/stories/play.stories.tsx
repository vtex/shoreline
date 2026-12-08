import { expect, within } from '@storybook/test'

import material from '../../../icons/material/reference.json'
import { IconBell, IconCheckSmall, IconCaretUpDownSmall } from '../../../icons'
import { IconBell as PhosphorBell } from '../../../icons/phosphor/bell'
import { IconCaretUpDownSmall as PhosphorCaret } from '../../../icons/phosphor/caret-up-down-small'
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

const warnings: unknown[][] = []

/**
 * Records console.warn calls made while the story mounts, before play runs.
 *
 * The theme mismatch warning is a development check: the static build
 * (`pnpm test:storybook`) runs in production mode and compiles it out, so the
 * "no theme warning" assertions only take effect against `pnpm dev:storybook`
 * (`test-storybook --url http://localhost:6006`). The warning itself is covered
 * by `tests/theme-provider.test.tsx`.
 */
function recordWarnings() {
  warnings.length = 0
  const original = console.warn

  console.warn = (...args: unknown[]) => {
    warnings.push(args)
    original(...args)
  }

  return () => {
    console.warn = original
  }
}

function themeWarnings() {
  return warnings.filter(([message]) =>
    String(message).startsWith('[Shoreline] ThemeProvider')
  )
}

function Icons() {
  return (
    <Stack>
      <IconBell data-testid="bell" />
      <IconCheckSmall data-testid="check-small" />
      <IconCaretUpDownSmall data-testid="caret" />
      <div hidden>
        <PhosphorBell data-testid="phosphor-bell" />
        <PhosphorCaret data-testid="phosphor-caret" />
      </div>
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
  beforeEach: recordWarnings,
  render: () => <Icons />,
  play: async ({ canvasElement }: Play) => {
    const canvas = within(canvasElement)
    const bell = canvas.getByTestId('bell')

    await expect(themeWarnings()).toEqual([])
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

export const IconsFollowSunrise = {
  beforeEach: recordWarnings,
  render: () => <Icons />,
  play: async ({ canvasElement }: Play) => {
    const canvas = within(canvasElement)
    const bell = canvas.getByTestId('bell')

    await expect(themeWarnings()).toEqual([])
    await expect(bell.getAttribute('width')).toBe('20')
    await expect(bell.getAttribute('viewBox')).toBe('0 0 20 20')
    await expect(pathOf(bell)).toEqual(
      pathOf(canvas.getByTestId('phosphor-bell'))
    )
    await expect(canvas.getByTestId('check-small').getAttribute('width')).toBe(
      '16'
    )

    const caret = canvasElement.querySelector(
      '[data-sl-select-button] svg'
    ) as Element

    await expect(pathOf(caret)).toEqual(
      pathOf(canvas.getByTestId('phosphor-caret'))
    )
  },
}
