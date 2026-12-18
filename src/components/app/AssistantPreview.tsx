import { useEffect, useState } from 'react'
import { useCart } from '@/hooks/cart'
import { useShop } from '@/hooks/shop'

type Product = { title: string, handle: string }
type Reply = { products?: Product[], policy?: string, failed?: boolean }

// 预览只使用当前商店的只读数据，不请求模型，也不代替访客执行操作。
export function AssistantPreview({ text }: { text: string }) {
  const { path, t, language, country } = useShop()
  const lines = useCart(state => state.data.lines.nodes)
  const [reply, setReply] = useState<Reply>()
  const cart = text === t('assistant.suggestions.cart')
  const returns = text === t('assistant.suggestions.returns')
  const query = text === t('assistant.suggestions.search') ? 'green hoodie' : text
  const url = returns
    ? '/api/shopify-html?' + new URLSearchParams({ type: 'policy', handle: 'refund-policy', language, country })
    : path('/api/predictive-search') + '?' + new URLSearchParams({ q: query })

  useEffect(() => {
    if (cart) return
    const controller = new AbortController()
    fetch(url, { signal: controller.signal }).then(async response => {
      if (!response.ok) throw Error('Store unavailable')
      if (returns) {
        const { nodes } = await response.json() as { nodes: unknown[][] }
        const paragraph = nodes.find(node => node[0] === 'p')
        setReply({ policy: paragraph?.slice(2).filter(item => typeof item === 'string').join(' ') })
      } else {
        const { items } = await response.json() as { items: { products: Product[] } }
        setReply({ products: items.products })
      }
    }).catch(() => { if (!controller.signal.aborted) setReply({ failed: true }) })
    return () => controller.abort()
  }, [cart, returns, url])

  if (cart) return <div>
    {lines.length ? lines.map(line => <p key={line.id}>{line.quantity} × {line.merchandise.product.title}</p>) : <p>{t('cart.empty')}</p>}
    <a className="underline" href={path('/cart')}>{t('cart.view')}</a>
  </div>
  if (!reply) return <p role="status">{t('assistant.thinking')}</p>
  if (returns) return <div>
    {reply.policy && <p>{reply.policy}</p>}
    <a className="underline" href={path('/policies/refund-policy')}>{t('assistant.refundPolicy')}</a>
  </div>
  return <div className="flex flex-col gap-1">
    {reply.failed && <p role="alert">{t('search.error')}</p>}
    {reply.products?.map(product => <a key={product.handle} className="underline" href={path('/products/' + encodeURIComponent(product.handle))}>{product.title}</a>)}
    <a className="underline" href={path('/search') + '?' + new URLSearchParams({ q: query })}>{t('search.all', { term: query })}</a>
  </div>
}
