import { createFileRoute, Link } from '@tanstack/react-router'
import { cn } from 'cn'
import { ArrowRight } from 'lucide-react'
import { useShop } from '@/hooks/shop'
import { pageHead } from '@/lib/page'
import { Header } from '@/components/content/Header'
import { loadBlogs } from '@/loaders/content'

export const Route = createFileRoute('/{-$locale}/blogs/')({
  loader: ({ context }) => loadBlogs(context.locale),
  head: pageHead,
  component: Blogs,
})

function Blogs() {
  const { blogs } = Route.useLoaderData()
  const { t } = useShop()
  return <div className="shop-container pb-30">
    <Header title={t('blogs.title')} description={t('blogs.description')} />
    {blogs.length ? <ul className="mx-auto grid max-w-170 gap-3">
      {blogs.map(blog => <li key={blog.id}>
        <Link to="/{-$locale}/blogs/$blogHandle" params={{ blogHandle: blog.handle }} className={cn(
          'group flex items-center justify-between gap-6 rounded-lg bg-elevated px-8 py-7',
          'transition-colors duration-250 hover:bg-accented'
        )}>
          <div className="min-w-0">
            <h2 className="text-2xl/[1.3] font-medium text-highlighted">{blog.title}</h2>
            <p className="mt-1 text-[15px] text-muted">{t(blog.articles.pageInfo.hasNextPage ? 'blogs.articlesMore' : 'blogs.articles', { count: blog.articles.nodes.length })}</p>
          </div>
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-default">
            <ArrowRight className="size-4 transition-transform duration-250 group-hover:translate-x-0.5"/>
          </span>
        </Link>
      </li>)}
    </ul> : <p className="py-16 text-center text-[15px] text-muted">{t('blogs.empty')}</p>}
  </div>
}
