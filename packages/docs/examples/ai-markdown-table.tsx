import { AIMarkdown } from '@vtex/shoreline-ai'

const source = [
  '| Order | Status | Total |',
  '| --- | --- | ---: |',
  '| 1042 | Late | $120.00 |',
  '| 1044 | Late | $240.50 |',
].join('\n')

export default function Example() {
  return <AIMarkdown>{source}</AIMarkdown>
}
