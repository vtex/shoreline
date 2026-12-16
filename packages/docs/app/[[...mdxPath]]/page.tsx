import type { Metadata } from 'next'
import { generateStaticParamsFor, importPage } from 'nextra/pages'
import { useMDXComponents as getMDXComponents } from '../../mdx-components'
import { getMarkdownPath } from '../../components/markdown-links/markdown-path'
import { docsTitle } from '../../utils/site'

interface PageProps {
  params: Promise<{ mdxPath?: string[] }>
}

export const generateStaticParams = generateStaticParamsFor('mdxPath')

export async function generateMetadata(props: PageProps): Promise<Metadata> {
  const params = await props.params
  const { metadata } = await importPage(params.mdxPath)
  const route = `/${(params.mdxPath ?? []).join('/')}`
  const markdownPath = getMarkdownPath(route)
  const title = typeof metadata.title === 'string' ? metadata.title : docsTitle

  return {
    ...metadata,
    // The home page title already starts with "Shoreline": skip the template.
    title: title.startsWith(docsTitle) ? { absolute: title } : title,
    alternates: {
      canonical: route,
      types: {
        // Machine-readable copies for LLMs and agents (scripts/build-llms.mjs)
        ...(markdownPath ? { 'text/markdown': markdownPath } : {}),
        'text/plain': [{ url: '/llms.txt', title: 'LLM index' }],
      },
    },
    openGraph: {
      siteName: docsTitle,
      type: 'website',
      images: '/shoreline-logo.png',
      url: route,
      title: title.startsWith(docsTitle) ? title : `${title} - ${docsTitle}`,
      description: metadata.description ?? undefined,
    },
  }
}

const Wrapper = getMDXComponents().wrapper

export default async function Page(props: PageProps) {
  const params = await props.params
  const {
    default: MDXContent,
    toc,
    metadata,
    sourceCode,
  } = await importPage(params.mdxPath)

  return (
    <Wrapper toc={toc} metadata={metadata} sourceCode={sourceCode}>
      <MDXContent {...props} params={params} />
    </Wrapper>
  )
}
