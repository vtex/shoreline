import { AIMarkdown } from '@vtex/shoreline-ai'

const source = [
  'Three orders are past their promised date.',
  '',
  'The carrier confirmed the delay this morning.',
].join('\n')

export default function Example() {
  return <AIMarkdown>{source}</AIMarkdown>
}
