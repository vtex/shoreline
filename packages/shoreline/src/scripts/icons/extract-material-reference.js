// Extracts the Material icon reference snapshot (src/icons/material/reference.json).
//
// How to run: open the Horizon icons reference page, paste this expression into the
// devtools console (or an Orca `eval`), and save the printed JSON to
// `src/icons/material/reference.json` (keys sorted; keep only the fields
// `symbol`, `kind`, `group`, `paths` per entry).
//
// Output shape: Record<Name, { symbol, kind: 'base' | 'small' | 'fill',
// group: 'shoreline' | 'ai-workspace', paths: string[] }>, keyed by name without `Icon`.
//
// Quirk: a non-icon "Button" label also matches the label regex; entries without an
// <svg data-sl-symbol> are skipped, which filters it out.
;(() => {
  const s = document.querySelector('#horizon-icons-lib')
  const out = {}
  let group = null
  const walker = document.createTreeWalker(s, NodeFilter.SHOW_ELEMENT)
  for (let el = walker.nextNode(); el; el = walker.nextNode()) {
    if (el.closest('svg') || el.children.length) continue
    const n = el.textContent.trim()
    if (n === 'Shoreline') {
      group = 'shoreline'
      continue
    }
    if (n === 'AI Workspace') {
      group = 'ai-workspace'
      continue
    }
    if (!group || !/^[A-Z][A-Za-z]*$/.test(n) || out[n]) continue
    let c = el
    for (let i = 0; i < 4 && c; i++) {
      c = c.parentElement
      const v = c?.querySelector('svg[data-sl-symbol]')
      if (v) {
        const a = [...v.attributes].map((x) => x.name)
        out[n] = {
          symbol: v.getAttribute('data-sl-symbol'),
          kind: a.includes('data-sl-icon-small')
            ? 'small'
            : a.includes('data-sl-icon-fill')
              ? 'fill'
              : 'base',
          group,
          paths: [...v.querySelectorAll('path')].map((p) =>
            p.getAttribute('d')
          ),
        }
        break
      }
    }
  }
  return JSON.stringify(
    Object.fromEntries(
      Object.keys(out)
        .sort()
        .map((k) => [k, out[k]])
    ),
    null,
    2
  )
})()
