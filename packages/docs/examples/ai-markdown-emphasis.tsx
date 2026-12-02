import { AIMarkdown } from '@vtex/shoreline-ai'

const source = ['Text in **bold**, in *italic* and ~~struck through~~.'].join(
  '\n'
)

export default function Example() {
  return <AIMarkdown>{source}</AIMarkdown>
}
