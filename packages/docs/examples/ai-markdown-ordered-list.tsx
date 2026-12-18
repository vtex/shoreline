import { AIMarkdown } from '@vtex/shoreline-ai'

const source = [
  '1. Review the late orders',
  '2. Contact the carrier',
  '',
  'A note between the items.',
  '',
  '3. Notify the customers',
].join('\n')

export default function Example() {
  return <AIMarkdown>{source}</AIMarkdown>
}
