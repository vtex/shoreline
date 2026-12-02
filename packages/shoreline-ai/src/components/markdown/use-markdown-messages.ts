import {
  useMessageCatalog,
  useOptionalMessageMessages,
} from '../messages/message-messages-context'
import type { MessageGetMessage } from '../messages/message-messages-context'

/**
 * The strings of the markdown elements: the catalog of the nearest
 * `AIMessagesI18nProvider`, or the default catalog outside one. Markdown can
 * render on its own, so this never throws.
 */
export function useMarkdownMessages(): MessageGetMessage {
  // Both hooks run on every render, so the hook order never changes.
  const fallback = useMessageCatalog()
  const provided = useOptionalMessageMessages()

  return provided ?? fallback
}
