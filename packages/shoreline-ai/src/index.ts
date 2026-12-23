/**
 * @vtex/shoreline-ai: React components and hooks for AI chat in VTEX Admin.
 * You bring a backend as a stream transport; the package renders the chat.
 *
 * @status experimental
 */

// Public types
export type {
  AITextPart,
  AIReasoningPart,
  AIToolPart,
  AIResourcePart,
  AIAttachment,
  AIMessagePart,
  AIMessage,
  AIThreadData,
  AIMessageInput,
  AIMessageInputPart,
  AIToolRenderMode,
  AIToolUIRenderProps,
  AIToolUITriggerProps,
  AIToolActions,
  AICanvasTarget,
  AIToolErrorHandler,
  StreamStatus,
  ToolStatus,
  AIThreadError,
  AIRunEnd,
  AIThreadErrorType,
  AIThreadAdapter,
  AIThreadRequestOptions,
  AIThreadListOptions,
  AIThreadPage,
  AIThreadListState,
} from './types'

export type { AIRuntime } from './types/runtime'

// Runtime builder
export { createRuntimeBuilder } from './runtime/builder'
export { useRuntime } from './runtime/use-runtime'
export { loadThreadMessages } from './runtime/load-thread-messages'
export { generateId, generateThreadId } from './utils/generate-id'
export type {
  StreamTransport,
  RuntimeBuilder,
  BuiltRuntime,
  RuntimeRunInput,
  RuntimeRunTrigger,
  RuntimeSnapshot,
  RuntimeResumeInput,
  RuntimeCancelInput,
  AttachmentContext,
  AttachmentHandler,
  PendingAttachment,
  AttachmentUploadState,
} from './runtime/types'

// Provider
export { AIProvider, useAIContext } from './components/provider'
export type { AIProviderOptions, AIProviderProps } from './components/provider'

// Stream debug
export {
  AIStreamDebugPanel,
  AIStreamDebugRunView,
  useAIStreamDebug,
} from './components/debug'
export type {
  AIStreamDebugPanelOptions,
  AIStreamDebugPanelProps,
  AIStreamDebugRunViewOptions,
  AIStreamDebugRunViewProps,
  AIStreamDebugRun,
  AIStreamDebugState,
  AIStreamDebugStep,
} from './components/debug'

// Public hooks
export { useAIReasonings } from './hooks/use-ai-reasonings'
export { useAITools } from './hooks/use-ai-tools'
export { useAIResources } from './hooks/use-ai-resources'
export { useAIStatus } from './hooks/use-ai-status'
export { useAIThread } from './hooks/use-ai-thread'
export { useAIMessageMetadata } from './hooks/use-ai-message-metadata'
export { useAIThreadList } from './hooks/use-ai-thread-list'
export { useAIComposer } from './hooks/use-ai-composer'
export { useAIAttachment } from './hooks/use-ai-attachment'
export { useAIMessageParts } from './hooks/use-ai-message-parts'

// Thread
export {
  AIThread,
  AIThreadViewport,
  AIThreadEmpty,
  AIThreadViewportFooter,
  AIThreadScrollToBottom,
} from './components/thread'
export type {
  AIThreadProps,
  AIThreadOptions,
  AIThreadViewportProps,
  AIThreadViewportOptions,
  AIThreadEmptyProps,
  AIThreadViewportFooterProps,
  AIThreadScrollToBottomProps,
  AIThreadMessages,
} from './components/thread'

// Composer
export {
  AIComposer,
  AIComposerAttachments,
  AIComposerAttachment,
  AIComposerAddAttachment,
  AIComposerHeader,
  AIComposerContextItems,
  AIComposerContextItem,
  AIComposerField,
  AIComposerFooter,
  AIComposerInput,
  AIComposerActions,
  AIComposerSend,
  AIComposerCancel,
  AIComposerAction,
  AIComposerSkeleton,
} from './components/composer'
export type {
  AIComposerProps,
  AIComposerOptions,
  AIComposerLayout,
  AIComposerMessages,
  AIComposerFieldProps,
  AIComposerFooterProps,
  AIComposerInputProps,
  AIComposerInputOptions,
  AIComposerActionsProps,
  AIComposerSendProps,
  AIComposerCancelProps,
  AIComposerActionProps,
  AIComposerAddAttachmentProps,
  AIComposerAddAttachmentOptions,
  AIComposerAttachmentsProps,
  AIComposerAttachmentsOptions,
  AIComposerAttachmentProps,
  AIComposerAttachmentOptions,
  AIComposerSkeletonProps,
  AIComposerSkeletonOptions,
  AIComposerHeaderProps,
  AIComposerContextItemsProps,
  AIComposerContextItemProps,
  AIComposerContextItemOptions,
} from './components/composer'

// Messages
export {
  AIMessages,
  AIMessageUser,
  AIMessageAssistant,
  AIMessageRoot,
  AIMessageParts,
  AIMessageText,
  useAIMessage,
  AIMessagesI18nProvider,
  AIMessageActions,
  AIMessageAction,
  AIMessageCopy,
  AIMessageDate,
  AIThinkingIndicator,
  AIWorkingMark,
  AIMessageResources,
  AIMessageResource,
  AIMessageResourceFile,
  AIMessageResourceImage,
  defaultMessageGroupBy,
  renderDefaultParts,
} from './components/messages'
export type {
  AIMessagesProps,
  AIMessagesOptions,
  AIMessageUserProps,
  AIMessageAssistantProps,
  AIMessageAssistantOptions,
  AIMessageRootProps,
  AIMessageRootOptions,
  AIMessagePartsProps,
  AIMessagePartsOptions,
  AIMessageTextProps,
  AIMessageActionsProps,
  AIMessageActionsOptions,
  AIMessageActionProps,
  AIMessageActionOptions,
  AIMessageCopyProps,
  AIMessageCopyOptions,
  AIMessageDateProps,
  AIMessageDateOptions,
  AIThinkingIndicatorProps,
  AIThinkingIndicatorOptions,
  AIWorkingMarkProps,
  AIWorkingMarkOptions,
  AIMessageResourceProps,
  AIMessageResourcesProps,
  AIMessageState,
  AIMessageStatus,
  AIMessageMessages,
  AIMessagesI18nProviderOptions,
  AIMessagesI18nProviderProps,
  AIMessagePartMeta,
  AIMessagePartRenderer,
  GroupByContext,
  RenderDefaultPartsOptions,
} from './components/messages'
export type {
  AIMessageResourceFileProps,
  AIMessageResourceImageProps,
} from './components/messages/ai-message-resource'

