import { Stack } from '@vtex/shoreline'
import { AIToolFallback } from '@vtex/shoreline-ai'

export default function Example() {
  return (
    <Stack space="$space-3">
      <AIToolFallback
        toolName="search_orders"
        args={{ query: 'late' }}
        status="running"
      />
      <AIToolFallback
        toolName="search_orders"
        args={{ query: 'late' }}
        output="This tool could not be displayed"
        status="error"
      />
    </Stack>
  )
}
