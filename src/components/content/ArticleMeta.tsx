import { cn } from 'cn'
import { useShop } from '@/hooks/shop'

export type ArticleInfo = { publishedAt: string, authorV2?: { name: string } | null }

export function Published({ date, className }: { date: string, className?: string }) {
  const { locale } = useShop()
  const label = new Intl.DateTimeFormat(locale, { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' }).format(new Date(date))
  return <time dateTime={date} className={className}>{label}</time>
}

export function ArticleMeta({ article, className }: { article: ArticleInfo, className?: string }) {
  return <p className={cn('text-sm text-muted', className)}>
    <Published date={article.publishedAt} />{article.authorV2?.name && ` · ${article.authorV2.name}`}
  </p>
}
