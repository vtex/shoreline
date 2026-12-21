/**
 * Composer-scoped state and actions (draft input, pending attachments).
 *
 * @status experimental
 */

import { useAui, useAuiState } from '@assistant-ui/react'
import { useCallback, useMemo } from 'react'

import { useAIContextInternal } from '../components/provider/ai-context'
import { getRuntimeCore } from '../runtime/runtime-core'
import type { AIAttachment } from '../types/public'
import { useComposerMessage } from '../components/composer/composer-messages-context'
import { toAIAttachment } from '../utils/to-ai-attachment'
import { useCancelPhase } from './use-cancel-phase'

export function useAIComposer(): {
  text: string
  disabled: boolean
  attachments: readonly AIAttachment[]
  setText: (text: string) => void
  send: () => void
  reset: () => void
} {
  const { attachmentErrors } = getRuntimeCore(useAIContextInternal().runtime)
  const aui = useAui()
  const cancelPhase = useCancelPhase()

  const text = useAuiState((s) => s.composer.text)
  const canSend = useAuiState((s) => s.composer.canSend)
  const engineAttachments = useAuiState((s) => s.composer.attachments)
  const getMessage = useComposerMessage()
  const attachments = useMemo(
    () =>
      engineAttachments.map((item) =>
        toAIAttachment(item, getMessage, attachmentErrors.get(item.id))
      ),
    [engineAttachments, getMessage, attachmentErrors]
  )

  const setText = useCallback(
    (value: string) => {
      aui.composer.setText(value)
    },
    [aui]
  )

  const send = useCallback(() => {
    if (cancelPhase !== 'idle') return

    aui.composer.send()
  }, [aui, cancelPhase])

  const reset = useCallback(() => {
    void aui.composer.reset()
  }, [aui])

  return {
    text,
    // The thread stays busy while a cancel waits for the backend.
    disabled: !canSend || cancelPhase !== 'idle',
    attachments,
    setText,
    send,
    reset,
  }
}
