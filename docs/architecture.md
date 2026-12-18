# Shopify 请求与会话架构

服务端业务函数可以直接导入 `storefront` 或 `customer`。调用时，模块会从当前请求中取出对应的客户端。业务函数只需接收商品标识、筛选条件、目标市场等参数。

## 文件放在哪里

[项目配置](../tsconfig.json)只定义了一个路径别名，`@/` 指向 `src/`。跨目录导入源码时用 `@/`，同目录内用 `./`。

- [`src/i18n`](../src/i18n) 负责加载词典和创建翻译函数。新增语言时，把 JSON 词典放进 [`locales/`](../src/i18n/locales) 即可。
- [`src/graphql`](../src/graphql) 按资源存放查询、变更和片段。Hydrogen 用[购物车片段](../src/graphql/cart.ts)读取折扣，用[预测搜索片段](../src/graphql/search.ts)读取集合的竖版封面。
- [`src/lib/shopify`](../src/lib/shopify) 提供页面和组件使用的客户端、Server Functions 以及页面和服务端共用的[政策处理函数](../src/lib/shopify/policy.ts)。
- [`src/server/shopify`](../src/server/shopify) 按请求创建 Shopify 客户端，处理市场选择、账户会话、GraphQL 操作校验、富文本和 Hydrogen 兼容路由。
- [`src/server/seo-geo`](../src/server/seo-geo) 生成站点地图、Markdown、OpenAPI 和 API 目录。对应的 HTTP 入口在 [`src/routes/(seo-geo)`](../src/routes/%28seo-geo%29)。

请求上下文、中间件和响应缓存由 [`src/server`](../src/server) 下的公共模块处理。该目录内的文件直接使用 `.ts` 后缀，例如 `shopify/storefront.ts`。

