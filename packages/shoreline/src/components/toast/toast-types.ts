import type { ReactNode } from 'react'

import type { ButtonOptions } from '../button'

export type ToastVariant = 'informational' | 'success' | 'critical' | 'warning'

export type ToastMessage = JSX.Element | string

export interface ToastAction {
  /**
   * Action label
   */
  label: ReactNode
  /**
   * Called when the action is clicked. The toast is dismissed afterwards
   */
  onClick: () => void
  /**
   * Same variants as Button
   * @default 'secondary'
   */
  variant?: ButtonOptions['variant']
}

export interface ToastOptions {
  /**
   * Support text under the message
   */
  description?: ReactNode
  /**
   * Replaces the icon of the variant. Ignored while the toast is loading
   */
  icon?: ReactNode
  /**
   * One action, rendered under the text
   */
  action?: ToastAction
  /**
   * How long the toast stays visible, in milliseconds
   */
  duration?: number
  /**
   * Toast id. Dispatching with an id already on screen updates that toast
   */
  id?: string
}

export interface ToastPromiseOptions {
  /**
   * Options of the toast shown while the promise is pending
   */
  loading?: ToastOptions
  /**
   * Options of the toast shown when the promise resolves
   */
  success?: ToastOptions
  /**
   * Options of the toast shown when the promise rejects
   */
  error?: ToastOptions
}
