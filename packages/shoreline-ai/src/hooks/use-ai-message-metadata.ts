/**
 * Metadata a screen adds to every message sent while it is mounted.
 *
 * @status experimental
 */

import { useEffect, useRef } from 'react'

import { useAIContextInternal } from '../components/provider/ai-context'
import { getRuntimeCore } from '../runtime/runtime-core'

/**
 * Adds `metadata` to every message sent while the calling component is
 * mounted, from the composer or from `sendMessage`. The value is read when a
 * message is sent, so passing a new object on each render is fine. When
 * several components call it, a later one wins on a shared key, and the
 * `metadata` of `sendMessage` wins over all of them. The transport receives
 * the merged value as `input.metadata`, and the user message shows it as
 * `metadata`.
 *
 * @status experimental
 * @param metadata - Metadata to add, or `undefined` for none
 * @example
 * useAIMessageMetadata({ cms: { store, branch, page, locale } })
 */
export function useAIMessageMetadata(
  metadata: Record<string, unknown> | undefined
): void {
  const { runtime } = useAIContextInternal()
  const source = useRef(metadata)

  source.current = metadata

  useEffect(() => {
    const { metadataSources } = getRuntimeCore(runtime)

    metadataSources.add(source)

    return () => {
      metadataSources.delete(source)
    }
  }, [runtime])
}
