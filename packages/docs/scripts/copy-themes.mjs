// Copies the Horizon stylesheet to `public/themes/` so the docs theme switch
// can load it on demand. Sunrise stays bundled through `pages/_app.tsx`.
import { copyFileSync, mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const require = createRequire(import.meta.url)
const docsRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..'
)
const outDir = path.join(docsRoot, 'public/themes')

mkdirSync(outDir, { recursive: true })

const source = require.resolve('@vtex/shoreline/themes/horizon/unlayered')
const target = path.join(outDir, 'horizon.css')

copyFileSync(source, target)
console.log(
  `Copied ${path.relative(docsRoot, source)} -> ${path.relative(docsRoot, target)}`
)
