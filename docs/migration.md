# TanStack Start Shop 迁移与验收记录

2026 年 12 月 17 日，[Cloudflare Workers 测试站](https://tanstack-start-shop-staging.ooooyi.workers.dev) 已接入 [原模板站](https://shop-template.nuxt.dev/) 的公开 Shopify 目录。默认市场为美国英语，币种为美元。尚未发布到生产环境。

原版基线为 [3ce0b47](https://github.com/liaoyio/shop/tree/3ce0b47c8045999703366fdbde2ee17f82a5c245)。部署来自本地分支 `codex/tanstack-start-shop` 的工作区，基线提交不包含重构代码。测试 Worker 为 `tanstack-start-shop-staging`。安装、变量配置与发布命令见 [README](../README.md)。

## 2026 年 12 月 18 日边缘缓存验收

Wrangler 显示测试版 `ce8681d4-390b-4ce8-a4a8-2c5d91c003ea` 承接测试环境 100% 的流量。以下结果来自洛杉矶节点（LAX），响应头 `X-Shop-Version` 与发布版本一致。

| 场景 | 公网实测 |
| --- | --- |
| 首页 | 连续请求的 `CF-Cache-Status` 依次为 `MISS`、`HIT`、`HIT`。缓存过期后观察到 `UPDATING`（`Age: 77`），下一次请求返回 `HIT`（`Age: 0`） |
| 两个独立浏览器会话 | A 加购一件 7 码 High Top Sneakers 后，A 和 B 刷新商品页都返回 `HIT`，`Age` 分别为 6 秒和 7 秒。两份 HTML 的 SHA-256 前 16 位均为 `81f1fd19e6e4c55f`。A 显示 1 件，B 显示 0 件。两边的购物车页面及接口均返回 `private, no-store` |
| 切换市场 | A 从美国切到法国再返回美国，数量保持 1 件，金额依次为 180 美元、170.19 欧元、180 美元。B 的购物车始终为空。结束后已移除测试商品并确认空车 |
| 语言、国家和规格 | 在 `en-us`、`fr-fr`、`de-de`、`en-fr`、`fr-us`、`en-ca`、`it-it`、`es-es` 分别请求同一商品。每个市场首次使用新的查询参数时返回 `MISS`，更换浏览器标识和 Cookie 后访问相同网址返回 `HIT`。语言和币种均符合路径，美国市场的 7 码与 8 码分别缓存 |
| 账户 | 登录和订单入口保留原站跳转。携带无效会话 Cookie 访问商品页仍命中公共缓存，账户接口返回未登录且禁止缓存。测试域名未接入 Shopify 客户账户，未验证真实登录后的行为 |

137 项单元测试通过。公网 Playwright 复测通过 19 项，按店铺和环境跳过 14 项。上表的加购与清空操作使用独立测试会话，单独验证。

[端到端测试](../e2e/http.spec.ts)在本地检查缓存时长，在公网重复请求同一网址并检查 `CF-Cache-Status`。Cloudflare 会使用 [`Cloudflare-CDN-Cache-Control`](https://developers.cloudflare.com/cache/concepts/cdn-cache-control/) 控制边缘缓存，浏览器收不到这个响应头。

## 原站目录与交互预览

原站首屏 HTML 的 Shopify 配置公开了店铺域名 `nuxt-module-store.myshopify.com`、店铺 ID `70371508303`、Storefront ID `187932` 和 Storefront API 公开访问令牌。预览使用这些配置读取商品、内容与市场，并操作访客自己的购物车。令牌保存在本地忽略文件和测试 Worker 绑定中。新前端的静态文件中未检出该令牌。公开访问令牌的用途见 [Shopify Storefront API 文档](https://shopify.dev/docs/storefronts/headless/building-with-the-storefront-api)。

Shopify 返回澳大利亚、加拿大、德国、西班牙、法国、英国、意大利、日本和美国 9 个国家。每个国家支持英语、德语、西班牙语、法语和意大利语，合计 45 个市场与语言组合。可直接打开 [男装集合](https://tanstack-start-shop-staging.ooooyi.workers.dev/collections/men) 和 [法国市场的商品详情](https://tanstack-start-shop-staging.ooooyi.workers.dev/fr-fr/products/high-top-sneakers?Size=7)。

登录和订单入口在新标签页打开原站。原站的客户账户客户端 ID 无法证明新的回调域名已获授权，测试站没有复用原站登录会话。购物助手已注明只读预览模式，支持按商品名搜索、查看退货政策和当前购物车。未使用原站的会话密钥、Turnstile 私钥或模型凭据。完整的客户账户和 AI 对话仍需在自有店铺及域名验收。

### 2026 年 12 月 17 日接入原站目录后的复测

以下记录对应测试版本 `5a828d8e-70a1-4df2-8a3b-5ac2334b2ff5`。

| 范围 | 结果 |
| --- | --- |
| 工程检查 | ESLint、TypeScript、56 条 GraphQL 操作校验、61 项单元测试、测试环境构建和 Wrangler 预检均通过。另在空目录按锁文件安装，未提供店铺配置时，默认目录的 22 项浏览器测试通过，跳过 4 项多语言预览专用测试 |
| 交互 | 本地构建和公网测试站各通过 9 项 Playwright 测试，均跳过 17 项示例目录专用测试。覆盖手机导航、账户入口、搜索建议、法语链接、库存和价格筛选、市场切换、助手快捷操作与接口错误处理 |
| 购物车 | 在独立浏览器会话加购 7 码 High Top Sneakers 并改为两件，美国市场合计 360.00 美元。切换法国后尺码与数量不变，合计 342.28 欧元。结账链接指向店铺域名。移除商品后接口返回数量 0。没有提交订单或付款 |
| 首屏 | 对照原站与测试站在 390 和 1440 像素宽度下的首页、男装集合及高帮鞋详情，共 6 组，双方均未出现页面横向溢出。首页和集合的商品链接与顺序一致。两站商品页下方的推荐列表有差异，均沿用 Shopify 的 `productRecommendations` 查询 |
| 发布 | 上传包 gzip 后为 1231.88 KiB，Wrangler 报告启动时间为 85 毫秒。首页、男装集合、法国商品页、德国首页与购物车均返回 200，含 45 条市场语言链接。默认请求与指定 `Accept: text/html` 的请求都返回当前版本和相同的前端入口 |

上一次切换版本时，部分默认请求在两分钟后仍命中引用旧脚本的 HTML。现在由 Worker 入口核对公开缓存响应的版本。如果版本缺失或与当前版本不符，入口直接渲染该页面。复测确认上述四个公开页面命中缓存后仍返回新版本，购物车继续使用私有响应。结果仅覆盖本次访问的节点。

## 实现与维护

保留原模板的布局、商品与内容数据来源，以及现有许可和署名。展示名称改为 TanStack Start Shop，更新了导航、首页、页脚、站点图标、默认分享图、五种语言的模板文案和发现接口。实际商店的商品、文章、政策正文仍从 Shopify 读取。

| 原有依赖或能力 | 迁移后的实现 | 维护入口 |
| --- | --- | --- |
| Nuxt、Vue、Nitro 与部署适配 | Cloudflare Worker 为每次请求创建独立的商店上下文。TanStack Start 通过中间件和文件路由处理 HTTP 接口与 React 页面 | [Worker 入口](../src/server.ts)、[中间件](../src/start.ts)、[路由](../src/routes) |
| `@nuxtjs/shopify` | 直接使用 Hydrogen 2026.10.4 的 Storefront、Customer Account 和 React 组件。保留 GraphQL 片段与购物车字段，按操作补齐引用的片段。服务端函数仅接受随项目发布的操作 | [请求上下文](../src/server/context.ts)、[操作列表](../src/server/shopify/operations.ts)、[接口](../src/server/shopify/routes.ts) |
| `@nuxt/ui`、`@nuxt/icon`、Iconify | Tailwind CSS 4 保留原配色、字号与断点。Base UI 处理弹窗与焦点，Embla 处理首页轮播和商品相册，Lucide React 和本地图标提供图形 | [样式](../src/styles.css)、[布局](../src/components/app)、[商品](../src/components/product) |
| `@nuxt/image` | [Unpic React](https://unpic.pics/img/react/) 通过 [Shopify 转换器](https://unpic.pics/providers/shopify/)生成响应式图片。浏览器按布局宽度和屏幕像素密度选择资源，直接从 Shopify CDN 加载 | [图片组件](../src/components/product/Image.tsx)、[首页](../src/components/home/Page.tsx)、[富文本](../src/components/content/image.ts) |
| `@nuxtjs/critters`、字体加载 | 字体由 Fontsource 本地提供。Vite 输出样式表，未移植原来的关键 CSS 内联步骤 | [样式](../src/styles.css)、[根文档](../src/routes/__root.tsx) |
| `@nuxtjs/i18n`、市场模块 | Vite 插件通过 `virtual:markets` 提供可用市场，use-intl 读取英、德、西、法、意五套词典。保留默认市场无前缀、其他市场有前缀的路径和重复筛选参数 | [市场插件](../plugins/markets.ts)、[网址处理](../src/lib/urls.ts)、[词典](../src/i18n/locales) |
| `@nuxtjs/robots`、`@nuxtjs/sitemap`、页面元数据 | Router 输出标题、规范链接、语言链接、社交分享信息和 JSON-LD。Server Routes 提供爬虫规则、站点地图索引和各市场子图 | [元数据](../src/lib/seo.ts)、[站点地图](../src/server/seo-geo/sitemap.ts) |
| `nuxt-llms`、`nuxt-agent-discovery` | Start 中间件协商 HTML 和 Markdown。Server Routes 提供站点指南、OpenAPI 和 API 目录。保留 Shopify UCP 与 MCP 对应路径 | [发现接口](../src/server/seo-geo/discovery.ts)、[目录](../src/server/seo-geo/catalog.ts) |
| `@ai-sdk/vue`、`@comark/vue`、BotID | React 版 AI SDK 和 Comark，保留 AI Gateway 与页面工具。Turnstile 和 Workers 限流保护助手入口。个人资料和地址由用户确认后保存 | [助手界面](../src/components/app/Assistant.tsx)、[服务端](../src/server/assistant.ts)、[工具](../src/hooks/tools.ts) |
| Nuxt ESLint、vue-tsc、框架专用更新规则 | ESLint、typescript-eslint、tsc、Vitest、Playwright 与 Renovate 通用配置。CI 执行构建和 Wrangler 预检，不会自动发布 | [CI](../.github/workflows/ci.yml)、[单元测试](../tests)、[端到端测试](../e2e)、[依赖配置](../package.json) |

界面组件集中在 [`src/components`](../src/components)，沿用原模板的 `account`、`app`、`cart`、`collection`、`content`、`home`、`product` 和 `search` 八个分区。多个页面共用的 `ShopifyHtml.tsx` 和 `Pagination.tsx` 放在组件根目录。

页面路由从 [`src/loaders`](../src/loaders) 加载数据。原版 `app/composables` 中的状态和交互逻辑改用 [React Hooks](../src/hooks)，`app/utils` 中的工具函数放在 [`src/lib`](../src/lib)。商品、目录和账户共用的数据类型放在 [`src/types`](../src/types)。

原版 `shared` 中的代码按用途归入对应模块。只有账户表单使用的[校验规则](../src/components/account/schema.ts)与表单放在一起。浏览器和服务端共用[助手消息限制](../src/lib/assistant.ts)和[政策处理函数](../src/lib/shopify/policy.ts)。[市场模块](../src/server/shopify/market.ts)从[公开配置](../src/lib/config.ts)读取语言和国家代码。

客户端可调用的 GraphQL 操作和片段按资源放在 [`src/graphql`](../src/graphql)。商品查询和片段在 [`product.ts`](../src/graphql/product.ts)，客户账户操作在 [`customer.ts`](../src/graphql/customer.ts)。页面和组件从 [`src/lib/shopify`](../src/lib/shopify) 导入客户端。服务端专用查询跟随使用它们的模块，分别放在 [`src/server/shopify`](../src/server/shopify) 和 [`src/server/seo-geo`](../src/server/seo-geo)。

原来 `app/pages` 下的 17 个页面和布局在 `src/routes/{-$locale}/` 下都有对应文件。商品页用 `products/$handle.tsx` 读取商品标识，集合页用 `collections/$handle/{-$type}.tsx` 处理可选的商品类型。`account.tsx` 负责登录校验和共享布局，子页面通过 `Outlet` 显示。新增页面时，在相应目录创建路由文件，声明数据加载和页面组件。Start 会自动生成路由树。

`{-$locale}` 是可选的市场参数。`route.tsx` 只接受已启用的非默认市场前缀，省略前缀时使用默认市场。站内链接使用 `to="/{-$locale}/cart"` 这样的路由模板，沿用当前市场。Shopify 菜单等动态地址通过 `path()` 补上市场前缀。

[GraphQL 校验](../tests/graphql/schema.test.ts) 已并入 Vitest，覆盖市场插件的查询。[CI](../.github/workflows/ci.yml) 先运行 ESLint 和 `pnpm test`，再构建测试环境、检查类型、通过[部署脚本](../scripts/deploy.mjs)执行 Wrangler 预检，最后运行端到端测试。

### 请求、数据与错误恢复

新增对外 HTTP 接口时，在 [路由目录](../src/routes) 声明请求方法、参数和响应。页面内部读写数据用 [Server Functions](../src/lib/shopify/functions.ts)。服务端代码可以直接导入 `storefront` 和 `customer`，调用方式见[请求与会话架构](architecture.md)。Start 对服务端函数执行跨站请求检查，购物车等可写接口单独校验来源。跨页面的 Markdown 协商和 Hydrogen 兼容路径由[全局中间件](../src/start.ts)处理。

[根布局](../src/loaders/layout.ts)并行读取导航、页脚、可用市场和商店配置。公共页面沿用原版的做法，浏览器挂载后再读取登录状态和购物车。私有页面首屏仍可由服务端提供个人数据。子路由加载失败时，[错误边界](../src/components/app/StoreError.tsx)保留外层导航，用户可以在当前地址重试。根布局本身加载失败时，错误页从网址判断语言。

### 服务端渲染与水合

所有页面都保留服务端渲染。用户在脚本加载前就能阅读正文、用原生表单筛选商品和操作购物车。React 接管后，筛选表单切换为支持键盘操作的抽屉。变体、筛选、排序和翻页以地址栏为准，返回列表时恢复已展开的商品。

[选择性 SSR](https://tanstack.com/start/latest/docs/framework/react/guide/selective-ssr) 决定服务端是否执行路由加载和渲染。[延迟水合](https://tanstack.com/start/latest/docs/framework/react/guide/deferred-hydration)决定浏览器何时接管已有 HTML。构建后，[首页畅销商品](../src/components/home/Page.tsx)进入视口时水合，[文章、政策和普通页面的正文](../src/components/ShopifyHtml.tsx)在用户交互时水合。导航、搜索和购买控件立即水合。延迟水合仍是实验性功能，开发模式下为避免 React 重放渲染时的警告，采用即时水合。验证加载时机时使用 `pnpm build:staging` 和 `pnpm preview`。

### Shopify 图片

模板里的商店图片统一使用 `ShopImage`。缩略图传入实际显示的 `width` 和 `height`，不用手动乘以屏幕像素密度。宽度随布局变化的图片传入原生 HTML `sizes`，例如 `(min-width: 1024px) calc(100vw - 460px), 100vw`。调整网格列数、边距或商品详情侧栏宽度时，同步检查 `sizes`。

首页首图按屏幕方向预加载，商品图集预热与实际显示共用候选宽度。富文本保留编辑器设置的 `picture` 和 `srcset`。本地资源、外站图片和 SVG 沿用原地址。商品变体匹配、分享图和结构化数据也保留 Shopify 返回的原始地址。

### 缓存与内容发现

爬虫规则、站点地图、LLM 指南和 API 目录集中在 [`src/routes/(seo-geo)`](../src/routes/%28seo-geo%29) 下。分组名不进入网址。文件名中的点分隔路径段，方括号保留特殊字符。例如 `[.]well-known.api-catalog.ts` 对应 `/.well-known/api-catalog`，`[__sitemap__].{$market}[.]xml.ts` 对应各市场的 XML 子图。子图直接调用[服务端缓存和查询逻辑](../src/server/seo-geo/sitemap.ts)，无需额外的 JSON 接口。

[首页、集合页和商品页](../src/lib/cache.ts)的 HTML 由同一市场的访客共享，浏览器每次访问都要重新验证。Cloudflare 边缘缓存 60 秒，过期后可在 300 秒内先返回旧副本并在后台更新。商品和集合的 Markdown 使用同一策略。文章、政策等公开内容默认在浏览器缓存 120 秒，在边缘缓存 1 小时，后台更新窗口为 24 小时。[响应发出前](../src/server/http.ts)再次检查状态码和响应头。账户、购物车、搜索、非 200 响应及设置 Cookie 的响应一律使用 `private, no-store`。详见[公共页面与个人数据](architecture.md#公共页面与个人数据)。

公开页面通过 `Link` 响应头指向对应的 Markdown、站点地图和 API 目录。请求明确指定 `text/markdown;q=0` 时，即使用已知爬虫的身份访问，也保留 HTML。法语市场首页对应 `/fr-fr/index.md`，商品标识为 `index` 时仍使用 `/fr-fr/products/index.md`。文章页在 JSON-LD 的 `BlogPosting` 中提供规范网址、标题、发布时间、语言和可用的作者信息。

## 首轮 mock.shop 验收

以下行为、界面和性能数据来自接入原站目录前的测试，使用加拿大英语和加元。当时的测试 Worker 版本为 `6fe440ec-dfc7-4562-beca-a5bdbe836bb6`。

| 范围 | 检查结果 |
| --- | --- |
| 干净安装 | 在空目录按锁文件安装，检查了含开发依赖在内的 410 个不同包和版本组合。未安装 Vue、Vue Router、Nuxt 或 Nitro。锁文件中的 Vue 可选依赖声明来自 GraphQL 工具链 |
| 工程检查 | ESLint、TypeScript、测试环境构建和 Wrangler 预检通过。56 条 GraphQL 操作通过 Hydrogen 的两套 schema 校验。Vitest 6 个文件、60 项测试全部通过 |
| 浏览器 | Chromium 本地构建预览 21 项全部通过。覆盖手机轮播、导航和焦点、搜索建议、切换分类、排序、12 件加载到 24 件后返回、图集与放大、售罄、Shop Pay 链接、快速加购、购物车备注、无效折扣、博客、政策页、404 和禁用脚本的表单 |
| 测试站 | Playwright 运行的 17 项全部通过。另有 4 项会写入购物车，测试配置仅允许在本地示例环境执行，这 4 项本地已通过。测试站的写入、清空与会话隔离另用独立脚本验证 |
| 服务端 | 匿名会话与空购物车返回 200，空车结账返回 302，跨站写请求返回 403，重复或无效的正文查询参数返回 400。测试模拟了账户上游和助手失败，校验会话、错误恢复和手动确认边界 |
| 缓存隔离（旧策略） | 两个独立 HTTPS 会话访问测试站。A 加购并改为两件，写入备注后首页返回 `private, no-store`。B 的首页命中公开缓存，购物车为空。折扣重定向拒绝外域地址，保留重复查询参数，返回 303。测试后清空购物车 |
| 购买流程 | 两件 Beanie 在示例购物车合计 200 CAD，生成的结账链接指向 `demostore.hydrogen.mock.shop`。目标页面返回 200 并明确标注模拟结账，未展示这两件商品。无法据此确认实际结账金额，未提交订单或付款 |

本地对照原模板生产构建与新版测试环境构建，共检查 24 个 GET 请求。23 个状态码一致，包括 `/collections` 的 301、`/sitemap.xml` 的 307、空车结账的 302 和缺失资源的 404。唯一的状态码差异为 `/llms.txt`，原版在本次本地环境返回 404，新版返回 200 并提供站点指南。响应头按 Workers 的缓存策略调整，测试环境的 `robots.txt` 禁止抓取。

### 界面对照

固定 Chromium、加拿大英语、UTC、减少动态效果和 900 像素视口高度，用同一示例目录对照旧版开发服务与新版构建预览。分别在 390、768、1024、1440 像素宽度截取首页、High Top Sneakers、全部商品、关键词 shirt 的搜索结果、空购物车、博客和 404 页，共 28 组。

28 组页面中，主区域、一级标题、文章或商品卡片、页脚的边界框按像素取整后均一致。另对首页、全部商品和商品详情检查了 640、768、1024、1280、1536 像素断点及左右各 1 像素的位置。45 组边界框一致，新版未出现页面横向溢出。

像素差异图将任一 RGB 通道差值超过 24 的像素标为白色。除去顶部 60 像素，首页差异主要来自品牌和文案，其他页面每张最多 365 个像素超过阈值。旧版开发工具入口、品牌图形、字形边缘也会造成差异。截图仅覆盖首屏，抽检结果不能代表所有弹层、账户状态和真机触摸效果。

### 性能与部署

本地运行旧版生产构建和新版 Worker 构建预览。服务端先访问首页预热，浏览器每轮新建独立上下文，再在同一上下文访问一次。每个版本各测三轮，视口为 1440 × 900，记录 DOM 加载后 3 秒内的结果。表中时间为中位数，括号内为最小值和最大值，单位为毫秒。

| 首页指标 | 旧版首次访问 | 新版首次访问 | 旧版再次访问 | 新版再次访问 |
| --- | --- | --- | --- | --- |
| 首字节时间 | 32（31–44） | 13（9–18） | 1（1–2） | 12（12–14） |
| 最大内容绘制时间 LCP | 668（512–680） | 944（928–1132） | 100（96–108） | 92（84–104） |
| 累积布局偏移 CLS | 0.00445 | 0.00492 | 0 | 0 |

按浏览器资源计时记录，首次访问时，同源脚本请求的中位数从 38 个降到 4 个，解码后体积从 1199 KiB 降到 850 KiB。两版均有 11 个由图片元素发起的请求。新版主脚本经 Vite 精简后为 802.26 kB，gzip 后 259.03 kB，Vite 提示超过 500 kB。此次新版本的首次 LCP 高出 276 毫秒。样本少，且依赖外部图片和服务，尚未定位原因。后续应在真实域名检查首页图片下载、脚本执行和移动设备实测数据。

测试站发布时，有请求拿到了仍引用旧脚本的 HTML，旧入口脚本一度返回 404。现在每个 Worker 在发布时一并带上上一版的公开资源。复测期间同时观察到新旧 HTML，两个入口脚本均返回 200，两个版本合计 43 个带哈希的公开文件与本地逐字节一致。该措施覆盖上一版资源，无法保证跨多个版本的老标签页仍可加载所有代码，也不能保证各地同时切换。发布和回滚时都应复查 HTML 引用与资源响应。参考 [Cloudflare 的部署版本说明](https://developers.cloudflare.com/workers/versions-and-deployments/version-skew/)。

测试站公开页面的缓存键包含站点来源、内容格式和 Worker 版本。部署后检查首页、集合、商品、搜索、博客和购物车，6 个地址均返回本次发布的入口脚本，响应头 `X-Shop-Version` 与 Wrangler 的版本记录一致。生产环境保留版本隔离，仅在测试环境显示该响应头。缓存规则见 [Workers 缓存键](https://developers.cloudflare.com/workers/cache/cache-keys/) 和 [版本元数据绑定](https://developers.cloudflare.com/workers/runtime-apis/bindings/version-metadata/)。

首轮 Worker 上传包 gzip 后约 1227 KiB，Wrangler 报告启动时间为 163 毫秒。测试站拒绝搜索引擎抓取，但知道地址的人仍可访问。

## 正式发布前的验证

1. 在独立 Shopify 测试店启用至少两个市场。用同一多规格商品核对非默认市场的首屏 HTML、价格、币种、库存、筛选及分享链接。切换市场后再次检查购物车国家和结账币种。
2. 使用测试客户走完登录、刷新、退出、资料更新、增删地址、设为默认、订单列表与详情。检查登录前后的购物车归属，并用第二个用户确认数据隔离。开发模式暂时关闭 Hydrogen 的账户购物车自动同步，此项需在 HTTPS Worker 构建上验证。
3. 用有效优惠码、无效优惠码和库存不足商品检查金额变化。核对进入结账页前后的规格、数量、折扣、运费、税费、币种和应付总额，分别验证普通结账与 Shop Pay。当前示例目录无法完成这些验收。
4. 核对隐私偏好的接受与拒绝、Shopify 分析事件、目标域名的浏览器 WebMCP 支持、Turnstile 校验、限流和模型真实调用。现有用例模拟了工具注册和网关故障。还需用实体手机检查触摸滑动、键盘遮挡、购买栏和弹层焦点。
5. 核对生产绑定、域名、站点地图、规范链接、爬虫规则、资源归档和维护页。若出现串号、价格异常、登录循环、加购或结账失败，暂停发布。已有可用版本时切回同一环境上一次验收通过的版本。首次上线前应准备维护响应。
