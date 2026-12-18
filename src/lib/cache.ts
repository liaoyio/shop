// 商品价格和库存变化频繁。浏览器每次重新验证，Cloudflare 在后台刷新过期副本。
export const catalogHeaders = () => ({
  'Cache-Control': 'public, max-age=0',
  'Cloudflare-CDN-Cache-Control': 'public, max-age=60, stale-while-revalidate=300, stale-if-error=0'
})
