/**
 * Where Shoreline keeps message metadata inside the engine's free-form
 * `custom` object, and how the metadata of a run is merged. Internal.
 */

/** Metadata the message carries, as `AIMessage.metadata` shows it. */
export const MESSAGE_METADATA_KEY = 'shorelineAI'

/** Metadata of the send itself, the input to the merge of a run. */
export const SEND_METADATA_KEY = 'shorelineAISend'

/** Merged metadata recorded at run start, by user message id. */
export type RecordedMetadata = ReadonlyMap<string, Record<string, unknown>>

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** Reads one of the Shoreline keys of `custom`, when it holds an object. */
export function readCustomMetadata(
  custom: Record<string, unknown> | undefined,
  key: string
): Record<string, unknown> | undefined {
  const value = custom?.[key]

  return isPlainObject(value) ? value : undefined
}

/** Merges top-level keys in order: a later source wins on a shared key. */
export function mergeMetadata(
  sources: ReadonlyArray<Record<string, unknown> | undefined>
): Record<string, unknown> {
  const merged: Record<string, unknown> = {}

  for (const source of sources) {
    if (source) Object.assign(merged, source)
  }

  return merged
}

/** The engine `metadata` for a message whose `AIMessage.metadata` is given. */
export function toEngineMetadata(
  metadata: Record<string, unknown> | undefined
): { custom: Record<string, unknown> } | undefined {
  return metadata ? { custom: { [MESSAGE_METADATA_KEY]: metadata } } : undefined
}
