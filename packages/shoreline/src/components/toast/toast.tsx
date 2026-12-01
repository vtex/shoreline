import type {
  ComponentPropsWithoutRef,
  MouseEventHandler,
  ReactNode,
} from 'react'
import { Children, isValidElement } from 'react'
import { toast as hotToast } from 'react-hot-toast/headless'
import {
  IconCheckCircleFill,
  IconInfoFill,
  IconWarningCircleFill,
  IconX,
  IconXCircleFill,
} from '../../icons'

import { Bleed } from '../bleed'
import { Button } from '../button'
import { IconButton } from '../icon-button'
import { Spinner } from '../spinner'
import { Text } from '../text'
import type { ToastAction, ToastVariant } from './toast-types'

/**
 * Toasts can appear at any time to provide instant feedback on actions. They are usually temporary, but can also require the user to dismiss.
 * @status stable
 * @example
 * <Toast variant="success">Success!</Toast>
 */
export function Toast(props: ToastProps) {
  const {
    id,
    variant = 'informational',
    children,
    loading,
    onDismiss,
    description,
    icon: customIcon,
    action,
    onClose,
    ...restProps
  } = props

  // Without an id, react-hot-toast would dismiss every toast on screen
  const close = () => {
    if (id !== undefined) hotToast.dismiss(id)
    onClose?.()
  }

  const icon = loading ? <Spinner /> : (customIcon ?? variantIcons[variant])

  return (
    <div
      data-sl-toast
      data-loading={loading}
      data-variant={variant}
      {...restProps}
    >
      <div data-sl-toast-icon-container>{icon}</div>
      <div data-sl-toast-container>
        {renderChildren(children)}
        {hasContent(description) ? (
          <Text data-sl-toast-description variant="body">
            {description}
          </Text>
        ) : null}
        {action ? (
          <Button
            data-sl-toast-action
            variant={action.variant ?? 'secondary'}
            onClick={() => {
              try {
                action.onClick()
              } finally {
                close()
              }
            }}
          >
            {action.label}
          </Button>
        ) : null}
      </div>
      <Bleed top="$space-2" end="$space-2" bottom="$space-2">
        <IconButton
          data-sl-toast-dismiss
          onClick={(e) => {
            onDismiss?.(e)
            close()
          }}
          label="dismiss"
          variant="tertiary"
        >
          <IconX />
        </IconButton>
      </Bleed>
    </div>
  )
}

function renderChildren(children: ReactNode) {
  return Children.map(children, (child) => {
    if (typeof child === 'string') {
      return (
        <Text data-sl-toast-message variant="emphasis">
          {child}
        </Text>
      )
    }

    if (
      isValidElement(child) &&
      (child.type === Button || child.type === IconButton)
    ) {
      return (
        <Bleed top="$space-2" bottom="$space-2" start="$space-2" end="$space-2">
          {child}
        </Bleed>
      )
    }

    return child
  })
}

/** True for anything React would render, 0 included */
function hasContent(node: ReactNode) {
  return node !== undefined && node !== null && node !== false && node !== ''
}

const variantIcons: Record<ToastVariant, ReactNode> = {
  informational: <IconInfoFill />,
  success: <IconCheckCircleFill />,
  critical: <IconXCircleFill />,
  warning: <IconWarningCircleFill />,
}

interface ToastProps extends ComponentPropsWithoutRef<'div'> {
  /**
   * Toast variant
   * @default 'informational'
   */
  variant?: ToastVariant
  /**
   * Toast children
   */
  children?: ReactNode
  /**
   * Callback to be called when the toast is dismissed
   */
  onDismiss?: MouseEventHandler<HTMLButtonElement>
  /**
   * Toast id
   */
  id?: string
  /**
   * How long the toast should be visible for in milliseconds.
   * Without it, success toasts close after 2000 and the others after 4000
   */
  duration?: number
  /**
   * Shows a spinner in place of the icon
   */
  loading?: boolean
  /**
   * Support text under the message
   */
  description?: ReactNode
  /**
   * Replaces the icon of the variant. Ignored while loading
   */
  icon?: ReactNode
  /**
   * One action, rendered under the text. Clicking it dismisses the toast
   */
  action?: ToastAction
  /**
   * Called after the toast is closed by its action or its dismiss button
   */
  onClose?: () => void
}
