import type { Meta, StoryObj } from '@storybook/react'

import '@vtex/shoreline-ai/css'

import { createScriptedTransport } from '../../../test-utils'
import { AIMessages } from '../../messages'
import { AIThread, AIThreadViewport } from '../../thread'
import {
  ThreadHistorySeed,
  threadStoryShellStyle,
} from '../../thread/stories/thread-story-shared'
import {
  AskButton,
  CanvasBeside,
  ToolStoryDecorator,
  assistantMessage,
  toolPart,
} from './tool-ui-story-shared'

const meta: Meta<typeof AIMessages> = {
  title: 'shoreline-ai/tool-ui',
  component: AIMessages,
  parameters: {
    chromatic: { disableSnapshot: true },
  },
  decorators: [
    (Story, context) => (
      <ToolStoryDecorator transport={context.parameters.toolTransport}>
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

const widgetHistory = [
  assistantMessage('widget', [
    { type: 'text', text: 'How should the order ship?' },
    toolPart('pick_option', 'call-choice', 'complete', {
      question: 'Shipping',
      options: ['Standard', 'Express'],
    }),
  ]),
]

export const WidgetTool: Story = {
  render: () => (
    <ThreadHistorySeed messages={widgetHistory}>
      <AIMessages />
    </ThreadHistorySeed>
  ),
}

const reportTransport = createScriptedTransport([
  {
    parts: [
      toolPart('report', 'call-report', 'running', { title: 'Late orders' }),
    ],
    status: 'streaming',
  },
  {
    parts: [
      toolPart(
        'report',
        'call-report',
        'complete',
        { title: 'Late orders' },
        { rows: 12 }
      ),
      { type: 'text', text: 'The report is ready.' },
    ],
    status: 'ready',
  },
])

/** The lazy canvas tool has `defaultOpen`: it opens while the run is live. */
export const LazyCanvasToolWithDefaultOpen: Story = {
  parameters: { toolTransport: reportTransport },
  render: () => (
    <>
      <AIMessages />
      <AskButton text="Build the late orders report" />
    </>
  ),
}

const failingHistory = [
  assistantMessage('failing', [
    { type: 'text', text: 'Here is the result.' },
    toolPart('broken', 'call-broken', 'complete', { id: 1 }),
  ]),
]

/** A tool that throws shows the fallback and the rest of the chat stays. */
export const FailingTool: Story = {
  render: () => (
    <ThreadHistorySeed messages={failingHistory}>
      <AIMessages />
    </ThreadHistorySeed>
  ),
}
