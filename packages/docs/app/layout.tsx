import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import { GoogleAnalytics } from '@next/third-parties/google'
import { Footer, Layout, Navbar } from 'nextra-theme-docs'
import { Head } from 'nextra/components'
import { getPageMap } from 'nextra/page-map'
// layers.css must come first: it sets the order of every cascade layer.
import './layers.css'
import 'nextra-theme-docs/style.css'
import '@vtex/shoreline/themes/sunrise'
import '@vtex/shoreline-charts/css'
import './global.css'

import { Logo } from '../components/logo'
import { MarkdownLinks } from '../components/markdown-links'
import { DocsThemeProvider, ThemeSwitch } from '../components/theme-switch'
import { docsTitle, siteUrl, tagline } from '../utils/site'

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: docsTitle,
    template: `%s - ${docsTitle}`,
  },
  description: tagline,
  applicationName: docsTitle,
  appleWebApp: { title: docsTitle },
  manifest: '/favicon/site.webmanifest',
  icons: {
    icon: [
      { url: '/favicon/favicon-32x32.png', sizes: '32x32', type: 'image/png' },
      { url: '/favicon/favicon-16x16.png', sizes: '16x16', type: 'image/png' },
    ],
    apple: { url: '/favicon/apple-touch-icon.png', sizes: '180x180' },
  },
  openGraph: {
    siteName: docsTitle,
    type: 'website',
    images: '/shoreline-logo.png',
  },
  twitter: { card: 'summary' },
  other: { 'msapplication-TileColor': '#ffffff' },
}

export default async function RootLayout({
  children,
}: {
  children: ReactNode
}) {
  const navbar = (
    <Navbar logo={<Logo />} projectLink="https://github.com/vtex/shoreline">
      <ThemeSwitch />
    </Navbar>
  )

  return (
    <html lang="en" dir="ltr" suppressHydrationWarning>
      <Head />
      <body>
        <DocsThemeProvider>
          <Layout
            navbar={navbar}
            footer={<Footer>{tagline}</Footer>}
            pageMap={await getPageMap()}
            docsRepositoryBase="https://github.com/vtex/shoreline/tree/main/packages/docs"
            sidebar={{ defaultMenuCollapseLevel: 1 }}
            toc={{ float: true, extraContent: <MarkdownLinks /> }}
            darkMode={false}
            nextThemes={{ forcedTheme: 'light' }}
          >
            {children}
          </Layout>
        </DocsThemeProvider>
      </body>
      <GoogleAnalytics gaId={process.env.NEXT_PUBLIC_GA_ID || ''} />
    </html>
  )
}
