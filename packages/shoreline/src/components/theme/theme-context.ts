import { createContext } from 'react'
import type { ThemeName } from '../../themes/themes'

export const ThemeContext = createContext<ThemeName>('sunrise')
