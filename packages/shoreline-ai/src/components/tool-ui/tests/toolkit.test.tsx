import {
  describe,
  expect,
  it,
  render,
  screen,
} from '@vtex/shoreline-test-utils'

import { MockRuntimeProvider } from '../../../test-utils/mock-runtime-provider'
import { defineAIToolkit } from '../toolkit'
import { useAIToolkit } from '../tools-context'

function Probe(props: { name: string }) {
  const { tools } = useAIToolkit()

  return <span data-testid={props.name}>{Object.keys(tools).join(',')}</span>
}

describe('toolkit', () => {
  it('gives each provider its own toolkit', () => {
    const a = defineAIToolkit({ search: { render: () => null } })
    const b = defineAIToolkit({ chart: { render: () => null } })

    render(
      <>
        <MockRuntimeProvider tools={a}>
          <Probe name="a" />
        </MockRuntimeProvider>
        <MockRuntimeProvider tools={b}>
          <Probe name="b" />
        </MockRuntimeProvider>
      </>
    )

    expect(screen.getByTestId('a')).toHaveTextContent('search')
    expect(screen.getByTestId('b')).toHaveTextContent('chart')
  })

  it('defaults to an empty toolkit', () => {
    render(
      <MockRuntimeProvider>
        <Probe name="empty" />
      </MockRuntimeProvider>
    )

    expect(screen.getByTestId('empty')).toBeEmptyDOMElement()
  })

  it('exposes onToolError from the provider', () => {
    const onToolError = () => {}
    let seen: unknown

    function Reader() {
      seen = useAIToolkit().onToolError

      return null
    }

    render(
      <MockRuntimeProvider onToolError={onToolError}>
        <Reader />
      </MockRuntimeProvider>
    )

    expect(typeof seen).toBe('function')
  })

  it('defineAIToolkit returns the same object', () => {
    const tools = { x: { render: () => null } }

    expect(defineAIToolkit(tools)).toBe(tools)
  })
})
