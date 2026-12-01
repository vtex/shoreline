import { AIMarkdown } from '@vtex/shoreline-ai'

const source = [
  '# Heading 1',
  '## Heading 2',
  '### Heading 3',
  '#### Heading 4',
  '##### Heading 5',
  '###### Heading 6',
].join('\n')

export default function Example() {
  return <AIMarkdown>{source}</AIMarkdown>
}
