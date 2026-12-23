import { AIMarkdown } from '@vtex/shoreline-ai'

const source = [
  'See the [delivery policy](https://example.com/policy) or the [late orders](/orders).',
].join('\n')

export default function Example() {
  return <AIMarkdown>{source}</AIMarkdown>
}
