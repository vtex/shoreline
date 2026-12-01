import { IconButton, IconCheck, IconCheckSmall, Stack } from '@vtex/shoreline'

export default function Example() {
  return (
    <Stack horizontal>
      <IconButton label="Confirm" size="small">
        <IconCheckSmall />
      </IconButton>
      <IconButton label="Confirm" size="normal">
        <IconCheck />
      </IconButton>
      <IconButton label="Confirm" size="large">
        <IconCheck />
      </IconButton>
    </Stack>
  )
}
