/**
 * Maps Shoreline AI messages and parts to the engine. Internal — not
 * exported from the package barrel. The other direction lives in
 * `map-from-assistant-ui.ts`.
 */

import type {
  ChatModelRunResult,
  FileMessagePart,
  ImageMessagePart,
  TextMessagePart,
  ThreadAssistantMessagePart,
  ThreadMessageLike,
  ThreadUserMessagePart,
  ToolCallMessagePart,
} from '@assistant-ui/react'

import type {
  AIMessage,
  AIMessagePart,
  AIReasoningPart,
  AIResourcePart,
  AITextPart,
  AIToolPart,
  StreamStatus,
} from '../../types/public'

import { toEngineMetadata } from './message-metadata'
import { packExtras } from './part-extras'

export type AssistantContentPart = ThreadAssistantMessagePart

function mapTextPart(part: AITextPart): TextMessagePart {
  return {
    type: 'text',
    text: part.text,
    ...packExtras({ metadata: part.metadata }),
  }
}

function mapReasoningPart(part: AIReasoningPart): AssistantContentPart {
  return {
    type: 'reasoning',
    text: part.text,
    ...packExtras({ status: part.status, metadata: part.metadata }),
  }
}

function mapToolPart(
  part: AIToolPart,
  messageId: string,
  index: number
): AssistantContentPart {
  // A call without an id gets one that is unique in the thread: the index
  // restarts in every message, so the message id is part of it.
  const toolCallId =
    (part.metadata?.toolCallId as string | undefined) ??
    `tool-${messageId}-${part.name}-${index}`

  return {
    type: 'tool-call',
    toolCallId,
    toolName: part.name,
    args: part.args as unknown as ToolCallMessagePart['args'],
    result: part.error ?? part.output,
    isError: part.status === 'error',
    argsText: JSON.stringify(part.args),
    ...packExtras({ status: part.status, metadata: part.metadata }),
  }
}

function mapResourcePart(
  part: AIResourcePart
): ImageMessagePart | FileMessagePart {
  const extras = packExtras({
    mimeType: part.mimeType,
    size: part.size,
    description: part.description,
    metadata: part.metadata,
  })

  if (part.mimeType?.startsWith('image/')) {
    return {
      type: 'image',
      image: part.uri,
      filename: part.name,
      ...extras,
    }
  }

  return {
    type: 'file',
    data: part.uri,
    mimeType: part.mimeType ?? 'application/octet-stream',
    filename: part.name,
    ...extras,
  }
}

/**
 * Maps the parts of one assistant message. `messageId` scopes the fallback
 * id of a tool call that has no `metadata.toolCallId`.
 */
export function mapAIMessagePartsToContentParts(
  parts: AIMessagePart[],
  messageId: string
): AssistantContentPart[] {
  const mapped: AssistantContentPart[] = []
  let toolIndex = 0

  for (const part of parts) {
    switch (part.type) {
      case 'text':
        mapped.push(mapTextPart(part))
        break
      case 'reasoning':
        mapped.push(mapReasoningPart(part))
        break
      case 'tool':
        mapped.push(mapToolPart(part, messageId, toolIndex))
        toolIndex += 1
        break
      case 'resource':
        mapped.push(mapResourcePart(part))
        break
      default:
        break
    }
  }

  return mapped
}

function mapAIMessagePartToUserContent(
  part: AIMessagePart
): ThreadUserMessagePart | null {
  if (part.type === 'text') return mapTextPart(part)

  if (part.type === 'resource') return mapResourcePart(part)

  return null
}

function withMetadata(
  metadata: Record<string, unknown> | undefined
): Pick<ThreadMessageLike, 'metadata'> {
  const engine = toEngineMetadata(metadata)

  return engine ? { metadata: engine } : {}
}

export function mapAIMessagesToThreadMessages(
  messages: AIMessage[]
): ThreadMessageLike[] {
  return messages.map((message) => {
    if (message.role === 'user') {
      const content = message.parts
        .map(mapAIMessagePartToUserContent)
        .filter((part): part is ThreadUserMessagePart => part !== null)

      return {
        id: message.id,
        role: 'user',
        content: content.length > 0 ? content : [{ type: 'text', text: '' }],
        createdAt: new Date(message.createdAt),
        attachments: [],
        ...withMetadata(message.metadata),
      }
    }

    if (message.role === 'system') {
      const text = message.parts
        .filter((part) => part.type === 'text')
        .map((part) => (part.type === 'text' ? part.text : ''))
        .join('')

      return {
        id: message.id,
        role: 'system',
        content: [{ type: 'text', text }],
        createdAt: new Date(message.createdAt),
        ...withMetadata(message.metadata),
      }
    }

    const content = mapAIMessagePartsToContentParts(message.parts, message.id)

    const threadMessage: ThreadMessageLike = {
      id: message.id,
      role: 'assistant',
      content: content.length > 0 ? content : [{ type: 'text', text: '' }],
      createdAt: new Date(message.createdAt),
      status: { type: 'complete', reason: 'stop' },
      ...withMetadata(message.metadata),
    }

    return threadMessage
  })
}

/** Maps Shoreline stream status to Assistant-UI message status. */
export function mapStreamStatus(
  status?: StreamStatus
): ChatModelRunResult['status'] {
  if (!status || status === 'ready') {
    return { type: 'complete', reason: 'stop' }
  }

  if (status === 'error') {
    return { type: 'incomplete', reason: 'error' }
  }

  return undefined
}
