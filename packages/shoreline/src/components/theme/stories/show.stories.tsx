import * as icons from '../../../icons'
import { Alert } from '../../alert'
import { Checkbox } from '../../checkbox'
import { IconButton } from '../../icon-button'
import { Search } from '../../search'
import { Select, SelectItem } from '../../select'
import { Stack } from '../../stack'
import { Field } from '../../field'
import { Label } from '../../label'
import { IconX } from '../../../icons'

export default {
  title: 'components/theme',
  parameters: {
    chromatic: { disableSnapshot: false },
  },
}

export function Show() {
  return (
    <Stack>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(48px, 1fr))',
          gap: '0.5rem',
        }}
      >
        {Object.entries(icons).map(([name, Icon]) => (
          <Icon key={name} />
        ))}
      </div>
      <Field>
        <Label>Fruit</Label>
        <Select>
          <SelectItem value="Apple">Apple</SelectItem>
          <SelectItem value="Banana">Banana</SelectItem>
        </Select>
      </Field>
      <Checkbox defaultChecked>Checked</Checkbox>
      <Checkbox>Unchecked</Checkbox>
      <Alert variant="success" onDismiss={() => null}>
        Success
      </Alert>
      <Alert variant="critical">Critical</Alert>
      <Alert variant="warning">Warning</Alert>
      <Alert variant="informational">Informational</Alert>
      <Search defaultValue="Query" onClear={() => null} />
      <IconButton label="Close" variant="tertiary">
        <IconX />
      </IconButton>
    </Stack>
  )
}
