import { describe, expect, it } from 'vitest'

import { defaultMessageGroupBy as publicDefaultMessageGroupBy } from '../../..'

import type { AIMessagePart } from '../../types/public'
import { defaultMessageGroupBy } from '../default-parts'
import type { GroupByContext } from '../types'

const emptyRegistry: GroupByContext = { tools: {} }

describe('defaultMessageGroupBy', () => {
  it('groups reasoning and unregistered tools into group-cot', () => {
    const reasoning: AIMessagePart = {
      type: 'reasoning',
      text: 'Thinking',
      status: 'complete',
    }
    const tool: AIMessagePart = {
      type: 'tool',
      name: 'search',
      args: {},
      status: 'complete',
    }
    const text: AIMessagePart = { type: 'text', text: 'Answer' }

    expect(defaultMessageGroupBy(reasoning, emptyRegistry)).toEqual([
      'group-cot',
    ])
    expect(defaultMessageGroupBy(tool, emptyRegistry)).toEqual(['group-cot'])
    expect(defaultMessageGroupBy(text, emptyRegistry)).toBeNull()
  })

  it('keeps registered tools at message level', () => {
    const ctx: GroupByContext = {
      tools: { 'hitl-approve': { render: () => null } },
    }

    const tool: AIMessagePart = {
      type: 'tool',
      name: 'hitl-approve',
      args: {},
      status: 'running',
    }

    expect(defaultMessageGroupBy(tool, ctx)).toBeNull()
  })
})

describe('package entry', () => {
  it('exports defaultMessageGroupBy', () => {
    expect(publicDefaultMessageGroupBy).toBeDefined()
    expect(publicDefaultMessageGroupBy).toBe(defaultMessageGroupBy)
  })
})
