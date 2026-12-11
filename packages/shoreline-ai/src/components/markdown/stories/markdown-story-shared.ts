/** Markdown sources shared by the markdown stories, one per element. */

export const heading = `# Heading 1
## Heading 2
### Heading 3
#### Heading 4
##### Heading 5
###### Heading 6`

export const paragraph =
  'Three orders are past their promised delivery date. The carrier confirmed a delay at the regional hub, so the new estimate moves to Thursday.'

export const inline =
  'A line with **bold**, *italic*, ~~deleted~~ and ***bold italic*** text.'

export const link =
  'Read the [delivery policy](https://example.com/policy) or open the [orders page](/orders).'

export const unorderedList = `- Pending payment
- Packed
- Shipped`

export const orderedList = `1. Review the late orders
2. Contact the carrier
3. Notify the customers`

export const taskCheckbox = `- [x] Export the report
- [ ] Review the late orders`

export const table = `| Order | Status | Total |
| :--- | :---: | ---: |
| 1042 | Late | $120.00 |
| 1043 | On time | $89.90 |
| 1044 | Late | $240.50 |`

export const blockquote = `> The carrier asked for two more days.
>
> We will confirm the new date tomorrow.`

export const inlineCode = 'Run `pnpm build` and check the `dist` folder.'

export const codeBlock = `\`\`\`ts
const late = orders.filter((order) => order.status === 'late')

console.log(late.length)
\`\`\``

export const divider = `Before the divider.

---

After the divider.`

/**
 * A file that Storybook serves from `.storybook/public`. A `data:` address
 * would not work: the renderer removes it from `src` as unsafe.
 */
export const imageUri = './markdown-placeholder.svg'

export const image = `![A placeholder landscape](${imageUri})`

export const nestedLists = `- Orders
  - Late
  - On time
- Returns
  1. Approved
  2. Refused
     - Wrong size
     - Damaged`

export const looseList = `- First item, with a paragraph.

- Second item, with a paragraph.

- Third item, with a paragraph.`

export const taskList = `- [x] Export the report
- [ ] Review the late orders
- [ ] Notify the customers`

export const looseTaskList = `- [x] Export the report, with a paragraph.

- [ ] Review the late orders, with a longer paragraph that is long enough to wrap onto a second line in a narrow column.

- [ ] Notify the customers.`

export const taskListWithSublist = `- [ ] Review the late orders, a long item text that wraps onto a second line in a narrow column
  - Check the carrier
  - Check the stock
- [x] Notify the customers`

export const twoColumnTable = `| Status | Total |
| :--- | ---: |
| Late | $120.00 |
| On time | $89.90 |`

export const oneColumnTable = `| Carrier |
| --- |
| Fast Ship |
| Road Co |`

export const wideTable = `| Order | Customer | Status | Carrier | Region | Items | Total | Updated |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1042 | Ana Souza | Late | Fast Ship | South | 3 | $120.00 | 2026-05-20 |
| 1043 | Joao Lima | On time | Road Co | North | 1 | $89.90 | 2026-05-19 |
| 1044 | Maria Reis | Late | Fast Ship | East | 5 | $240.50 | 2026-05-18 |`

export const longUrl =
  'See https://example.com/a/very/long/path/that/keeps/going/and/going/with-no-break-opportunities/at-all/until-it-reaches-the-end-of-the-line?query=value&other=another-value-that-is-long and [a long link label](https://example.com/some/other/very/long/path/with/many/segments/and/a-final-segment-that-is-quite-long).'

export const longCode = `\`\`\`bash
curl --request POST --url https://api.example.com/v1/orders/1042/notifications --header 'content-type: application/json' --data '{"channel":"email","template":"late-order","locale":"en-US"}'
\`\`\``

export const reasoningStep = `Checking each order against its **promised date**.

| Order | Status |
| --- | --- |
| 1042 | **Late** |
| 1043 | On time |

- Late orders: \`1042\`, \`1044\`
- Next: contact the carrier

1. Review the late orders
2. Contact the carrier

- [x] Export the report
- [ ] Review the late orders`

export const fullAnswer = `## Late orders this week

Three orders are **past their promised date**. The carrier confirmed a delay, see the [delivery policy](https://example.com/policy) for the options.

1. Review the late orders
2. Contact the carrier
3. Notify the customers

| Order | Status | Total |
| --- | --- | ---: |
| 1042 | Late | $120.00 |
| 1044 | Late | $240.50 |

> The carrier asked for two more days.

Use \`order.status\` to filter the list.`
