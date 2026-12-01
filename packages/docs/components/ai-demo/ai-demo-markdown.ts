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
