import type { AIThreadError, AIThreadErrorType } from '../types/public'

/** The `code` of a thrown value, only when it is a string. */
export function readErrorCode(cause: unknown): string | undefined {
  if (typeof cause !== 'object' || cause === null) return undefined

  const { code } = cause as { code?: unknown }

  return typeof code === 'string' ? code : undefined
}

export function toAIThreadError(
  type: AIThreadErrorType,
  cause: unknown
): AIThreadError {
  const message =
    cause instanceof Error ? cause.message : String(cause ?? 'Unknown error')

  const code = readErrorCode(cause)

  return code === undefined ? { type, message } : { type, message, code }
}
