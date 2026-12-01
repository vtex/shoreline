import { AIMarkdown } from '@vtex/shoreline-ai'

const source = [
  'Before the divider.',
  '',
  '---',
  '',
  'After the divider.',
].join('\n')

export default function Example() {
  return <AIMarkdown>{source}</AIMarkdown>
}
