import { createFileRoute } from '@tanstack/react-router'
import { pageHead, shopFor } from '@/lib/page'
import { ShopifyHtml } from '@/components/ShopifyHtml'
import { Header } from '@/components/content/Header'
import { loadPage } from '@/loaders/content'

export const Route = createFileRoute('/{-$locale}/pages/$handle')({
  loader: opts => loadPage(shopFor(opts), opts.params.handle),
  head: pageHead,
  component: Page,
})

function Page() {
  const { page, body } = Route.useLoaderData()
  return <div className="shop-container pb-30">
    <article className="mx-auto max-w-170">
      <Header title={page.title} className="pb-12" />
      <ShopifyHtml value={body} />
    </article>
  </div>
}
