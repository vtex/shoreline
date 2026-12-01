import { describe, expect, it, render } from '@vtex/shoreline-test-utils'

import { IconButton } from '../../icon-button'
import { Button } from '../index'

describe('button size', () => {
  it('renders data-size="small" on a Button', () => {
    const { getByRole } = render(<Button size="small">Save</Button>)

    expect(getByRole('button').getAttribute('data-size')).toBe('small')
  })

  it('defaults to the normal size', () => {
    const { getByRole } = render(<Button>Save</Button>)

    expect(getByRole('button').getAttribute('data-size')).toBe('normal')
  })

  it('keeps data-size on the child with asChild', () => {
    const { getByRole } = render(
      <Button asChild size="small">
        <a href="/products">Go</a>
      </Button>
    )

    expect(getByRole('link').getAttribute('data-size')).toBe('small')
  })

  it('renders data-size="small" on an IconButton', () => {
    const { getByRole } = render(
      <IconButton label="Add" size="small">
        <svg aria-hidden />
      </IconButton>
    )
    const button = getByRole('button')

    expect(button.hasAttribute('data-sl-icon-button')).toBe(true)
    expect(button.getAttribute('data-size')).toBe('small')
  })
})
