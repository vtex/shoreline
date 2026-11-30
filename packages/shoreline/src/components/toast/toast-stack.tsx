import type { CSSProperties, FocusEvent } from 'react'
import { useEffect, useRef } from 'react'
import type { DefaultToastOptions } from 'react-hot-toast/headless'
import { useToaster } from 'react-hot-toast/headless'

import { Toast } from './toast'
import { ToastAppear } from './toast-appear'

/**
 * Toasts can appear at any time to provide instant feedback on actions. They are usually temporary, but can also require the user to dismiss.
 * @status stable
 * @example
 * <ToastStack />
 */
export function ToastStack(props: ToastStackProps) {
  const {
    reverseOrder,
    position = 'bottom-right',
    toastOptions,
    gutter = 16,
    ...otherProps
  } = props

  const { toasts, handlers } = useToaster(toastOptions)
  const stackRef = useRef<HTMLDivElement>(null)
  const hovered = useRef(false)
  const focused = useRef(false)
  const previousFocus = useRef<HTMLElement | null>(null)

  const hasFocus = () =>
    stackRef.current?.contains(document.activeElement) ?? false

  // Timers stop while the pointer or the keyboard focus is in the stack, so
  // there is time to reach an action; they resume once both have left.
  const resume = () => {
    if (!hovered.current && !focused.current) handlers.endPause()
  }

  const handleMouseEnter = () => {
    hovered.current = true
    handlers.startPause()
  }

  const handleMouseLeave = () => {
    hovered.current = false
    resume()
  }

  const handleFocus = (event: FocusEvent<HTMLDivElement>) => {
    const from = event.relatedTarget

    if (from instanceof HTMLElement && !event.currentTarget.contains(from)) {
      previousFocus.current = from
    }

    focused.current = true
    handlers.startPause()
  }

  const handleBlur = (event: FocusEvent<HTMLDivElement>) => {
    if (event.currentTarget.contains(event.relatedTarget)) return

    focused.current = false
    resume()
  }

  // A toast closed from the keyboard hands the focus back to where it was,
  // instead of leaving it on a button that is about to be removed.
  const handleClose = () => {
    if (!hasFocus()) return

    const target = previousFocus.current

    if (target?.isConnected) {
      target.focus()
    } else {
      const active = document.activeElement as HTMLElement | null

      active?.blur()
    }
  }

  // A focused toast removed by code fires no blur: resume when that happens.
  useEffect(() => {
    if (focused.current && !hasFocus()) {
      focused.current = false
      resume()
    }
  }, [toasts])

  return (
    <div
      data-sl-toast-stack
      ref={stackRef}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      onFocus={handleFocus}
      onBlur={handleBlur}
      {...otherProps}
    >
      {toasts.map((t, index) => {
        const toastPosition = t.position || position
        const offset = handlers.calculateOffset(t, {
          reverseOrder,
          gutter,
          defaultPosition: position,
        })

        const positionStyle = getPositionStyle(toastPosition, offset)

        return (
          <ToastAppear
            id={t.id}
            key={t.id}
            onHeightUpdate={handlers.updateHeight}
            visible={t.visible}
            style={
              { ...positionStyle, '--sl-toast-index': index } as CSSProperties
            }
          >
            <Toast
              id={t.id}
              loading={t.type === 'loading'}
              variant={(t as any).variant as any}
              icon={
                t.icon ?? toastOptions?.[t.type]?.icon ?? toastOptions?.icon
              }
              onClose={handleClose}
              description={(t as any).description}
              action={(t as any).action}
              {...t.ariaProps}
              {...toastOptions?.ariaProps}
            >
              {(t as any).message}
            </Toast>
          </ToastAppear>
        )
      })}
    </div>
  )
}

function getPositionStyle(
  position: ToastStackOptions['position'],
  offset: number
): CSSProperties {
  if (!position) return {}

  const top = position.includes('top')
  const verticalStyle: CSSProperties = top ? { top: 0 } : { bottom: 0 }
  const horizontalStyle: CSSProperties = position.includes('center')
    ? {
        justifyContent: 'center',
      }
    : position.includes('right')
      ? {
          justifyContent: 'flex-end',
        }
      : {}

  return {
    transform: `translateY(${offset * (top ? 1 : -1)}px)`,
    ...verticalStyle,
    ...horizontalStyle,
  }
}

export interface ToastStackOptions {
  /**
   * Postion of the toasts
   * @default 'bottom-right'
   */
  position?:
    | 'top-left'
    | 'top-center'
    | 'top-right'
    | 'bottom-left'
    | 'bottom-center'
    | 'bottom-right'
  /**
   * Options of each toast
   */
  toastOptions?: DefaultToastOptions
  /**
   * Wether should invert the order
   */
  reverseOrder?: boolean
  /**
   * Position distance
   * @default 16
   */
  gutter?: number
}

export type ToastStackProps = ToastStackOptions
