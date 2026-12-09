import { useLayoutEffect } from 'react'
import { ThemeProvider } from '../packages/shoreline/src/components/theme'
import { defaultTheme } from '../packages/shoreline/src/themes/themes'

/**
 * Built theme stylesheets, inlined by Vite so they travel with the preview
 * bundle: no static directory to serve, no restart when a theme is rebuilt,
 * and a visible error when a theme has not been built.
 */
const stylesheets = Object.fromEntries(
  Object.entries(
    import.meta.glob('../packages/shoreline/dist/themes/*/styles.css', {
      query: '?inline',
      import: 'default',
      eager: true,
    })
  ).map(([file, css]) => [file.split('/').slice(-2)[0], css])
)

const styleId = 'sl-theme'

/**
 * Web fonts a theme expects but the preview does not ship. Horizon is drawn
 * in Inter, as in the component gallery; without it the text falls back to
 * the system font, which is narrower at 14px and above. Sunrise lists Inter
 * too, but its stories are kept as they are.
 */
const fontId = 'sl-theme-font'
const fonts = {
  horizon:
    'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&display=swap',
}

function applyFont(theme) {
  const href = fonts[theme]
  let link = document.getElementById(fontId)

  if (!href) {
    link?.remove()

    return
  }

  if (!link) {
    link = document.createElement('link')
    link.id = fontId
    link.rel = 'stylesheet'
    document.head.appendChild(link)
  }

  if (link.getAttribute('href') !== href) {
    link.setAttribute('href', href)
  }
}

/**
 * Applies a theme to the preview document: exposes the selection as
 * `data-sl-theme` on the document element and writes the theme stylesheet
 * into a single `<style id="sl-theme">`, so switching replaces the whole
 * theme instead of stacking two of them.
 */
export function applyTheme(theme) {
  const css = stylesheets[theme]

  if (css === undefined) {
    throw new Error(
      `Theme "${theme}" has no built stylesheet. Run "pnpm --filter @vtex/shoreline build:css" (pnpm dev:storybook runs it) and reload.`
    )
  }

  document.documentElement.dataset.slTheme = theme
  applyFont(theme)

  let style = document.getElementById(styleId)

  if (!style) {
    style = document.createElement('style')
    style.id = styleId
    document.head.appendChild(style)
  }

  if (style.textContent !== css) {
    style.textContent = css
  }
}

export function themeDecorator(storyFn, context) {
  const theme = context.globals.theme ?? defaultTheme

  // A layout effect runs before the passive effects of the children, so the
  // theme CSS is in place when ThemeProvider checks it against its prop.
  useLayoutEffect(() => {
    applyTheme(theme)
  }, [theme])

  return (
    <div
      style={{
        padding: '1rem',
      }}
    >
      <ThemeProvider theme={theme}>{storyFn()}</ThemeProvider>
    </div>
  )
}
