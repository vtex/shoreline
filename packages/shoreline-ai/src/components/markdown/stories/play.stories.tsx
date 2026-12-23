import type { Meta, StoryObj } from '@storybook/react'
import { expect, userEvent, waitFor, within } from '@storybook/test'

import '@vtex/shoreline-ai/css'

import { CopiedEnvironment } from '../../messages/stories/decorators'
import { AIMarkdown } from '../index'
import { codeBlock } from './markdown-story-shared'

const meta: Meta<typeof AIMarkdown> = {
  title: 'shoreline-ai/markdown',
  component: AIMarkdown,
  parameters: {
    chromatic: { disableSnapshot: true },
  },
  decorators: [
    (Story) => (
      <CopiedEnvironment>
        <div style={{ maxWidth: 640, padding: 16 }}>
          <Story />
        </div>
      </CopiedEnvironment>
    ),
  ],
}

export default meta

type Story = StoryObj<typeof AIMarkdown>

export const CopyByClick: Story = {
  render: () => <AIMarkdown>{codeBlock}</AIMarkdown>,
  play: async ({ canvasElement }) => {
    const button = await within(canvasElement).findByRole('button', {
      name: 'Copy code',
    })

    await userEvent.click(button)
    await waitFor(() => expect(button).toHaveAccessibleName('Copied!'))
  },
}

export const CopyByKeyboard: Story = {
  render: () => <AIMarkdown>{codeBlock}</AIMarkdown>,
  play: async ({ canvasElement }) => {
    const button = await within(canvasElement).findByRole('button', {
      name: 'Copy code',
    })

    await userEvent.tab()
    await expect(button).toHaveFocus()
    await userEvent.keyboard('{Enter}')
    await waitFor(() => expect(button).toHaveAccessibleName('Copied!'))
  },
}