// Markdown
export {
  AIMarkdown,
  AIMarkdownBlockquote,
  AIMarkdownCodeBlock,
  AIMarkdownCodeBlockCopy,
  AIMarkdownDelete,
  AIMarkdownDivider,
  AIMarkdownEmphasis,
  AIMarkdownHeading,
  AIMarkdownImage,
  AIMarkdownInlineCode,
  AIMarkdownLink,
  AIMarkdownListItem,
  AIMarkdownOrderedList,
  AIMarkdownTable,
  AIMarkdownTableBody,
  AIMarkdownTableCell,
  AIMarkdownTableHeader,
  AIMarkdownTableHeaderCell,
  AIMarkdownTableRow,
  AIMarkdownTaskCheckbox,
  AIMarkdownUnorderedList,
  AIMarkdownProvider,
  AIMarkdownStrong,
  AIMarkdownText,
  aiMarkdownComponents,
} from './components/markdown'
export type {
  AIMarkdownBlockquoteOptions,
  AIMarkdownBlockquoteProps,
  AIMarkdownCodeBlockCopyOptions,
  AIMarkdownCodeBlockCopyProps,
  AIMarkdownCodeBlockOptions,
  AIMarkdownCodeBlockProps,
  AIMarkdownComponents,
  AIMarkdownDeleteOptions,
  AIMarkdownDeleteProps,
  AIMarkdownDividerOptions,
  AIMarkdownDividerProps,
  AIMarkdownEmphasisOptions,
  AIMarkdownEmphasisProps,
  AIMarkdownHeadingOptions,
  AIMarkdownHeadingProps,
  AIMarkdownImageOptions,
  AIMarkdownImageProps,
  AIMarkdownInlineCodeOptions,
  AIMarkdownInlineCodeProps,
  AIMarkdownLinkOptions,
  AIMarkdownLinkProps,
  AIMarkdownOptions,
  AIMarkdownProps,
  AIMarkdownProviderOptions,
  AIMarkdownProviderProps,
  AIMarkdownStrongOptions,
  AIMarkdownStrongProps,
  AIMarkdownListItemOptions,
  AIMarkdownListItemProps,
  AIMarkdownOrderedListOptions,
  AIMarkdownOrderedListProps,
  AIMarkdownTaskCheckboxOptions,
  AIMarkdownTaskCheckboxProps,
  AIMarkdownUnorderedListOptions,
  AIMarkdownUnorderedListProps,
  AIMarkdownTableOptions,
  AIMarkdownTableProps,
  AIMarkdownTableBodyOptions,
  AIMarkdownTableBodyProps,
  AIMarkdownTableCellOptions,
  AIMarkdownTableCellProps,
  AIMarkdownTableHeaderOptions,
  AIMarkdownTableHeaderProps,
  AIMarkdownTableHeaderCellOptions,
  AIMarkdownTableHeaderCellProps,
  AIMarkdownTableRowOptions,
  AIMarkdownTableRowProps,
  AIMarkdownTextOptions,
  AIMarkdownTextProps,
} from './components/markdown'

// Reasoning
export {
  AIReasoning,
  useAIReasoning,
  AIReasoningRoot,
  AIReasoningHeader,
  AIReasoningMark,
  AIReasoningLabel,
  AIReasoningElapsed,
  AIReasoningTrigger,
  AIReasoningContent,
  AIReasoningText,
  AIReasoningToolStep,
} from './components/reasoning'
export type {
  AIReasoningProps,
  AIReasoningOptions,
  AIReasoningRootProps,
  AIReasoningRootOptions,
  AIReasoningStatus,
  AIReasoningHeaderProps,
  AIReasoningHeaderOptions,
  AIReasoningMarkProps,
  AIReasoningMarkOptions,
  AIReasoningLabelProps,
  AIReasoningLabelOptions,
  AIReasoningElapsedProps,
  AIReasoningElapsedOptions,
  AIReasoningTriggerProps,
  AIReasoningTriggerOptions,
  AIReasoningContentProps,
  AIReasoningTextProps,
  AIReasoningToolStepProps,
  AIReasoningToolStepOptions,
} from './components/reasoning'

// Tool UI
export { defineAIToolkit } from './components/tool-ui/toolkit'
export type {
  AIToolDefinition,
  AIToolkit,
} from './components/tool-ui/toolkit'
export { AICanvas } from './components/tool-ui/ai-canvas'
export type {
  AICanvasOptions,
  AICanvasProps,
} from './components/tool-ui/ai-canvas'
export { AIToolFallback } from './components/tool-ui/ai-tool-fallback'
export type {
  AIToolFallbackOptions,
  AIToolFallbackProps,
} from './components/tool-ui/ai-tool-fallback'
export { AICanvasTrigger } from './components/tool-ui/ai-canvas-trigger'
export type {
  AICanvasTriggerOptions,
  AICanvasTriggerProps,
} from './components/tool-ui/ai-canvas-trigger'
