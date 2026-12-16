'use client'

import { usePathname } from 'next/navigation'
import { getMarkdownPath } from './markdown-path'
import styles from './markdown-links.module.css'

/**
 * Links to the Markdown copy of the current page and to llms.txt, for people
 * who want to paste the docs into an LLM or point an agent at them.
 */
export function MarkdownLinks() {
  const pathname = usePathname()
  const markdownPath = getMarkdownPath(pathname ?? '/')

  if (!markdownPath) return null

  return (
    <ul className={styles.links} aria-label="Docs for LLMs">
      <li>
        <a href={markdownPath} type="text/markdown">
          View as Markdown
        </a>
      </li>
      <li>
        <a href="/llms.txt" type="text/plain">
          llms.txt
        </a>
      </li>
    </ul>
  )
}
