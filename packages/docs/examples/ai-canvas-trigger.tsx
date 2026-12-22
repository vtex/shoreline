import { Button, Grid } from '@vtex/shoreline'
import {
  AICanvas,
  AICanvasTrigger,
  AIMessages,
  defineAIToolkit,
  type AIMessage,
  type AIToolUIRenderProps,
  type AIToolUITriggerProps,
} from '@vtex/shoreline-ai'
import { AIDemoMessages, AIDemoProvider } from '../components/ai-demo'

function OrderTrigger(props: AIToolUITriggerProps<{ orderId?: string }>) {
  const { args, label, isLoading, openCanvas } = props

  return (
    <AICanvasTrigger
      label={label}
      description={args.orderId}
      isLoading={isLoading}
      onClick={openCanvas}
    />
  )
}

function OrderDetails(props: AIToolUIRenderProps<{ orderId?: string }>) {
  const { args, actions } = props

  return (
    <div style={{ padding: 'var(--sl-space-4)' }}>
      <Button onClick={actions.closeCanvas}>Close order {args.orderId}</Button>
    </div>
  )
}

const tools = defineAIToolkit({
  order_details: {
    mode: 'canvas',
    label: 'Order details',
    trigger: OrderTrigger,
    render: OrderDetails,
  },
})

const messages: AIMessage[] = [
  {
    id: 'canvas-trigger-1',
    role: 'assistant',
    createdAt: '2026-05-20T12:00:00.000Z',
    parts: [
      { type: 'text', text: 'The oldest late order is #1042.' },
      {
        type: 'tool',
        name: 'order_details',
        args: { orderId: '#1042' },
        output: {},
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
          <AICanvas />
        </Grid>
      </AIDemoMessages>
    </AIDemoProvider>
  )
}
