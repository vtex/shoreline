import { within, expect } from '@storybook/test'

import { IconCheck, IconCheckSmall } from '../../../../icons'
import { IconButton } from '../../../icon-button'
import { Button } from '../../index'

// Pinned to Sunrise, whatever the toolbar says: 28 / 36 / 44px.
const heights = { small: 28, normal: 36, large: 44 } as const

export default {
  title: 'components/button/tests',
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const canvas = within(canvasElement)

    for (const [size, height] of Object.entries(heights)) {
      const button = canvas.getByRole('button', { name: size })

      await expect(button.getBoundingClientRect().height).toBe(height)

      const iconButton = canvas.getByRole('button', { name: `${size} icon` })
      const box = iconButton.getBoundingClientRect()

      await expect(box.height).toBe(height)
      await expect(box.width).toBe(height)
    }
  },
  parameters: {
    chromatic: { disableSnapshot: true },
  },
}

export function Size() {
  return (
    <div style={{ display: 'flex', gap: 16, alignItems: 'center' }}>
      {(['small', 'normal', 'large'] as const).map((size) => (
        <div key={size} style={{ display: 'flex', gap: 8 }}>
          <Button size={size}>{size}</Button>
          <IconButton label={`${size} icon`} size={size}>
            {size === 'small' ? <IconCheckSmall /> : <IconCheck />}
          </IconButton>
        </div>
      ))}
    </div>
  )
}

Size.globals = { theme: 'sunrise' }
