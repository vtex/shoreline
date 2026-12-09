import { Fragment } from 'react'
import {
  IconArrowUpRight,
  IconArrowUpRightSmall,
  IconCheckSmall,
  IconTrash,
} from '../../../icons'

import { Button } from '../index'
import './style.css'

export default {
  title: 'components/button',
  parameters: {
    chromatic: { disableSnapshot: false },
  },
}

export function Show() {
  const variants: any[] = [
    'primary',
    'secondary',
    'tertiary',
    'critical',
    'criticalTertiary',
  ]

  const getGrid = (size: 'small' | 'normal' | 'large') => {
    // Small buttons take the 16px icons.
    const LeadingIcon = size === 'small' ? IconCheckSmall : IconTrash
    const TrailingIcon =
      size === 'small' ? IconArrowUpRightSmall : IconArrowUpRight

    return (
      <div className="variants--grid">
        {variants.map((variant) => (
          <Fragment key={variant}>
            <div className="variants--grid-leading">{variant}</div>
            <div>
              <Button size={size} variant={variant}>
                Default
              </Button>
            </div>
            <div>
              <Button size={size} variant={variant} loading>
                Loading
              </Button>
            </div>
            <div>
              <Button size={size} variant={variant} disabled>
                Disabled
              </Button>
            </div>
            <div>
              <Button size={size} variant={variant}>
                <LeadingIcon />
                Icon
              </Button>
            </div>
            <div>
              <Button size={size} variant={variant}>
                Icon
                <TrailingIcon />
              </Button>
            </div>
          </Fragment>
        ))}
      </div>
    )
  }

  return (
    <div>
      {getGrid('small')}
      {getGrid('normal')}
      {getGrid('large')}
    </div>
  )
}
