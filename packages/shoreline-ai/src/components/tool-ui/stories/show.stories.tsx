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
  CanvasBeside,
  OpenCanvasOnMount,
  SendOnMount,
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

// Running states come from a live run held open: a seeded history message is
// always complete, so its tool calls would never show as running.
function heldRun(name: string, args: Record<string, unknown>) {
  return createScriptedTransport(
    [
      {
        parts: [toolPart(name, 'live-1', 'running', args)],
        status: 'streaming',
      },
      { parts: [], status: 'ready' },
    ],
    { waitBeforeLast: new Promise<void>(() => {}) }
  )
}

const widgetRunTransport = heldRun('pick_option', choiceArgs)
const triggerRunTransport = heldRun('report_history', reportArgs)

export const WidgetRunning: Story = {
  parameters: { toolTransport: widgetRunTransport },
  render: () => (
    <>
      <SendOnMount text="Ship the order" />
      <AIMessages />
    </>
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
    <Seeded parts={[toolPart('never_trigger', 't-1', 'complete', {})]} />
  ),
}

export const TriggerRunning: Story = {
  parameters: { toolTransport: triggerRunTransport },
  render: () => (
    <>
      <SendOnMount text="Build the report" />
      <AIMessages />
    </>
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
