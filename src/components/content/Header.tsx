import { Link } from '@tanstack/react-router'
import { cn } from 'cn'
import { Slash } from 'lucide-react'
import { useShop } from '@/hooks/shop'
import { ArticleMeta, type ArticleInfo } from './ArticleMeta'

interface HeaderProps {
  title: string
  description?: string
  blog?: string
  blogHandle?: string
  article?: ArticleInfo
  className?: string
}

export function Header({ title, description, blog, blogHandle, article, className = 'pb-10' }: HeaderProps) {
  const { t } = useShop()
  return <header className={cn('text-center', blog ? 'pt-12' : 'pt-14', className)}>
    {blog && <nav aria-label="breadcrumb" className={cn(
      'mx-auto flex w-fit items-center justify-center gap-1.5 text-[13px] text-muted',
      article ? 'mb-4' : 'mb-3.5'
    )}>
      <Link className="hover:text-highlighted" to="/{-$locale}/blogs">{t('breadcrumb.blogs')}</Link>
      <Slash aria-hidden className="size-3" />
      {blogHandle
        ? <Link className="hover:text-highlighted" to="/{-$locale}/blogs/$blogHandle" params={{ blogHandle }}>{blog}</Link>
        : <span aria-current="page">{blog}</span>}
    </nav>}
    <h1 className={cn(
      'text-[32px]/[1.15] font-medium text-highlighted text-balance',
      'sm:text-[40px]/[1.15]'
    )}>{title}</h1>
    {description && <p className={cn(
      'mx-auto text-muted',
      article ? 'mt-4 max-w-140 text-[19px]/[1.55] text-pretty' : 'mt-3 max-w-130 text-[15px]/[1.6]'
    )}>{description}</p>}
    {article?.publishedAt && <ArticleMeta article={article} className="mt-5" />}
  </header>
}
