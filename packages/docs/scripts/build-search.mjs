/**
 * Builds the Pagefind search index from the prerendered pages.
 *
 * Next.js does not always write prerendered pages to `.next/server/app`.
 * When a build adapter is set (Vercel sets `NEXT_ADAPTER_PATH` for Next 16),
 * the HTML goes to `.next/server/route-cache/<kind>/<hash>/$<route>.html`
 * instead. Pagefind's CLI derives each page URL from its file path, so it
 * finds nothing in the first case and indexes hashed URLs in the second.
 *
 * This script reads every HTML file under `.next/server`, whatever the layout,
 * and takes each page URL from its canonical link. Files without one (the 404
 * and error pages) are skipped.
 */
import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import * as pagefind from 'pagefind'

const docsRoot = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const serverDir = path.join(docsRoot, '.next', 'server')
const outputPath = path.join(docsRoot, 'public', '_pagefind')

const canonicalRe = /<link[^>]+rel="canonical"[^>]+href="([^"]+)"/

async function* walk(dir) {
  for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) yield* walk(full)
    else if (entry.name.endsWith('.html')) yield full
  }
}

async function main() {
  const { index, errors } = await pagefind.createIndex({})
  if (!index) throw new Error(`Could not create the Pagefind index: ${errors}`)

  const seen = new Set()
  for await (const file of walk(serverDir)) {
    const content = await fs.readFile(file, 'utf8')
    const canonical = content.match(canonicalRe)?.[1]
    if (!canonical) continue

    const url = new URL(canonical).pathname || '/'
    if (seen.has(url)) continue
    seen.add(url)

    const result = await index.addHTMLFile({ url, content })
    if (result.errors.length) {
      throw new Error(`Could not index ${url}: ${result.errors.join(', ')}`)
    }
  }

  if (seen.size === 0) {
    throw new Error(`No pages with a canonical link found in ${serverDir}`)
  }

  await fs.rm(outputPath, { recursive: true, force: true })
  const { errors: writeErrors } = await index.writeFiles({ outputPath })
  if (writeErrors.length) {
    throw new Error(`Could not write the Pagefind index: ${writeErrors}`)
  }

  console.log(
    `Indexed ${seen.size} pages into ${path.relative(docsRoot, outputPath)}`
  )
  await pagefind.close()
}

main().catch(async (error) => {
  console.error(error)
  await pagefind.close()
  process.exit(1)
})
