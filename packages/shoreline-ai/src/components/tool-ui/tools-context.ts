import { createContext, useContext } from 'react'
import invariant from 'tiny-invariant'

import type { AIToolErrorHandler } from '../../types/public'
import type { AIToolkit } from './toolkit'

export interface AIToolsContextValue {
  tools: AIToolkit
  onToolError?: AIToolErrorHandler
}

export const AIToolsContext = createContext<AIToolsContextValue | null>(null)

export function useAIToolkit(): AIToolsContextValue {
  const context = useContext(AIToolsContext)

  invariant(context, 'useAIToolkit must be used within an <AIProvider>')

  return context
}
