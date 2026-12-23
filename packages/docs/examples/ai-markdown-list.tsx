import { AIMarkdown } from '@vtex/shoreline-ai'

const source = [
  '- Late orders',
  '- Orders with no carrier',
  '  - Pickup',
  '  - Delivery',
  '    - Same day',
  '- Returned orders',
].join('\n')

export default function Example() {
  return <AIMarkdown>{source}</AIMarkdown>
}
