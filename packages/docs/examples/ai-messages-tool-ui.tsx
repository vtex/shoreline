import { Text } from '@vtex/shoreline'
import {
  AIMessages,
  defineAIToolkit,
  type AIMessage,
  type AIToolUIRenderProps,
} from '@vtex/shoreline-ai'
import { AIDemoMessages, AIDemoProvider } from '../components/ai-demo'

function CheckStock(
  props: AIToolUIRenderProps<{ sku?: string }, { units: number }>
) {
  const { args, result, status } = props

  return (
    <Text variant="caption1" as="div">
      Stock of {args.sku}:{' '}
      {status === 'complete' ? <>{result?.units} units</> : 'checking...'}
    </Text>
  )
}

const tools = defineAIToolkit({
  check_stock: { render: CheckStock },
})

const messages: AIMessage[] = [
  {
    id: 'tool-ui-1',
    role: 'assistant',
    createdAt: '2026-05-20T12:00:00.000Z',
    parts: [
      {
        type: 'tool',
        name: 'check_stock',
        args: { sku: 'SKU-1042' },
        output: { units: 18 },
        status: 'complete',
      },
      { type: 'text', text: 'There are 18 units left in stock.' },
    ],
  },
]

export default function Example() {
  return (
    <AIDemoProvider tools={tools}>
      <AIDemoMessages messages={messages}>
        <AIMessages />
      </AIDemoMessages>
    </AIDemoProvider>
  )
}
