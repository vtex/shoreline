import { expect, userEvent, waitFor, within } from '@storybook/test'
import type { Meta, StoryObj } from '@storybook/react'

import '@vtex/shoreline-ai/css'

import type { RuntimeSnapshot, StreamTransport } from '../../../runtime/types'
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

const choiceHistory = [
  assistantMessage('choice', [
    toolPart('pick_option', 'call-choice', 'complete', {
      question: 'Shipping',
      options: ['Standard', 'Express'],
    }),
  ]),
]

export const ChoiceSendsUserMessage: Story = {
  render: () => (
    <ThreadHistorySeed messages={choiceHistory}>
      <AIMessages />
    </ThreadHistorySeed>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await userEvent.click(
      await canvas.findByRole('button', { name: 'Express' })
    )

    await waitFor(() =>
      expect(
        canvasElement.querySelector('[data-sl-ai-message-role="user"]')
      ).toHaveTextContent('Express')
    )
  },
}

const reportHistory = [
  assistantMessage('report', [
    toolPart(
      'report_history',
      'call-history',
      'complete',
      { title: 'Late orders' },
      { rows: 12 }
    ),
  ]),
]

export const TriggerOpensCanvas: Story = {
  render: () => (
    <ThreadHistorySeed messages={reportHistory}>
      <AIMessages />
    </ThreadHistorySeed>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await expect(canvasElement.querySelector('[data-sl-ai-canvas]')).toBeNull()

    await userEvent.click(
      await canvas.findByRole('button', { name: /open report/i })
    )

    await waitFor(() =>
      expect(
        canvasElement.querySelector('[data-sl-ai-canvas]')
      ).toBeInTheDocument()
    )
    await expect(await canvas.findByText('12 rows')).toBeInTheDocument()
  },
}

const liveSteps: RuntimeSnapshot[] = [
  {
    parts: [
      toolPart('report', 'call-live', 'running', { title: 'Late orders' }),
    ],
    status: 'streaming',
  },
  {
    parts: [
      toolPart(
        'report',
        'call-live',
        'complete',
        { title: 'Late orders' },
        { rows: 12 }
      ),
      { type: 'text', text: 'The report is ready.' },
    ],
    status: 'ready',
  },
]

// Ends the held run. Every run makes a new gate, so the story can replay.
let releaseLiveRun = () => {}

// Holds the run before its last snapshot, so the call first renders while
// the run is live (what `defaultOpen` needs) until the play releases it.
const liveTransport: StreamTransport = {
  run(input) {
    const gate = new Promise<void>((resolve) => {
      releaseLiveRun = resolve
    })

    return createScriptedTransport(liveSteps, { waitBeforeLast: gate }).run(
      input
    )
  },
}

export const ClosedCanvasStaysClosed: Story = {
  parameters: { toolTransport: liveTransport },
  render: () => (
    <>
      <AIMessages />
      <AskButton text="Build the report" />
    </>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await userEvent.click(await canvas.findByRole('button', { name: 'Ask' }))

    // `defaultOpen` opens the canvas while the run is live.
    await waitFor(() =>
      expect(
        canvasElement.querySelector('[data-sl-ai-canvas]')
      ).toBeInTheDocument()
    )

    await userEvent.click(
      await canvas.findByRole('button', { name: 'Close canvas' })
    )

    await expect(canvasElement.querySelector('[data-sl-ai-canvas]')).toBeNull()

    // The run ends with a new snapshot of the same call: it must not reopen.
    releaseLiveRun()
    await canvas.findByText('The report is ready.')
    await expect(canvasElement.querySelector('[data-sl-ai-canvas]')).toBeNull()
  },
}
