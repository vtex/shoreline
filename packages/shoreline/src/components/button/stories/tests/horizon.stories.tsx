import { useState } from 'react'
import { within, expect } from '@storybook/test'

import { Button } from '../../index'
import { ContextualHelp } from '../../../contextual-help'
import { IconButton } from '../../../icon-button'
import { RangeCalendar } from '../../../range-calendar'
import { getLocalTimeZone, today } from '../../../utils'
import { IconCheck } from '../../../../icons'

// Horizon sizes: the Button override must not leak into the buttons that
// other components build on (ContextualHelp trigger, Calendar cells).
const heights = { small: 24, normal: 28, large: 36 } as const

export default {
  title: 'components/button/tests',
  parameters: {
    chromatic: { disableSnapshot: true },
  },
}

function Embedded() {
  const start = today(getLocalTimeZone()).set({ day: 10 })
  const [value, setValue] = useState({ start, end: start.add({ days: 2 }) })

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <div style={{ display: 'flex', gap: 16, alignItems: 'center' }}>
        {(['small', 'normal', 'large'] as const).map((size) => (
          <div key={size} style={{ display: 'flex', gap: 8 }}>
            <Button size={size}>{size}</Button>
            <IconButton label={`${size} icon`} size={size}>
              <IconCheck />
            </IconButton>
          </div>
        ))}
      </div>
      <ContextualHelp label="Help">Some help</ContextualHelp>
      <RangeCalendar value={value} onChange={setValue} />
    </div>
  )
}

export const Horizon = {
  globals: { theme: 'horizon' },
  render: () => <Embedded />,
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const canvas = within(canvasElement)

    await expect(document.documentElement.getAttribute('data-sl-theme')).toBe(
      'horizon'
    )

    for (const [size, height] of Object.entries(heights)) {
      const box = canvas
        .getByRole('button', { name: size })
        .getBoundingClientRect()
      const square = canvas
        .getByRole('button', { name: `${size} icon` })
        .getBoundingClientRect()

      await expect(box.height).toBe(height)
      await expect([square.width, square.height]).toEqual([height, height])
    }

    // The trigger keeps its own transparent, contour-free look.
    const trigger = canvasElement.querySelector(
      '[data-sl-contextual-help-trigger]'
    ) as HTMLElement
    const triggerStyle = getComputedStyle(trigger)

    await expect(triggerStyle.backgroundColor).toBe('rgba(0, 0, 0, 0)')
    await expect(triggerStyle.outlineStyle).toBe('none')

    // A selected range stays one continuous band: square inner corners.
    const cells = [
      ...canvasElement.querySelectorAll<HTMLElement>(
        '[data-sl-calendar-cell-button][data-selected="true"]'
      ),
    ]

    await expect(cells).toHaveLength(3)

    const [first, middle, last] = cells.map((cell) => getComputedStyle(cell))

    await expect(middle.borderRadius).toBe('0px')
    await expect([
      first.borderTopRightRadius,
      first.borderBottomRightRadius,
    ]).toEqual(['0px', '0px'])
    await expect([
      last.borderTopLeftRadius,
      last.borderBottomLeftRadius,
    ]).toEqual(['0px', '0px'])
  },
}
