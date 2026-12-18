/** Markdown source for the AIMarkdown example. */
export const demoMarkdown = `## Late orders this week

Three orders are **past their promised date**. See the [delivery policy](https://example.com/policy) for the options.

1. Review the late orders
2. Contact the carrier
3. Notify the customers

| Order | Status | Total |
| --- | --- | ---: |
| 1042 | Late | $120.00 |
| 1044 | Late | $240.50 |

> The carrier asked for two more days.

Use \`order.status\` to filter the list.

\`\`\`ts
const late = orders.filter((order) => order.status === 'late')
\`\`\``

/** Markdown source for the inline code example. */
export const demoInlineCode = 'Use `order.status` to filter the list.'

/** Markdown source for the code block example. */
export const demoCodeBlock = `\`\`\`ts
const late = orders.filter((order) => order.status === 'late')

console.log(late.length)
\`\`\``

/** Markdown source for the image example: a file from the public folder. */
export const demoImage =
  '![Late orders per day](/assets/markdown-placeholder.svg)'
