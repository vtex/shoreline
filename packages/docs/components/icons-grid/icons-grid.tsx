'use client'

import { useState } from 'react'
import type { ComponentPropsWithoutRef, ComponentType } from 'react'
import type { CSSProperties } from '@vtex/shoreline-utils'
import { Search, useTheme } from '@vtex/shoreline'
import * as ShorelinePackage from '@vtex/shoreline'
import * as PhosphorPackage from '@vtex/shoreline/icons/phosphor'
import * as MaterialPackage from '@vtex/shoreline/icons/material'

import { IconCard } from './icon-card'
import { descriptions } from './icons'
import { variables } from '../../shoreline/theme'
import styles from './icons-grid.module.css'

type IconComponent = ComponentType

const isIcon = (name: string) =>
  name.startsWith('Icon') && name !== 'IconButton'

// Each theme lists every icon of its own set.
const iconNames = {
  sunrise: Object.keys(PhosphorPackage).filter(isIcon),
  horizon: Object.keys(MaterialPackage).filter(isIcon),
}

const messages = { placeholder: 'Search icons' }

function matches(name: string, query: string) {
  const text = `${name} ${descriptions[name] ?? ''}`.toLowerCase()

  return query
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .every((term) => text.includes(term))
}

export function IconsGrid(props: IconsGridProps) {
  const { children, ...restProps } = props
  const theme = useTheme()
  const [query, setQuery] = useState('')

  const names = iconNames[theme].filter((name) => matches(name, query))

  return (
    <>
      <div className={styles.search}>
        <Search
          messages={messages}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onClear={() => setQuery('')}
        />
      </div>
      {names.length === 0 ? (
        <p>No icons match your search.</p>
      ) : (
        <div
          className={styles.iconsGrid}
          style={variables as CSSProperties}
          {...restProps}
        >
          {names.map((icon) => {
            // The package root follows the theme, like an app's own icons.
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
      )}
    </>
  )
}

type IconsGridProps = ComponentPropsWithoutRef<'div'>
