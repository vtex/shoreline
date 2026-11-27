import type { AppProps } from 'next/app'
import { GoogleAnalytics } from '@next/third-parties/google'
import '@vtex/shoreline/themes/sunrise/unlayered'
import '@vtex/shoreline-charts/css/unlayered'
import '../__styles__/shoreline-ai.css'
import '../__styles__/horizon-scope.css'
import './global.css'
import { DocsThemeProvider } from '../components/theme-switch'

export default function MyApp({ Component, pageProps }: AppProps) {
  return (
    <>
      <DocsThemeProvider>
        <Component {...pageProps} />
      </DocsThemeProvider>
      <GoogleAnalytics gaId={process.env.NEXT_PUBLIC_GA_ID || ''} />
    </>
  )
}
