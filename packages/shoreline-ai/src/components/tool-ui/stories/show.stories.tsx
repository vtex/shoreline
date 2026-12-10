import type { Meta, StoryObj } from '@storybook/react'

import '@vtex/shoreline-ai/css'

import { AIMessages } from '../../messages'
import { AIThread, AIThreadViewport } from '../../thread'
import {
  ThreadHistorySeed,
  threadStoryShellStyle,
} from '../../thread/stories/thread-story-shared'
import {
  CanvasBeside,
  OpenCanvasOnMount,
  ToolStoryDecorator,
  assistantMessage,
  toolPart,
} from './tool-ui-story-shared'

const meta: Meta<typeof AIMessages> = {
  title: 'shoreline-ai/tool-ui',
  component: AIMessages,
  parameters: {
    chromatic: { disableSnapshot: false },
  },
  decorators: [
    (Story) => (
      <ToolStoryDecorator>
        <CanvasBeside>
          <div style={threadStoryShellStyle}>
            <AIThread>
              <AIThreadViewport autoScroll>
                <Story />
              </AIThreadViewport>
            </AIThread>
          </div>
        </CanvasBeside>
      </ToolStoryDecorator>
    ),
  ],
}

export default meta

type Story = StoryObj<typeof AIMessages>

const choiceArgs = { question: 'Shipping', options: ['Standard', 'Express'] }
const reportArgs = { title: 'Late orders' }

function Seeded(props: { parts: Parameters<typeof assistantMessage>[1] }) {
  return (
    <ThreadHistorySeed messages={[assistantMessage('show', props.parts)]}>
      <AIMessages />
    </ThreadHistorySeed>
  )
}

export const WidgetLoading: Story = {
  render: () => (
    <Seeded parts={[toolPart('never_widget', 'w-1', 'complete', {})]} />
  ),
}

export const WidgetRunning: Story = {
  render: () => (
    <Seeded parts={[toolPart('pick_option', 'w-2', 'running', choiceArgs)]} />
  ),
}

export const WidgetComplete: Story = {
  render: () => (
    <Seeded parts={[toolPart('pick_option', 'w-3', 'complete', choiceArgs)]} />
  ),
}

export const WidgetErrorFallback: Story = {
  render: () => (
    <Seeded parts={[toolPart('broken', 'w-4', 'complete', { id: 1 })]} />
  ),
}

export const TriggerLoading: Story = {
  render: () => (
    <Seeded parts={[toolPart('never_canvas', 't-1', 'complete', {})]} />
  ),
}

export const TriggerRunning: Story = {
  render: () => (
    <Seeded
      parts={[toolPart('report_history', 't-2', 'running', reportArgs)]}
    />
  ),
}

export const TriggerComplete: Story = {
  render: () => (
    <Seeded
      parts={[
        toolPart('report_history', 't-3', 'complete', reportArgs, { rows: 12 }),
      ]}
    />
  ),
}

export const CanvasLoading: Story = {
  render: () => (
    <>
      <OpenCanvasOnMount
        target={{ toolName: 'never_canvas', args: {}, status: 'complete' }}
      />
      <AIMessages />
    </>
  ),
}

export const CanvasRunning: Story = {
  render: () => (
    <>
      <OpenCanvasOnMount
        target={{
          toolName: 'report_history',
          args: reportArgs,
          status: 'running',
        }}
      />
      <AIMessages />
    </>
  ),
}

export const CanvasComplete: Story = {
  render: () => (
    <>
      <OpenCanvasOnMount
        target={{
          toolName: 'report_history',
          args: reportArgs,
          result: { rows: 12 },
          status: 'complete',
        }}
      />
      <AIMessages />
    </>
  ),
}
