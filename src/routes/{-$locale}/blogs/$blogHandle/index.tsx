import { createFileRoute, Link, linkOptions } from '@tanstack/react-router'
import { cn } from 'cn'
import { ArrowRight } from 'lucide-react'
import { useShop } from '@/hooks/shop'
import { usePages } from '@/components/Pagination'
import { pageHead } from '@/lib/page'
import { Header } from '@/components/content/Header'
import { ArticleMeta } from '@/components/content/ArticleMeta'
import { loadBlog } from '@/loaders/content'

export const Route = createFileRoute('/{-$locale}/blogs/$blogHandle/')({
  loaderDeps: ({ search }) => search,
  loader: ({ context, params, location }) => loadBlog(context.locale, params.blogHandle, location.searchStr),
  head: pageHead,
  component: Blog,
})

function Blog() {
  const { blog, blogHandle, dataSearch } = Route.useLoaderData()
  const { t } = useShop()
  const page = usePages({ ...blog.articles, dataSearch, pathname: '/blogs/' + blogHandle }, true)
  const count = !page.pageInfo.hasNextPage && !page.pageInfo.hasPreviousPage ? t('blogs.articles', { count: page.nodes.length }) : undefined
  return <div className="shop-container pb-30">
    <Header title={blog.title} description={count ?? blog.seo?.description} blog={blog.title} />
    <div className="mx-auto max-w-170">
      {page.before}
      {page.nodes.length ? <div ref={page.list} className="border-b border-default transition-opacity aria-busy:opacity-50" aria-busy={page.pending}>
        {page.nodes.map(article => {
          const link = linkOptions({
            to: '/{-$locale}/blogs/$blogHandle/$articleHandle',
            params: { blogHandle, articleHandle: article.handle },
          })
          return <article key={article.id} className="border-t border-default py-10">
            <ArticleMeta article={article} />
            <h2 className="mt-2.5 text-[28px]/[1.25] font-medium text-highlighted text-balance">
              <Link className="link-hover transition-colors hover:text-toned" {...link}>{article.title}</Link>
            </h2>
            {article.excerpt && <p className="mt-3 text-[17px]/[1.7] text-toned text-pretty">{article.excerpt}</p>}
            <Link {...link} aria-label={t('blogs.readLabel', { title: article.title })} className={cn(
              'mt-5 inline-flex h-9 items-center gap-2 rounded-md bg-elevated px-4',
              'text-sm font-medium text-highlighted transition-colors hover:bg-inverted/8'
            )}>
              {t('blogs.read')}<ArrowRight className="size-4" />
            </Link>
          </article>
        })}
      </div> : <p className="py-16 text-center text-[15px] text-muted">{t('blogs.noArticles')}</p>}
      {page.after}
    </div>
  </div>
}
