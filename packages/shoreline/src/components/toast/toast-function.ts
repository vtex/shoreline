import { toast as toastFactory } from 'react-hot-toast/headless'
import type {
  ToastMessage,
  ToastOptions,
  ToastPromiseOptions,
  ToastVariant,
} from './toast-types'

/**
 * Toast dispatcher function
 * @example
 * toast.informational('Message!')
 * toast.critical('Not saved', {
 *   description: 'Check your connection',
 *   action: { label: 'Try again', onClick: save },
 * })
 */
export const toast = {
  /** Dispatches an informational toast */
  informational(message: ToastMessage, options?: ToastOptions) {
    return toastFactory(message, buildOptions('informational', options))
  },
  /** Dispatches a success toast */
  success(message: ToastMessage, options?: ToastOptions) {
    return toastFactory.success(message, buildOptions('success', options))
  },
  /** Dispatches a critical toast */
  critical(message: ToastMessage, options?: ToastOptions) {
    return toastFactory.error(message, buildOptions('critical', options))
  },
  /** Dispatches a warning toast */
  warning(message: ToastMessage, options?: ToastOptions) {
    return toastFactory(message, buildOptions('warning', options))
  },
  /** Dispatches a loading toast with a spinner */
  loading(message: ToastMessage, options?: ToastOptions) {
    return toastFactory.loading(message, buildOptions('informational', options))
  },
  /** Tracks a promise and dispatches loading, success, or error toasts accordingly */
  promise(
    promise: Promise<any>,
    messages: ToastPromiseMessages,
    options?: ToastPromiseOptions
  ) {
    return toastFactory.promise(promise, messages, {
      loading: buildOptions('informational', options?.loading),
      success: buildSettledOptions('success', options?.success),
      error: buildSettledOptions('critical', options?.error),
    })
  },
  /** Dismisses a toast by id, or all toasts if no id is provided */
  dismiss: toastFactory.dismiss,
}

/**
 * Builds the options handed to react-hot-toast. Every part is always written,
 * so dispatching again with the same id clears the ones left out, duration
 * included (an undefined duration falls back to the stack defaults).
 */
function buildOptions(variant: ToastVariant, options: ToastOptions = {}): any {
  const { description, icon, action, duration, id } = options

  return {
    variant,
    description,
    icon,
    action,
    duration,
    ...(id === undefined ? {} : { id }),
  }
}

/**
 * Options of a settled promise state. The settled toast must replace the
 * loading one, so it never carries an id of its own.
 */
function buildSettledOptions(
  variant: ToastVariant,
  options: ToastOptions = {}
): any {
  const { id: _id, ...settled } = options

  return buildOptions(variant, settled)
}

interface ToastPromiseMessages {
  success: ToastMessage
  loading: ToastMessage
  error: ToastMessage
}
