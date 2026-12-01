import { Children, createContext, isValidElement, useContext } from 'react'
import type {
  ComponentPropsWithoutRef,
  MouseEvent,
  ReactElement,
  ReactNode,
  RefAttributes,
  RefObject,
} from 'react'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { ExtraProps } from 'react-markdown'
import invariant from 'tiny-invariant'
import {
  IconButton,
  IconCheck,
  IconCopySimple,
  VisuallyHidden,
  forwardRef,
} from '@vtex/shoreline'

import { useMarkdownMessages } from './use-markdown-messages'

const COPIED_DURATION_MS = 2000
const LANGUAGE = /language-(\S+)/

/** The internal `pre` of the nearest code block, or `null` outside one. */
export const AIMarkdownCodeBlockContext =
  createContext<RefObject<HTMLPreElement> | null>(null)

/** The language of the `language-*` class of the inner `code`, if any. */
function languageOf(children: ReactNode): string | undefined {
  for (const child of Children.toArray(children)) {
    if (!isValidElement<{ className?: unknown }>(child)) continue

    const { className } = child.props
    const match =
      typeof className === 'string' ? LANGUAGE.exec(className) : null

    if (match) return match[1]
  }

  return undefined
}

/**
 * Code block of markdown: a `div` with the code in a `pre` and, by default, a
 * copy button. Plain code, no highlighter. A highlighter's class names land
 * on the `code` element, which is passed through untouched.
 *
 * @status experimental
 *
 * @example
 * <AIMarkdownCodeBlock>
 *   <code className="language-js">const a = 1</code>
 * </AIMarkdownCodeBlock>
 */
// The element map hands this component the props of a `pre`, while the public
// props are those of the root `div`. The declared type accepts both, so the
// component fits the `pre` key without a cast; the runtime is the same.
export const AIMarkdownCodeBlock: (
  props:
    | (AIMarkdownCodeBlockProps & RefAttributes<HTMLDivElement>)
    | (AIMarkdownCodeBlockOptions &
        ComponentPropsWithoutRef<'pre'> &
        RefAttributes<HTMLPreElement>)
) => ReactElement | null = forwardRef<HTMLDivElement, AIMarkdownCodeBlockProps>(
  function AIMarkdownCodeBlock(props, ref) {
    const { node: _node, actions, children, ...otherProps } = props
    const preRef = useRef<HTMLPreElement>(null)

    return (
      <AIMarkdownCodeBlockContext.Provider value={preRef}>
        <div
          ref={ref}
          data-sl-ai-markdown-code-block
          data-language={languageOf(children)}
          {...otherProps}
        >
          {actions === undefined ? <AIMarkdownCodeBlockCopy /> : actions}
          <pre ref={preRef}>{children}</pre>
        </div>
      </AIMarkdownCodeBlockContext.Provider>
    )
  }
)

export interface AIMarkdownCodeBlockOptions {
  /**
   * The syntax tree node that react-markdown passes. It is never forwarded
   * to the DOM.
   * @default undefined
   */
  node?: ExtraProps['node']
  /**
   * Replaces the default content of the block header area. Pass `null` to
   * render no copy button.
   * @default <AIMarkdownCodeBlockCopy />
   */
  actions?: ReactNode
}

// `ref` and every forwarded prop go to the root `div`, which also holds the
// attribute and `data-language`. The `pre` is internal; `children` (the
// `code` element) render inside it.
export type AIMarkdownCodeBlockProps = AIMarkdownCodeBlockOptions &
  ComponentPropsWithoutRef<'div'>

/**
 * Copies the code of its code block. After a copy it shows a check icon for 2
 * seconds and is named "Copied!". It reads the text at click time. Render it
 * inside an `AIMarkdownCodeBlock`.
 *
 * @status experimental
 *
 * @example
 * <AIMarkdownCodeBlock actions={<AIMarkdownCodeBlockCopy onCopied={track} />}>
 *   <code>const a = 1</code>
 * </AIMarkdownCodeBlock>
 */
export const AIMarkdownCodeBlockCopy: (
  props: AIMarkdownCodeBlockCopyProps & RefAttributes<HTMLButtonElement>
) => ReactElement | null = forwardRef<
  HTMLButtonElement,
  AIMarkdownCodeBlockCopyProps
>(function AIMarkdownCodeBlockCopy(props, ref) {
  const { onCopied, onClick, ...buttonProps } = props
  const preRef = useContext(AIMarkdownCodeBlockContext)

  invariant(
    preRef,
    'AIMarkdownCodeBlockCopy must be used within <AIMarkdownCodeBlock>'
  )

  const getMessage = useMarkdownMessages()
  const [copied, setCopied] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const mounted = useRef(true)

  useEffect(() => {
    mounted.current = true

    return () => {
      mounted.current = false

      if (timer.current) clearTimeout(timer.current)
    }
  }, [])

  const handleClick = useCallback(
    async (event: MouseEvent<HTMLButtonElement>) => {
      onClick?.(event)

      // A consumer can cancel the copy.
      if (event.defaultPrevented) return

      // Keep this explicit: `await navigator.clipboard?.writeText()` resolves
      // when the clipboard is missing and would show the copied state.
      if (!navigator.clipboard) return

      // Read at click time, so streaming code does not re-render the button.
      const code = (preRef.current?.textContent ?? '').replace(/\n$/, '')

      try {
        await navigator.clipboard.writeText(code)
      } catch {
        return
      }

      if (!mounted.current) return

      setCopied(true)
      onCopied?.(code)

      if (timer.current) clearTimeout(timer.current)

      timer.current = setTimeout(() => {
        timer.current = null
        setCopied(false)
      }, COPIED_DURATION_MS)
    },
    [preRef, onClick, onCopied]
  )

  return (
    <>
      <IconButton
        ref={ref}
        label={getMessage(copied ? 'copied' : 'copyCode')}
        variant="tertiary"
        data-sl-ai-markdown-code-block-copy
        data-copied={copied ? '' : undefined}
        onClick={handleClick}
        {...buttonProps}
      >
        {copied ? <IconCheck /> : <IconCopySimple />}
      </IconButton>
      {/* Always mounted, so screen readers pick up the announcement. */}
      <VisuallyHidden>
        <span aria-live="polite" data-sl-ai-markdown-code-block-copy-status>
          {copied ? getMessage('codeCopied') : null}
        </span>
      </VisuallyHidden>
    </>
  )
})

export interface AIMarkdownCodeBlockCopyOptions {
  /**
   * Called after the code is copied, with the copied text.
   * @default undefined
   */
  onCopied?: (code: string) => void
}

export type AIMarkdownCodeBlockCopyProps = AIMarkdownCodeBlockCopyOptions &
  Omit<ComponentPropsWithoutRef<'button'>, 'children'>
