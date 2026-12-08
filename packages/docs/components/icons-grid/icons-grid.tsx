import type { ComponentPropsWithoutRef, ComponentType } from 'react'
import type { CSSProperties } from '@vtex/shoreline-utils'
import * as ShorelinePackage from '@vtex/shoreline'
import * as PhosphorPackage from '@vtex/shoreline/icons/phosphor'
import * as MaterialPackage from '@vtex/shoreline/icons/material'

import { IconCard } from './icon-card'
import { variables } from '../../shoreline/theme'
import styles from './icons-grid.module.css'

type IconComponent = ComponentType

const isIcon = (name: string) => name.startsWith('Icon')

// Names shared by both sets. They render from the package root, so they
// follow the theme chosen in the docs top bar.
const iconNames = Object.keys(PhosphorPackage).filter(isIcon)

// Icons that only exist in the Material set (AI Workspace).
const aiWorkspaceNames = Object.keys(MaterialPackage)
  .filter(isIcon)
  .filter((name) => !iconNames.includes(name))

export function IconsGrid(props: IconsGridProps) {
  const { children, ...restProps } = props

  return (
    <>
      <div
        className={styles.iconsGrid}
        style={variables as CSSProperties}
        {...restProps}
      >
        {iconNames.map((icon) => {
          const Component = (
            ShorelinePackage as unknown as Record<string, IconComponent>
          )[icon]

          return (
            <IconCard name={icon} key={icon}>
              <Component />
            </IconCard>
          )
        })}
      </div>
      <h2 id="ai-workspace-icons" className={styles.sectionTitle}>
        AI Workspace
      </h2>
      <div className={styles.iconsGrid} style={variables as CSSProperties}>
        {aiWorkspaceNames.map((icon) => {
          const Component = (
            MaterialPackage as unknown as Record<string, IconComponent>
          )[icon]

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
