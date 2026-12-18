export function guide(siteUrl: string) {
  const sections = [{
      title: 'When to use',
      description: [
        'Use this store to find products, compare their options, prices and stock, read its shipping, refund and privacy policies, and buy for a shopper.',
        'The home page, search results and every product, collection, page, policy and article are available as markdown with `Accept: text/markdown` or `.md` at the end of the URL, like `/index.md` and `/search.md?q=hoodie`.',
        'Prices and availability follow the market in the URL, like `/de-de/products/sweatpants.md` in euros for a store that sells in Germany.'
      ].join(' ')
    }, {
      title: 'Buy for a shopper',
      description: [
        `Carts and checkout go through Shopify's Universal Commerce Protocol (UCP), an MCP server at \`POST ${siteUrl ?? ''}/api/ucp/mcp\` that takes JSON-RPC. Call \`tools/list\` for every tool and its schema, and read the [UCP profile](${siteUrl ?? ''}/.well-known/ucp) for the versions and capabilities the store supports.`,
        'Each call needs `params.arguments.meta.ucp-agent.profile`, the URL of your agent\'s own UCP profile, which Shopify fetches. A tool is only offered when that profile declares its capability, like `dev.ucp.shopping.cart` for carts or `dev.ucp.common.ask` for `ask_business`.',
        [
          '1. Find products with `search_catalog`, the shopper\'s words in `catalog.query` and their `address_country` and `currency` in `catalog.context`. Each product has its `handle`, so `/products/<handle>.md` is its page here, and its variants with their ID, price and availability. `get_product` narrows a product to the variant matching the options the shopper picked.',
          '2. Create a cart with `create_cart`, a variant ID in `item.id` and a `quantity` for each of `cart.line_items`. Change it with `update_cart`.',
          '3. Create a checkout with `create_checkout`, the cart\'s `id` in `checkout.cart_id` and the same `line_items`. It stays `incomplete` and lists what it still needs in `messages`, like an email and a shipping address. Send them with `update_checkout` in `buyer.email` and `fulfillment.methods[].destinations`. The shipping options come back in `fulfillment.methods[].groups[].options`, the chosen one in `selected_option_id`. The checkout is `ready_for_complete` once nothing is missing.',
          '4. Hand the shopper the checkout\'s `continue_url` to review the order and pay on Shopify. Only call `complete_checkout` when the UCP profile lists a payment handler your agent supports, and after the shopper has approved the payment.',
          '5. Ask anything the pages don\'t answer, like shipping times or how to return an item, with `ask_business` and the question in `ask.query`.'
        ].join('\n'),
        'Prices in UCP responses are integers in the currency\'s minor units, so `{ "amount": 9000, "currency": "USD" }` is $90.00.'
      ].join('\n\n')
    }]
  return sections.map(entry => '## ' + entry.title + '\n\n' + entry.description).join('\n\n')
}
