import { AIMarkdown } from '@vtex/shoreline-ai'

const source = ['> The carrier asked for two more days.'].join('\n')

export default function Example() {
  return <AIMarkdown>{source}</AIMarkdown>
}
