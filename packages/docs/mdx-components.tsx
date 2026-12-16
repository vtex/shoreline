import type { MDXComponents } from 'nextra/mdx-components'
import { useMDXComponents as getDocsMDXComponents } from 'nextra-theme-docs'
import { TokensGrid } from './components/tokens-grid'
import { IconsGrid } from './components/icons-grid'
import {
  RelatedComponent,
  RelatedComponentList,
} from './components/related-component'
import { Preview } from './components/preview'
import { PropsDocs } from './components/props-docs'
import { ComponentDescription } from './components/component-description'
import {
  ComponentSummary,
  ComponentSummaryGrid,
} from './components/component-summary'
import { ImgCard, ImgCardGrid } from './components/img-card'
import {
  ContributorList,
  ContributorStats,
  IssuesList,
} from './components/contributions'

const docsComponents = getDocsMDXComponents()

/**
 * Components available in every MDX page without an import.
 */
const shorelineComponents = {
  TokensGrid,
  IconsGrid,
  RelatedComponentList,
  RelatedComponent,
  Preview,
  PropsDocs,
  ComponentDescription,
  ComponentSummary,
  ComponentSummaryGrid,
  ImgCard,
  ImgCardGrid,
  ContributorList,
  ContributorStats,
  IssuesList,
} as MDXComponents

export function useMDXComponents(components?: MDXComponents) {
  return {
    ...docsComponents,
    ...shorelineComponents,
    ...components,
  }
}