[`vite.config.ts`](../vite.config.ts) 通过 TanStack Start 的[导入保护](https://tanstack.com/start/latest/docs/framework/react/guide/import-protection)限制浏览器访问 `src/server/**`。如果客户端运行时代码引用了这个目录的模块，生产构建会失败。自定义 `client.files` 会覆盖默认文件匹配规则，因此配置中也保留了 `**/*.server.*`，保护其他目录下按框架约定命名的文件。

## 从哪里导入

| 调用位置 | Storefront | Customer |
| --- | --- | --- |
| 独立的 `createServerFn` 处理函数、Server Route、服务端工具 | [`@/server/shopify/storefront`](../src/server/shopify/storefront.ts) | [`@/server/shopify/customer`](../src/server/shopify/customer.ts) |
| 页面加载函数、React 组件和浏览器事件 | [`@/lib/shopify/storefront`](../src/lib/shopify/storefront.ts) | [`@/lib/shopify/customer`](../src/lib/shopify/customer.ts) |
| 全局请求中间件 | `context.storefront` | `context.customer` |

页面加载函数在首次渲染时可能运行在服务端，站内跳转时也会在浏览器执行。两种情况都从 `@/lib/shopify` 下的对应模块导入客户端，指定目标市场，通过 [Server Functions](../src/lib/shopify/functions.ts) 查询数据。

### 独立的 Server Function

```ts
import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { HOME_QUERY } from '@/graphql/home'
import { storefront } from '@/server/shopify/storefront'

export const getHome = createServerFn({ method: 'POST' })
  .validator(z.string())
  .handler(({ data: locale }) =>
    storefront.query(HOME_QUERY, { locale, cache: 'short' })
  )
```

服务端可以把查询放进普通函数。比如下面的函数只接收目标市场，登录凭据由 [Customer 客户端](../src/server/shopify/customer.ts) 从当前会话读取。

```ts
import { FetchAccountProfile } from '@/graphql/customer'
import { customer } from '@/server/shopify/customer'

export async function getProfile(locale: string) {
  const { data, errors } = await customer.query(FetchAccountProfile, { locale })
  if (!data || errors?.length) throw new Error('Unable to load profile')
  return data.customer
}
```

在服务端使用代码中确定的 GraphQL 文档。若让浏览器选择操作，使用现有的 [`runQuery`](../src/server/shopify/operations.ts)。它会对照 [`src/graphql/`](../src/graphql) 中的完整文档，分别校验 Storefront 查询和 [Customer 操作](../src/graphql/customer.ts)。新建 Server Function 时，不要把用户提交的任意 GraphQL 字符串直接传给服务端客户端。

### 页面和组件

```ts
import { HOME_QUERY } from '@/graphql/home'
import { storefront } from '@/lib/shopify/storefront'
import { customer } from '@/lib/shopify/customer'

const products = await storefront.query(HOME_QUERY, { locale, cache: 'short' })
const session = await customer.session(locale)
```

上面两行调用应写在加载函数或事件回调里。市场取自目标路由的 `context.locale` 或当前组件的 `useShop().locale`。实际用法见[首页](../src/loaders/catalog.ts)、[商品页](../src/loaders/product.ts)和[账户表单](../src/components/account/Form.tsx)。[页面数据](../src/lib/shop.ts)只提供翻译、链接、菜单和页面地址等信息，不携带服务端客户端或凭据。

## 一次请求的生命周期

```mermaid
flowchart TD
  A[Worker 收到请求] --> B{是否允许共享缓存}
  B -->|允许| C{移除 Cookie 后查询边缘缓存}
  B -->|不允许| D[保留原始请求]
  C -->|命中当前版本| L[返回公开响应]
  C -->|未命中| E[创建本次请求的 Storefront 和 Customer 服务]
  D --> E
  E --> F[handler.fetch 注入请求上下文]
  F --> G[全局请求中间件]
  G --> H[Markdown 与 Hydrogen 兼容路径]
  G --> I[Server Route、Server Function 或 SSR]
  H --> J[提交会话并合并 Shopify 响应头]
  I --> J
  J --> K[根据状态码及最终响应头决定缓存]
```

1. 需要渲染时，[Worker 入口](../src/server.ts) 调用 [`createRequestContext`](../src/server/context.ts)，通过 `handler.fetch(request, { context })` 注册服务。SDK 客户端和账户会话等到首次使用时才创建。
2. [全局中间件](../src/start.ts) 直接使用参数里的 `context`。此时 Start 还没建立全局中间件执行后的上下文。[Markdown 目录](../src/server/seo-geo/catalog.ts) 因此在创建时绑定一次 Storefront，后续查询只接收市场和业务参数。Server Function 会跳过页面协商，仍有请求上下文和跨站请求检查。
3. 全局中间件执行后，服务端模块通过 [`getRequestContext()`](../src/server/request.ts) 读取 `getGlobalStartContext()`。函数中间件也可以直接读取 `context.storefront` 和 `context.customer`。不要在模块初始化时读取请求，或把绑定过市场的客户端存入模块变量。
4. [`finish`](../src/server/http.ts) 统一提交变更过的会话，再按最终状态码应用各市场的 Shopify 响应头。私有请求、非 200 响应、写入 Cookie 或标记为 `private`、`no-store` 的响应都禁止共享缓存。

## 公共页面与个人数据

首页、商品、集合、博客、普通页面和政策页都可以共享 HTML。登录和加购不会改变这一点。[默认入口](../src/server.ts)只把符合条件的 GET 和 HEAD 请求交给 `PublicStorefront`，转交前移除全部 Cookie。带 `Authorization` 或 Shopify 同意管理请求头的请求直接走私有入口。

市场由网址决定。Cloudflare 按路径和查询参数区分页面，入口通过 `ctx.props` 补充站点来源、内容格式和版本。默认入口在返回浏览器时添加 `Vary: Accept, User-Agent`，让浏览器区分 HTML 和 Markdown。边缘缓存无需为每种浏览器或每位访客单独存一份。参见 [Workers 缓存键](https://developers.cloudflare.com/workers/cache/cache-keys/)和 [Vary 规则](https://developers.cloudflare.com/workers/cache/configuration/#vary)。

[根布局](../src/loaders/layout.ts)在公共页面只读取导航、页脚、可用市场和商店配置。浏览器挂载后并行读取个人数据。

- 启用本店客户账户时，[账户菜单](../src/components/account/Menu.tsx)通过 [`customer.session(locale)`](../src/lib/shopify/customer.ts) 查询登录状态。标签页重新可见时，[会话 Hook](../src/hooks/account.ts) 会复查登录状态和会话开始时间。登录、退出或换号后，浏览器重新加载页面，清除旧账户、路由和购物车状态。
- [购物车](../src/components/cart/Root.tsx)没有首屏数据时，Hydrogen 会请求当前市场的 `/api/cart`。不要把尚未读取的购物车初始化为 `{ cart: null }`，这会让 Hydrogen 跳过请求。切换市场时，[根路由](../src/routes/__root.tsx)重建对应市场的购物车。

账户、购物车、搜索和个人数据请求使用 `private, no-store`。直接访问 `/cart` 时，服务端仍会渲染购物车，关闭 JavaScript 也能查看和修改商品。公共页面在脚本加载前只显示购物车入口，数量由浏览器补上。

## 多市场与并发请求

[市场插件](../plugins/markets.ts) 在 Vite 首次加载 `virtual:markets` 时查询 Shopify，并按[本地词典](../src/i18n/locales)筛选市场。同一次开发启动或构建中，浏览器和 SSR 共用这次查询结果。插件只导出公开字段，Storefront 令牌留在构建进程中。业务代码统一从 [`@/lib/config`](../src/lib/config.ts) 导入市场列表和默认市场。

Shopify 的默认市场缺少对应词典时，插件选择第一个有翻译的市场。查询失败时，只有在未指定 `CLOUDFLARE_ENV` 且使用示例店的情况下才回退到 `en-us`。真实店铺或指定了环境的构建会直接报错。

默认市场的页面不带语言前缀，其他市场按 `/{-$locale}/…` 匹配。购物车、搜索建议和账户会话接口同样按路径选择市场。即使另一个标签页刚把 `market` Cookie 改成 `fr-fr`，`/api/cart` 仍属于默认市场，`/fr-fr/api/cart` 才属于法国法语市场。没有市场前缀的 Server Function、折扣链接和登录入口可以用已启用市场的 Cookie 作为后备。

切换市场或预加载时，浏览器的 Cookie 可能仍指向上一页。此时显式传入目标 `locale`，或者在同一服务端请求里绑定市场。

```ts
const target = storefront.forMarket(locale)
const result = await target.query(HOME_QUERY, { cache: 'short' })
```

`forMarket` 校验市场后返回绑定到当前请求的查询方法，不修改请求的默认市场。`customer.forMarket(locale)` 也支持 `query` 和 `session`。同一个请求里，同一市场复用同一份 Shopify 请求上下文，不同市场各自创建客户端。查询中的语言和国家由 Hydrogen 根据该市场填写。[富文本](../src/server/shopify/html.ts)在进入缓存回调前绑定市场，缓存键包含语言和国家。

## 账户与会话

- `customer.session()` 给界面提供账户可用性及登录状态。访问私有数据时，`customer.query()` 还会获取或刷新访问令牌。账户不可用或请求走公开缓存时拒绝访问，未登录时拒绝发起账户查询。
- 同一请求内的多个市场共用该用户的会话和进行中的令牌刷新任务。不同请求各自创建会话管理器，令牌和客户数据不存入模块全局变量。
- [会话管理器](../src/server/shopify/session.ts) 继续使用加密的 `__Host-session` Cookie，有效期七天。登录回调、刷新和退出都由最终响应统一写回。浏览器只接收业务结果，不接收访问令牌。
- [Hydrogen 兼容路由](../src/server/shopify/routes.ts) 保留 OAuth、购物车、结账以及带版本号的 Customer API 入口。它们需要处理原始 HTTP 方法、重定向和 Cookie。

## WebMCP 与购物助手

浏览器从当前页面收集工具定义，把对话和市场信息一并发给 [`POST /api/assistant`](../src/routes/api/assistant.ts)。[Worker](../src/server/assistant.ts) 调用模型后，将工具调用请求发回浏览器。选规格、加购等操作由页面组件执行，沿用当前市场、购物车和会话。详见 [WebMCP 与购物助手](webmcp.md)。

## 如何验证

`pnpm test tests/markets.test.ts` 检查市场筛选、凭据隔离和错误处理。`pnpm test tests/graphql` 从 `src/` 和 `plugins/` 收集带 `#graphql` 标记的具名查询与变更，补齐片段后用 Hydrogen 的 Schema 校验。[客户账户操作](../src/graphql/customer.ts) 使用 Customer Account Schema，其余操作使用 Storefront Schema。

`pnpm test` 覆盖[两个加密会话并发刷新与回写](../tests/server/account.test.ts)、[多市场并行查询和缓存隔离](../tests/server/storefront.test.ts)。单测用模拟网络响应验证 SDK 行为，[测试辅助函数](../tests/server/request.ts)仅在 Vitest 内模拟请求作用域。

按 [README 的验证步骤](../README.md#验证)构建并运行端到端测试。使用真实账户验收时，在两个独立浏览器会话中分别登录，切换市场并核对订单，再退出其中一个账户，检查另一个会话是否仍有效。`mock.shop` 无法完成真实 OAuth 验收。

框架与 SDK 的机制见 [TanStack Start 请求上下文](https://tanstack.com/start/latest/docs/framework/react/guide/server-entry-point)、[中间件](https://tanstack.com/start/latest/docs/framework/react/guide/middleware)、[Shopify 请求上下文](https://shopify.dev/docs/api/hydrogen/latest/request-handling/create-shopify-request-context)和[客户会话](https://shopify.dev/docs/api/hydrogen/latest/customer-accounts/create-customer-session)。
