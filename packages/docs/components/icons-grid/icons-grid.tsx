import { useState } from 'react'
import type { ComponentPropsWithoutRef, ComponentType } from 'react'
import type { CSSProperties } from '@vtex/shoreline-utils'
import * as PhosphorPackage from '@vtex/shoreline/icons/phosphor'
import * as MaterialPackage from '@vtex/shoreline/icons/material'

import { IconCard } from './icon-card'
import { variables } from '../../shoreline/theme'
import styles from './icons-grid.module.css'

type IconComponent = ComponentType

const isIcon = (name: string) =>
  name.startsWith('Icon') && name !== 'IconButton'

const iconNames = Object.keys(PhosphorPackage).filter(isIcon)

// Icons that only exist in the Material set (AI Workspace).
const aiWorkspaceNames = Object.keys(MaterialPackage)
  .filter(isIcon)
  .filter((name) => !iconNames.includes(name))

type Theme = 'sunrise' | 'horizon'

const themes: Theme[] = ['sunrise', 'horizon']

export function IconsGrid(props: IconsGridProps) {
  const { children, ...restProps } = props
  const [theme, setTheme] = useState<Theme>('sunrise')

  const set = theme

  return (
    <>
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
          const Component = (
            set === 'sunrise' ? PhosphorPackage : MaterialPackage
          )[icon] as IconComponent | undefined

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
    </>
  )
}

type IconsGridProps = ComponentPropsWithoutRef<'div'>
