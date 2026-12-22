import {
  Flex,
  Grid,
  Heading,
  IconButton,
  IconXSmall,
  Stack,
  Text,
} from '@vtex/shoreline'
import {
  AICanvas,
  AIMessages,
  defineAIToolkit,
  type AIMessage,
  type AIToolUIRenderProps,
} from '@vtex/shoreline-ai'
import { AIDemoMessages, AIDemoProvider } from '../components/ai-demo'

interface SalesArgs {
  title?: string
}

interface SalesResult {
  rows: Array<{ day: string; orders: number }>
}

function SalesReport(props: AIToolUIRenderProps<SalesArgs, SalesResult>) {
  const { args, result, actions } = props

  return (
    <Stack space="$space-3" style={{ padding: 'var(--sl-space-4)' }}>
      {/* The canvas draws no header: the tool UI brings its own. */}
      <Flex align="center" justify="space-between">
        <Heading level={3}>{args.title ?? 'Sales'}</Heading>
        <IconButton
          label="Close"
          variant="tertiary"
          onClick={actions.closeCanvas}
        >
          <IconXSmall />
        </IconButton>
      </Flex>
      {(result?.rows ?? []).map((row) => (
        <Flex key={row.day} justify="space-between">
          <Text variant="body">{row.day}</Text>
          <Text variant="emphasis">{row.orders} orders</Text>
        </Flex>
      ))}
    </Stack>
  )
}

// Built once, outside the component.
const tools = defineAIToolkit({
  sales_report: { mode: 'canvas', label: 'Sales report', render: SalesReport },
})

const messages: AIMessage[] = [
  {
    id: 'tools-canvas-1',
    role: 'assistant',
    createdAt: '2026-05-20T12:00:00.000Z',
    parts: [
      { type: 'text', text: 'Here is the report of this week.' },
      {
        type: 'tool',
        name: 'sales_report',
        args: { title: 'Orders this week' },
        output: {
          rows: [
            { day: 'Monday', orders: 42 },
            { day: 'Tuesday', orders: 37 },
            { day: 'Wednesday', orders: 51 },
          ],
        },
        status: 'complete',
      },
    ],
  },
]

export default function Example() {
  return (
    <AIDemoProvider tools={tools}>
      <AIDemoMessages messages={messages}>
        <Grid columns="1fr 1fr" gap="$space-4">
          <AIMessages />
          {/* Press the trigger in the message to open the canvas here. */}
          <div style={{ borderLeft: 'var(--sl-border-base)' }}>
            <AICanvas />
          </div>
        </Grid>
      </AIDemoMessages>
    </AIDemoProvider>
  )
}
