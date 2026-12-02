import type { Meta, StoryObj } from '@storybook/react'

import '@vtex/shoreline-ai/css'

import { AIReasoningContent, AIReasoningRoot } from '../../reasoning'
import { AIMarkdown } from '../index'
import * as source from './markdown-story-shared'

const meta: Meta<typeof AIMarkdown> = {
  title: 'shoreline-ai/markdown',
  component: AIMarkdown,
  parameters: {
    chromatic: { disableSnapshot: false },
  },
  decorators: [
    (Story) => (
      <div style={{ maxWidth: 640, padding: 16 }}>
        <Story />
      </div>
    ),
  ],
}

export default meta

type Story = StoryObj<typeof AIMarkdown>

export const Text: Story = {
  render: () => <AIMarkdown>{source.paragraph}</AIMarkdown>,
}

export const Headings: Story = {
  render: () => <AIMarkdown>{source.heading}</AIMarkdown>,
}

export const InlineStyles: Story = {
  render: () => <AIMarkdown>{source.inline}</AIMarkdown>,
}

export const Link: Story = {
  render: () => <AIMarkdown>{source.link}</AIMarkdown>,
}

export const UnorderedList: Story = {
  render: () => <AIMarkdown>{source.unorderedList}</AIMarkdown>,
}

export const OrderedList: Story = {
  render: () => <AIMarkdown>{source.orderedList}</AIMarkdown>,
}

export const TaskCheckbox: Story = {
  render: () => <AIMarkdown>{source.taskCheckbox}</AIMarkdown>,
}

export const Table: Story = {
  render: () => <AIMarkdown>{source.table}</AIMarkdown>,
}

export const Blockquote: Story = {
  render: () => <AIMarkdown>{source.blockquote}</AIMarkdown>,
}

export const InlineCode: Story = {
  render: () => <AIMarkdown>{source.inlineCode}</AIMarkdown>,
}

export const CodeBlock: Story = {
  render: () => <AIMarkdown>{source.codeBlock}</AIMarkdown>,
}

export const Divider: Story = {
  render: () => <AIMarkdown>{source.divider}</AIMarkdown>,
}

export const Image: Story = {
  render: () => <AIMarkdown>{source.image}</AIMarkdown>,
}

/** A tight list with a sublist keeps a gap between the item text and it. */
export const NestedLists: Story = {
  render: () => <AIMarkdown>{source.nestedLists}</AIMarkdown>,
}

export const LooseList: Story = {
  render: () => <AIMarkdown>{source.looseList}</AIMarkdown>,
}

export const TaskList: Story = {
  render: () => <AIMarkdown>{source.taskList}</AIMarkdown>,
}

export const LooseTaskList: Story = {
  render: () => <AIMarkdown>{source.looseTaskList}</AIMarkdown>,
}

/** Long task text wraps next to the checkbox; the sublist stays below. */
export const TaskListWithSublist: Story = {
  render: () => (
    <div style={{ width: 320 }}>
      <AIMarkdown>{source.taskListWithSublist}</AIMarkdown>
    </div>
  ),
}

/** A narrow table fills the column; a wide one scrolls inside its wrapper. */
export const NarrowAndWideTables: Story = {
  render: () => (
    <div style={{ width: 480 }}>
      <AIMarkdown>{`${source.table}\n\n${source.wideTable}`}</AIMarkdown>
    </div>
  ),
}

/** Tracks stretch past 20rem; every cell still fills its track. */
export const StretchedTables: Story = {
  render: () => (
    <div style={{ width: 700 }}>
      <AIMarkdown>{`${source.twoColumnTable}\n\n${source.oneColumnTable}`}</AIMarkdown>
    </div>
  ),
}

/** The table scrolls inside its wrapper; the page does not. */
export const WideTable: Story = {
  render: () => (
    <div style={{ width: 320 }}>
      <AIMarkdown>{source.wideTable}</AIMarkdown>
    </div>
  ),
}

export const LongUrl: Story = {
  render: () => (
    <div style={{ width: 320 }}>
      <AIMarkdown>{source.longUrl}</AIMarkdown>
    </div>
  ),
}

export const LongCode: Story = {
  render: () => (
    <div style={{ width: 320 }}>
      <AIMarkdown>{source.longCode}</AIMarkdown>
    </div>
  ),
}

/** Markdown in a reasoning step is smaller and softer than in an answer. */
export const InsideReasoning: Story = {
  render: () => (
    <AIReasoningRoot status="complete" defaultExpanded>
      <AIReasoningContent>
        <AIMarkdown>{source.reasoningStep}</AIMarkdown>
      </AIReasoningContent>
    </AIReasoningRoot>
  ),
}
