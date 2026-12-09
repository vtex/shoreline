import { useState } from 'react'
import { within, expect } from '@storybook/test'

import { Button } from '../../index'
import { ContextualHelp } from '../../../contextual-help'
import { IconButton } from '../../../icon-button'
import { RangeCalendar } from '../../../range-calendar'
import { getLocalTimeZone, today } from '../../../utils'
import { IconCheck, IconCheckSmall } from '../../../../icons'

// Horizon sizes (Button tab of the AI Workspace gallery). The Button never
// resizes icons: their size is explicit in the icon used (IconSmall in small).
// The override must not leak into the buttons that other components build on
// (ContextualHelp trigger, Calendar cells).
const sizes = {
  small: { height: 24, padding: 8, radius: 6, font: 12, spinner: 12 },
  normal: {
    height: 28,
    padding: 10,
    radius: 8,
    font: 14,
    spinner: 14,
  },
  large: {
    height: 36,
    padding: 16,
    radius: 10,
    font: 16,
    spinner: 16,
  },
} as const

/** IconSmall in a small Button, Icon in the other sizes. The Button never resizes it. */
function SizedIcon({ size }: { size: keyof typeof sizes }) {
  return size === 'small' ? <IconCheckSmall /> : <IconCheck />
}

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
      {(['small', 'normal', 'large'] as const).map((size) => (
        <div
          key={size}
          style={{ display: 'flex', gap: 8, alignItems: 'center' }}
        >
          <Button size={size}>{size}</Button>
          <Button size={size}>{`${size} ok`}</Button>
          <Button size={size}>
            <SizedIcon size={size} />
            {`${size} with icon`}
          </Button>
          <Button size={size} loading>
            {`${size} loading`}
          </Button>
          <IconButton label={`${size} icon`} size={size}>
            <SizedIcon size={size} />
          </IconButton>
          <IconButton label={`${size} link`} size={size} asChild>
            <a href="https://vtex.com" aria-label={`${size} link`}>
              <SizedIcon size={size} />
            </a>
          </IconButton>
        </div>
      ))}
      <div style={{ display: 'flex', gap: 8 }}>
        <Button variant="secondary" disabled>
          secondary off
        </Button>
        <Button variant="primary" disabled>
          primary off
        </Button>
        <Button variant="critical" disabled>
          critical off
        </Button>
        <Button variant="secondary" loading>
          secondary busy
        </Button>
        <Button variant="primary" loading>
          primary busy
        </Button>
        <Button variant="critical" loading>
          critical busy
        </Button>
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

    for (const [size, spec] of Object.entries(sizes)) {
      const text = canvas.getByRole('button', { name: size })
      const short = canvas.getByRole('button', { name: `${size} ok` })
      const withIcon = canvas.getByRole('button', { name: `${size} with icon` })
      const loading = canvas.getByRole('button', { name: `${size} loading` })
      const iconButton = canvas.getByRole('button', { name: `${size} icon` })
      const style = getComputedStyle(withIcon)

      await expect(text.getBoundingClientRect().height).toBe(spec.height)
      await expect(Number.parseFloat(style.paddingLeft)).toBe(spec.padding)
      await expect(Number.parseFloat(style.borderTopLeftRadius)).toBe(
        spec.radius
      )
      await expect(Number.parseFloat(style.fontSize)).toBe(spec.font)

      // The content is centred in the height, with or without an icon.
      for (const button of [text, withIcon]) {
        const box = button.getBoundingClientRect()
        const content = (
          button.querySelector('[data-sl-button-content]') as Element
        ).getBoundingClientRect()

        await expect(
          Math.abs(
            content.top + content.height / 2 - (box.top + box.height / 2)
          )
        ).toBeLessThan(0.5)
      }

      // A short label is as wide as its content plus the side padding: the
      // Sunrise 100px minimum does not apply.
      const label = short.querySelector(
        '[data-sl-button-content]'
      ) as HTMLElement

      await expect(getComputedStyle(short).minWidth).toBe('auto')
      await expect(short.getBoundingClientRect().width).toBeLessThan(100)
      await expect(short.getBoundingClientRect().width).toBeCloseTo(
        label.getBoundingClientRect().width + spec.padding * 2,
        1
      )

      // The icon keeps the size of its own SVG.
      const icon = withIcon.querySelector('svg') as SVGElement

      await expect(icon.getBoundingClientRect().width).toBe(
        Number(icon.getAttribute('width'))
      )

      const spinner = loading.querySelector('[data-sl-spinner] svg') as Element

      await expect(getComputedStyle(spinner).width).toBe(`${spec.spinner}px`)

      // An IconButton is a square with a centred icon, whether it renders a
      // button or a link (a link does not centre its content by itself).
      for (const name of [`${size} icon`, `${size} link`]) {
        const square = canvas.getByRole(
          name.endsWith('link') ? 'link' : 'button',
          { name }
        )
        const box = square.getBoundingClientRect()
        const glyph = (
          square.querySelector('svg') as SVGElement
        ).getBoundingClientRect()

        await expect(
          Math.abs(glyph.left + glyph.width / 2 - (box.left + box.width / 2))
        ).toBeLessThan(0.5)
        await expect(
          Math.abs(glyph.top + glyph.height / 2 - (box.top + box.height / 2))
        ).toBeLessThan(0.5)
      }

      const square = iconButton.getBoundingClientRect()
      const squareIcon = iconButton.querySelector('svg') as SVGElement

      await expect([square.width, square.height]).toEqual([
        spec.height,
        spec.height,
      ])
      await expect(squareIcon.getBoundingClientRect().width).toBe(
        Number(squareIcon.getAttribute('width'))
      )
    }

    // Disabled and loading look the same in every variant: the light
    // background and the muted text of the secondary one.
    const look = (name: string) => {
      const button = canvas.getByRole('button', { name })
      const overlay = button.querySelector('[data-sl-button-overlay]')
      const style = getComputedStyle(button)

      return {
        background: style.backgroundColor,
        color: style.color,
        overlay: overlay ? getComputedStyle(overlay).color : null,
      }
    }

    for (const variant of ['primary', 'critical']) {
      await expect(look(`${variant} off`)).toEqual(look('secondary off'))
      await expect(look(`${variant} busy`)).toEqual(look('secondary busy'))
    }

    // Large keeps a wider gap between the icon and the label.
    const largeContent = canvas
      .getByRole('button', { name: 'large with icon' })
      .querySelector('[data-sl-button-content]') as HTMLElement

    await expect(getComputedStyle(largeContent).columnGap).toBe('6px')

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
