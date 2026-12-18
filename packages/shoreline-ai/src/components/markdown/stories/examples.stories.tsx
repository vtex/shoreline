import type { CSSProperties } from 'react'
import type { Meta, StoryObj } from '@storybook/react'

import '@vtex/shoreline-ai/css'

import {
  AIMarkdown,
  AIMarkdownCodeBlock,
  AIMarkdownCodeBlockCopy,
  AIMarkdownProvider,
} from '../index'
import type { AIMarkdownCodeBlockProps } from '../index'
import { fullAnswer } from './markdown-story-shared'

const meta: Meta<typeof AIMarkdown> = {
  title: 'shoreline-ai/markdown',
  component: AIMarkdown,
  parameters: {
    chromatic: { disableSnapshot: true },
  },
  decorators: [
    (Story) => (
      <div style={{ maxWidth: 720, padding: 16 }}>
        <Story />
      </div>
    ),
  ],
}

export default meta

type Story = StoryObj<typeof AIMarkdown>

/** The anatomy answer: heading, paragraph, list, table, quote, inline code. */
export const FullAnswer: Story = {
  render: () => <AIMarkdown>{fullAnswer}</AIMarkdown>,
}

/**
 * The "Document look" recipe: larger display-1 and display-2 headings, a looser
 * block gap and a looser list gap, on its own container. The heading spaces are
 * the defaults now, so the recipe does not set them.
 */
const documentLook: CSSProperties = {
  '--sl-ai-markdown-heading-1-font': 'var(--sl-text-display-1-font)',
  '--sl-ai-markdown-heading-1-letter-spacing':
    'var(--sl-text-display-1-letter-spacing)',
  '--sl-ai-markdown-heading-2-font': 'var(--sl-text-display-2-font)',
  '--sl-ai-markdown-heading-2-letter-spacing':
    'var(--sl-text-display-2-letter-spacing)',
  '--sl-ai-markdown-block-gap': 'var(--sl-space-6)',
  '--sl-ai-markdown-list-gap': 'var(--sl-space-3)',
} as CSSProperties

const documentSource = `# Delivery report

## Late orders

Three orders are **past their promised date**.

### Next steps

- Contact the carrier
- Notify the customers
- Offer a refund`

/** The same source twice: only the restyled container changes. */
export const RestyledContainer: Story = {
  render: () => (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: '1fr 1fr',
        gap: 32,
        alignItems: 'start',
      }}
    >
      <div>
        <AIMarkdown>{documentSource}</AIMarkdown>
      </div>
      <div data-aiw-document style={documentLook}>
        <AIMarkdown>{documentSource}</AIMarkdown>
      </div>
    </div>
  ),
}

function LabeledCodeBlock(props: AIMarkdownCodeBlockProps) {
  return (
    <AIMarkdownCodeBlock
      {...props}
      actions={
        <>
          <span
            style={{
              position: 'absolute',
              insetBlockStart: 8,
              insetInlineStart: 12,
              font: 'var(--sl-text-caption-2-font)',
            }}
          >
            Shell
          </span>
          <AIMarkdownCodeBlockCopy />
        </>
      }
    />
  )
}

const codeSource = `Run the check:

\`\`\`bash
pnpm test:ci
\`\`\``

/** A provider with a `pre` override: every code block below is replaced. */
export const CustomCodeBlock: Story = {
  render: () => (
    <AIMarkdownProvider components={{ pre: LabeledCodeBlock }}>
      <AIMarkdown>{codeSource}</AIMarkdown>
    </AIMarkdownProvider>
  ),
}
