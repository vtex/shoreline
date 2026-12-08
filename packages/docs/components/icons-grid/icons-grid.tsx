import { useState } from 'react'
import type { ComponentPropsWithoutRef, ComponentType } from 'react'
import type { CSSProperties } from '@vtex/shoreline-utils'
import * as SlPackage from '@vtex/shoreline'
import * as MaterialPackage from '@vtex/shoreline/icons/material'
import { ThemeProvider } from '@vtex/shoreline'
import type { ThemeProviderProps } from '@vtex/shoreline'

import { IconCard } from './icon-card'
import { variables } from '../../shoreline/theme'
import styles from './icons-grid.module.css'

type IconComponent = ComponentType

const isIcon = (name: string) =>
  name.startsWith('Icon') && name !== 'IconButton'

const iconNames = Object.keys(SlPackage).filter(isIcon)

// Icons that only exist in the Material set (AI Workspace).
const aiWorkspaceNames = Object.keys(MaterialPackage)
  .filter(isIcon)
  .filter((name) => !iconNames.includes(name))

const themes: ThemeProviderProps['theme'][] = ['sunrise', 'horizon']

export function IconsGrid(props: IconsGridProps) {
  const { children, ...restProps } = props
  const [theme, setTheme] = useState<ThemeProviderProps['theme']>('sunrise')

  return (
    <ThemeProvider theme={theme}>
      <div className={styles.switch}>
        {themes.map((item) => (
          <button
            key={item}
            type="button"
            className={styles.switchButton}
            aria-pressed={theme === item}
            onClick={() => setTheme(item)}
          >
            {item === 'sunrise' ? 'Sunrise' : 'Horizon'}
          </button>
        ))}
      </div>
      <div
        className={styles.iconsGrid}
        style={variables as CSSProperties}
        {...restProps}
      >
        {iconNames.map((icon) => {
          const Component = SlPackage[icon] as IconComponent | undefined

          if (!Component) return null

          return (
            <IconCard name={icon} key={icon}>
              <Component />
            </IconCard>
          )
        })}
      </div>
      <h2 className={styles.sectionTitle}>AI Workspace</h2>
      <div className={styles.iconsGrid} style={variables as CSSProperties}>
        {aiWorkspaceNames.map((icon) => {
          const Component = MaterialPackage[icon] as IconComponent

          return (
            <IconCard name={icon} key={icon}>
              <Component />
            </IconCard>
          )
        })}
      </div>
    </ThemeProvider>
  )
}

type IconsGridProps = ComponentPropsWithoutRef<'div'>
