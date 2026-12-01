import {
  describe,
  expect,
  it,
  render,
  screen,
} from '@vtex/shoreline-test-utils'

import { AIMarkdown } from '../ai-markdown'

describe('AIMarkdownHeading', () => {
  it.each([1, 2, 3, 4, 5, 6])(
    'renders level %i on the Shoreline Heading',
    (level) => {
      render(<AIMarkdown>{`${'#'.repeat(level)} Title`}</AIMarkdown>)
      const heading = screen.getByRole('heading', { level })

      expect(heading).toHaveAttribute('data-level', String(level))
      expect(heading).toHaveAttribute('data-sl-ai-markdown-heading')
      expect(heading).toHaveAttribute('data-sl-heading')
      expect(heading).toHaveAttribute('data-variant', 'display3')
    }
  )
})
