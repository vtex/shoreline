'use client'

import { useDocsTheme } from './docs-theme'
import type { DocsTheme } from './docs-theme'
import styles from './theme-switch.module.css'

const options: Array<{ value: DocsTheme; label: string }> = [
  { value: 'sunrise', label: 'Sunrise' },
  { value: 'horizon', label: 'Horizon' },
]

export function ThemeSwitch() {
  const { theme, setTheme } = useDocsTheme()

  return (
    <fieldset className={styles.switch} aria-label="Shoreline theme">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          className={styles.button}
          aria-pressed={theme === option.value}
          onClick={() => setTheme(option.value)}
        >
          {option.label}
        </button>
      ))}
    </fieldset>
  )
}
