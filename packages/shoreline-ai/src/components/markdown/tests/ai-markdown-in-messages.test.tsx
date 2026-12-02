import type { ReactNode } from 'react'
import { useEffect } from 'react'
import {
  describe,
  expect,
  it,
  render,
  waitFor,
} from '@vtex/shoreline-test-utils'
import { LocaleProvider } from '@vtex/shoreline'

import { useAIThread } from '../../../hooks/use-ai-thread'
import { MockRuntimeProvider } from '../../../test-utils'
import type { AIMessage } from '../../../types/public'
import { AIMessages } from '../../messages'
import { AIMarkdown } from '../ai-markdown'
import { AIMarkdownProvider } from '../ai-markdown-provider'

const history: AIMessage[] = [
  {
    id: 'msg-user-1',
    role: 'user',
    createdAt: '2026-05-20T12:00:00.000Z',
    parts: [{ type: 'text', text: 'Hello' }],
  },
  {
    id: 'msg-assistant-1',
    role: 'assistant',
    createdAt: '2026-05-20T12:00:01.000Z',
    parts: [
      {
        type: 'reasoning',
        text: '## Plan\n\n- check input\n\n```ts\nconst a = 1\n```',
        status: 'complete',
      },
      { type: 'text', text: '# Answer\n\n- one\n- two' },
    ],
  },
]

function Seed({ children }: { children: ReactNode }) {
  const { loadMessages } = useAIThread()

  useEffect(() => {
    loadMessages(history)
  }, [loadMessages])

  return <>{children}</>
}

function Thread({ children }: { children?: ReactNode }) {
  return (
    <LocaleProvider locale="en-US">
      <MockRuntimeProvider>
        <Seed>{children ?? <AIMessages />}</Seed>
      </MockRuntimeProvider>
    </LocaleProvider>
  )
}

const reasoningContent = () =>
  document.querySelector('[data-sl-ai-reasoning-content]') as HTMLElement

async function mounted() {
  await waitFor(() => expect(reasoningContent()).toBeTruthy())
}

describe('AIMarkdown inside AIMessages', () => {
  it('renders markdown elements in an assistant text part', async () => {
    render(<Thread />)
    await mounted()

    const heading = document.querySelector(
      '[data-sl-ai-message-role="assistant"] h1[data-sl-ai-markdown-heading]'
    )
    const items = [
      ...document.querySelectorAll('li[data-sl-ai-markdown-list-item]'),
    ].filter((item) => !item.closest('[data-sl-ai-reasoning-content]'))

    expect(heading?.textContent).toBe('Answer')
    expect(items).toHaveLength(2)
    expect(heading?.closest('[data-sl-ai-reasoning-content]')).toBeNull()
  })

  it('renders markdown in a reasoning step', async () => {
    render(<Thread />)
    await mounted()

    const content = reasoningContent()

    expect(content.querySelector('[data-sl-ai-markdown] h2')?.textContent).toBe(
      'Plan'
    )
    expect(
      content.querySelector('li[data-sl-ai-markdown-list-item]')?.textContent
    ).toContain('check input')
    expect(
      content.querySelector('[data-sl-ai-markdown-code-block]')
    ).toBeTruthy()
  })

  it('applies an AIMarkdownProvider around AIMessages to text and reasoning parts', async () => {
    const Custom = ({ children }: { children?: ReactNode }) => (
      <pre data-testid="custom-pre">{children}</pre>
    )
    const withCode: AIMessage[] = [
      {
        id: 'a',
        role: 'assistant',
        createdAt: '2026-05-20T12:00:01.000Z',
        parts: [
          {
            type: 'reasoning',
            text: '```\nreasoned\n```',
            status: 'complete',
          },
          { type: 'text', text: '```\nanswered\n```' },
        ],
      },
    ]

    function SeedCode({ children }: { children: ReactNode }) {
      const { loadMessages } = useAIThread()

      useEffect(() => {
        loadMessages(withCode)
      }, [loadMessages])

      return <>{children}</>
    }

    render(
      <LocaleProvider locale="en-US">
        <MockRuntimeProvider>
          <AIMarkdownProvider components={{ pre: Custom }}>
            <SeedCode>
              <AIMessages />
            </SeedCode>
          </AIMarkdownProvider>
        </MockRuntimeProvider>
      </LocaleProvider>
    )
    await mounted()

    const inReasoning = reasoningContent().querySelector(
      '[data-testid="custom-pre"]'
    )
    const all = document.querySelectorAll('[data-testid="custom-pre"]')

    expect(inReasoning?.textContent).toContain('reasoned')
    expect(all).toHaveLength(2)
    expect(
      document.querySelector('[data-sl-ai-markdown-code-block]')
    ).toBeNull()
  })

  it('renders a code block inside AIMarkdown with no i18n provider', () => {
    const { container } = render(
      <AIMarkdown>{'```ts\nconst a = 1\n```'}</AIMarkdown>
    )

    expect(
      container.querySelector('[data-sl-ai-markdown-code-block]')
    ).toBeTruthy()
    expect(container.querySelector('button')).toBeTruthy()
  })
})
