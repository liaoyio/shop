import { createFileRoute, Link } from '@tanstack/react-router'
import { cn } from 'cn'
import { ArrowRight } from 'lucide-react'
import { useShop } from '@/hooks/shop'
import { ShopImage } from '@/components/product/Image'
import { pageHead, shopFor } from '@/lib/page'
import { ShopifyHtml } from '@/components/ShopifyHtml'
import { Header } from '@/components/content/Header'
import { Published } from '@/components/content/ArticleMeta'
import { loadArticle } from '@/loaders/content'

export const Route = createFileRoute('/{-$locale}/blogs/$blogHandle/$articleHandle')({
  loader: opts => loadArticle(shopFor(opts), opts.params.blogHandle, opts.params.articleHandle),
  head: pageHead,
  component: Article,
})

function Article() {
  const { article, more, blogHandle, blogTitle, body } = Route.useLoaderData()
  const { t } = useShop()
  return <div className="shop-container pb-30">
    <article className="mx-auto max-w-170">
      <Header title={article.title} description={article.excerpt} article={article} blog={blogTitle} blogHandle={blogHandle} className="border-b border-default pb-12" />
      {article.image && <ShopImage image={article.image} sizes="min(680px, 100vw - 48px)" maxWidth={2040}
        fetchPriority="high" className="mt-10 aspect-video w-full rounded-lg bg-elevated object-cover" />}
      <ShopifyHtml value={body} className="pt-10" />
    </article>
    {!!more.length && <section aria-labelledby="more-articles" className="mx-auto mt-24 max-w-170">
      <div className="mb-5 flex items-baseline justify-between gap-4">
        <h2 id="more-articles" className="text-xl font-medium text-highlighted">{t('article.more', { blog: blogTitle })}</h2>
        <Link to="/{-$locale}/blogs/$blogHandle" params={{ blogHandle }} className={cn(
          'link-hover shrink-0 text-sm font-medium text-muted',
          'transition-colors hover:text-toned'
        )}>{t('article.viewAll')}</Link>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {more.map(item => <Link
          key={item.id}
          to="/{-$locale}/blogs/$blogHandle/$articleHandle"
          params={{ blogHandle, articleHandle: item.handle }}
          className={cn(
            'group flex flex-col rounded-lg bg-elevated p-6',
            'transition-colors duration-250 hover:bg-accented'
          )}
        >
          <Published date={item.publishedAt} className="mb-2 text-[13px]/6 text-muted" />
          <h3 className="text-[17px]/[1.35] font-medium text-highlighted text-pretty">{item.title}</h3>
          {item.excerpt && <p className="mt-2 line-clamp-3 text-sm/[1.6] text-muted text-pretty">{item.excerpt}</p>}
          <span className="mt-auto flex items-center gap-1.5 pt-5 text-sm font-medium text-highlighted">
            {t('blogs.read')}<ArrowRight className="size-4 transition-transform duration-250 group-hover:translate-x-0.5"/>
          </span>
        </Link>)}
      </div>
    </section>}
  </div>
}
