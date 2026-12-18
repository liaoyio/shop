import { shopName } from '@/lib/config'

const documents: [string, string, string][] = [
  ['/sitemap.md', 'getSitemapMarkdown', 'text/markdown'],
  ['/sitemap.xml', 'getSitemapXml', 'application/xml'],
  ['/llms.txt', 'getLlmsTxt', 'text/plain'],
  ['/llms-full.txt', 'getLlmsFullTxt', 'text/plain'],
  ['/.well-known/api-catalog', 'getApiCatalog', 'application/linkset+json']
]
const pages = [
  '/', '/search', '/products/{segment}', '/collections/{segment}', '/pages/{segment}',
  '/policies/{segment}', '/blogs', '/blogs/{segment}', '/blogs/{segment}/{segment2}'
]
function get(path: string, operationId: string, ...types: string[]) {
  const parameters = Array.from(path.matchAll(/\{(\w+)\}/g), ([, name]) => ({ name, in: 'path', required: true, schema: { type: 'string' } }))
  if (path.includes('/search')) parameters.push({ name: 'q', in: 'query', required: false, schema: { type: 'string' } })
  const content = Object.fromEntries(types.map(type => [type, { schema: { type: type.endsWith('+json') ? 'object' : 'string' } }]))
  return {
    get: {
      tags: [documents.some(([key]) => key === path) ? 'Discovery' : 'Documentation'],
      operationId, parameters, summary: 'Read ' + path,
      responses: {
        200: { description: 'Storefront document', content },
        ...(types.includes('text/html') ? { 307: { description: 'Follow the Location header for Markdown.' } } : {}),
        404: { description: 'Not found' }
      }
    }
  }
}

export function openApi(siteUrl: string) {
  const pagePaths: Record<string, unknown> = {}
  for (const [path, id, type] of documents) pagePaths[path] = get(path, id, type)
  for (const path of pages) {
    const name = path.replace(/\/(\w)/g, (_, char) => char.toUpperCase()).replace(/[^a-zA-Z0-9]/g, '') || 'Homepage'
    const twin = (path === '/' ? '/index' : path) + '.md'
    pagePaths[path] = get(path, 'get' + name, 'text/html', 'text/markdown')
    pagePaths[twin] = get(twin, 'get' + name + 'Markdown', 'text/markdown')
    pagePaths['/raw' + twin] = get('/raw' + twin, 'getRaw' + name, 'text/markdown')
  }
  const paths = {
    '/api/ucp/mcp': {
      post: {
        tags: ['Commerce'],
        operationId: 'callUcpMcpServer',
        summary: 'Universal Commerce Protocol (UCP) MCP endpoint',
        description: 'Shopify\'s MCP server for the catalog, carts and checkout, speaking JSON-RPC 2.0. Call `tools/list` for every tool and its schema. Each call needs `params.arguments.meta.ucp-agent.profile`, the URL of your agent\'s own UCP profile.',
        externalDocs: { description: 'UCP profile of the store', url: `${siteUrl}/.well-known/ucp` },
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/JsonRpcRequest' },
              example: { jsonrpc: '2.0', id: 1, method: 'tools/list', params: { arguments: { meta: { 'ucp-agent': { profile: 'https://agent.example.com/.well-known/ucp' } } } } }
            }
          }
        },
        responses: {
          200: {
            description: 'JSON-RPC 2.0 response. A request Shopify can\'t authenticate, negotiate or route answers with a top-level `error`. A tool that ran returns its outcome in `result.structuredContent`, so check its `ucp.status` and `messages`, like `item_unavailable`, rather than `isError` alone.',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/JsonRpcResponse' } } }
          },
          400: {
            description: 'The body isn\'t a JSON-RPC request.',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/JsonRpcResponse' } } }
          },
          422: {
            description: 'A call acting for a buyer, with a bearer token, is missing a valid `Shopify-Buyer-IP` header.',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/JsonRpcResponse' } } }
          },
          429: {
            description: 'Rate limited. Retry after the number of seconds in `Retry-After`.',
            headers: { 'Retry-After': { schema: { type: 'integer' } } },
            content: { 'application/json': { schema: { $ref: '#/components/schemas/JsonRpcResponse' } } }
          }
        }
      }
    }
  }

  return {
    openapi: '3.1.0',
    info: {
      title: shopName,
      version: '1.0.0',
      description: 'A Shopify storefront built with TanStack Start. Read products, collections, pages and policies as markdown, and buy for a shopper through the UCP endpoint. Prices and availability follow the market in the URL: prefix a path with a market, like `/de-de/products/sweatpants.md` for prices in euros.'
    },
    servers: [{ url: siteUrl }],
    tags: [{ name: 'Discovery' }, { name: 'Documentation' }, { name: 'Commerce', description: 'Catalog, carts and checkout through Shopify\'s Universal Commerce Protocol.' }],
    paths: { ...pagePaths, ...paths },
    components: {
      schemas: {
        JsonRpcRequest: {
          type: 'object',
          properties: {
            jsonrpc: { const: '2.0' },
            id: { type: ['string', 'integer'] },
            method: { type: 'string', examples: ['tools/list', 'tools/call'] },
            params: { type: 'object' }
          },
          required: ['jsonrpc', 'method']
        },
        JsonRpcResponse: {
          type: 'object',
          properties: {
            jsonrpc: { const: '2.0' },
            id: { type: ['string', 'integer', 'null'] },
            result: { type: 'object' },
            error: {
              type: 'object',
              properties: {
                code: { type: 'integer', description: 'JSON-RPC error code, like `-32600` for an invalid request or `-32601` for an unknown method.' },
                message: { type: 'string' },
                data: { description: 'Details about the error, like what to fix.' }
              },
              required: ['code', 'message']
            }
          },
          required: ['jsonrpc', 'id']
        }
      }
    }
  }
}
