import { MarkdownDocument } from '@comark/react/components/MarkdownDocument'
import { Hydrate } from '@tanstack/react-start'
import { interaction } from '@tanstack/react-start/hydration'
import { cn } from 'cn'
import type { NodeTransform } from 'comark'
import { contentImage } from '@/components/content/image'
import { useShop } from '@/hooks/shop'
import type { queryHtml } from '@/lib/shopify/functions'

const transforms: NodeTransform[] = [({ tag }) => tag === 'h1' ? { tag: 'h2' } : undefined, contentImage]

type ShopifyHtmlProps = { value: Awaited<ReturnType<typeof queryHtml>>, className?: string }

export function ShopifyHtml({ value, className }: ShopifyHtmlProps) {
  const { pathname } = useShop()
  if (!value?.nodes.length) return null
  // 开发模式下 React 重放渲染时会触发 Hydrate 的 use() 警告，直接渲染正文。
  if (import.meta.env.DEV) return <ArticleText value={value} className={className} />
  return <Hydrate key={pathname} when={interaction()}>
    <ArticleText value={value} className={className} />
  </Hydrate>
}

function ArticleText({ value, className }: ShopifyHtmlProps) {
  return <MarkdownDocument transformNode={transforms} value={value} className={cn(
    'text-[17px]/[1.7] text-toned text-pretty *:first:mt-0 *:last:mb-0 [&_p]:mb-6',
    '[&_h2]:mt-14 [&_h2]:mb-4 [&_h2]:text-2xl/[1.3]',
    '[&_h2]:font-medium [&_h2]:text-highlighted [&_h2]:text-balance',
    '[&_h3]:mt-10 [&_h3]:mb-3 [&_h3]:text-xl/[1.35]',
    '[&_h3]:font-medium [&_h3]:text-highlighted [&_h3]:text-balance',
    '[&_h4]:mt-8 [&_h4]:mb-2 [&_h4]:text-lg',
    '[&_h4]:font-medium [&_h4]:text-highlighted',
    '[&_ul]:mb-6 [&_ul]:list-disc [&_ul]:ps-5.5 [&_ul]:marker:text-dimmed',
    '[&_ol]:mb-6 [&_ol]:list-decimal [&_ol]:ps-5.5 [&_li]:mb-3 [&_li]:ps-1.5',
    '[&_strong]:font-medium [&_strong]:text-highlighted',
    '[&_a]:text-highlighted [&_a]:underline [&_a]:underline-offset-4',
    '[&_code]:rounded-sm [&_code]:bg-elevated [&_code]:px-1.5 [&_code]:py-0.5',
    '[&_code]:text-[0.85em] [&_pre]:overflow-auto [&_img]:rounded-lg',
    '[&_table]:block [&_table]:overflow-auto',
    '[&_th]:font-medium [&_th]:text-highlighted',
    className
  )}/>
}
