import { AIMarkdown } from '@vtex/shoreline-ai'

const source = [
  '- [x] Review the late orders',
  '- [ ] Contact the carrier',
].join('\n')

export default function Example() {
  return <AIMarkdown>{source}</AIMarkdown>
}
