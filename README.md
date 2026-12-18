# TanStack Start Shop

用 React、TanStack Start 和 Shopify Hydrogen 构建的商店模板，部署到 Cloudflare Workers。[打开交互预览](https://tanstack-start-shop-staging.ooooyi.workers.dev)，可以搜索商品、筛选集合、切换市场和操作购物车。测试站使用 [原模板](https://shop-template.nuxt.dev/) 的公开 Shopify 目录。请勿在测试站输入个人信息或提交订单。

[请求与会话架构](docs/architecture.md) · [WebMCP 与购物助手](docs/webmcp.md) · [迁移与验收记录](docs/migration.md) · [环境变量示例](.env.example) · [Cloudflare Workers 配置](wrangler.jsonc)

## 本地启动

使用 Node.js 24 和 pnpm 12.29.0。在项目根目录执行以下命令。

```bash
pnpm install --frozen-lockfile
pnpm dev
```

打开 [localhost:3000](http://localhost:3000)。全新克隆不含环境文件，默认使用 [mock.shop](https://mock.shop) 示例目录。可以在本地 `.env` 中指定 `MOCK_SHOP_CATALOG=vesna` 来体验其他目录。

[Vite 市场插件](plugins/markets.ts) 在开发和构建时查询 Shopify，通过虚拟模块 `virtual:markets` 提供市场配置，无需手动生成文件。切换店铺、语言或环境后重启开发服务，部署前重新构建。路由树仍由 TanStack Start 自动生成。

## 连接 Shopify

接入自己的商店时，参考 `.env.example` 配置变量。市场插件优先使用进程环境变量，其次读取 `.env.<环境名>`，最后使用 `.env`。环境名由 `CLOUDFLARE_ENV` 指定，默认为 `development`。Cloudflare 运行时通过 Worker 绑定读取配置。

当前工作区使用 `.env.development` 和 `.env.staging`，分别供本地开发和测试站构建使用。本地 `.dev.vars` 链接到 `.env.development`，开发和本地构建预览共用这组运行时变量。若两个环境连接不同店铺，请核对本地预览的运行时配置与构建时选择的店铺一致。以上文件均由 Git 忽略。

| 参数 | 用途 | 生效位置 |
| --- | --- | --- |
| `PUBLIC_STORE_DOMAIN` | 店铺域名，如 `example.myshopify.com` | 构建和 Worker |
| `PUBLIC_STOREFRONT_API_TOKEN`、`PRIVATE_STOREFRONT_API_TOKEN` | Storefront API 令牌，至少提供一个。私有令牌只在服务端使用，浏览器代理不会借用它 | 构建和 Worker |
| `PUBLIC_STOREFRONT_ID`、`PUBLIC_SHOP_ID` | 可选的 storefront 标识和数字店铺 ID。未提供店铺 ID 时从 Shopify 查询 | Worker |
| `PUBLIC_CUSTOMER_ACCOUNT_API_CLIENT_ID` | 启用客户账户。示例目录不启用 | 构建和 Worker |
| `PUBLIC_ACCOUNT_ORIGIN` | 预览时将登录和订单链接指向店铺已有的 HTTPS 站点，仅在未配置客户账户客户端 ID 时生效 | 构建 |
| `SESSION_SECRET` | 至少 32 个字符的随机密钥，启用账户时必填。不同环境独立生成 | Worker Secret |
| `SITE_URL` | 站点根地址，生产构建要求 HTTPS。未配置时使用请求来源生成绝对链接 | 构建 |
| `MOCK_SHOP_CATALOG` | 可选的示例目录子域名 | 构建 |
| `PREVIEW_ASSISTANT` | 设为 `true` 时启用只读助手，仅限本地和测试环境 | 构建 |
| `TURNSTILE_SITE_KEY` | 不可见 Turnstile 控件的站点密钥 | 构建 |
| `TURNSTILE_SECRET_KEY`、`AI_GATEWAY_API_KEY` | Turnstile 验证和购物助手的 AI Gateway 凭据 | Worker Secret |

Storefront 与 Customer Account API 均使用 `2026-10`。为 Storefront 令牌开启 `unauthenticated_read_product_inventory`，并把需要展示的商品、集合与内容发布到对应渠道。商品详情读取变体库存，权限不足会导致查询失败。实际筛选项由 Shopify Search & Discovery 决定。部门没有标签筛选时，应用最多读取 250 件商品的标签。

### 市场与翻译

默认市场不加前缀，其他市场采用 `/语言-国家`，如 `/fr-ca/products/hoodie`。页面放在 `src/routes/{-$locale}/` 下，`route.tsx` 校验可选的市场参数。

目前提供英语、德语、西班牙语、法语和意大利语。新增语言时，在 [`src/i18n/locales/`](src/i18n/locales) 下添加以小写语言代码命名的 JSON 文件，如 `nl.json`。[翻译模块](src/i18n/index.ts)会自动导入词典。构建时只启用 Shopify 已发布且有对应词典的市场，跳过带地区后缀的语言代码。

切换市场会尝试更新购物车国家，保留商品选项和排序，移除旧市场的筛选与游标，然后整页加载。店铺发布新市场后应重新构建。

### 登录、地址和订单

当前测试站的登录和订单入口会在新标签页打开原站。测试站不接收原站的登录信息。要在自己的域名内完成登录，请移除 `PUBLIC_ACCOUNT_ORIGIN`，配置客户账户客户端 ID 和会话密钥，并按 [Shopify 客户账户指南](https://shopify.dev/docs/storefronts/hydrogen/customer-accounts) 登记回调。

在 Customer Account API 应用中登记以下地址，将示例域名换成对应环境的域名。

| 设置 | 地址 |
| --- | --- |
| Callback URI | `https://shop.example.com/account/authorize` |
| JavaScript origin | `https://shop.example.com` |
| Logout URI | `https://shop.example.com` |

本地调试登录需要 HTTPS。安装 Hydrogen 开发证书后运行 `pnpm dev:https`，按终端打印的 HTTPS 地址登记回调。开发模式关闭了账户与购物车自动同步，以避开当前 Hydrogen 开发包两个入口的内部标识差异。要检查同步，请在 HTTPS 测试 Worker 上使用生产构建。账户会话写入加密的 `__Host-session` Cookie，密钥轮换会使已登录用户重新登录。

### 购物助手

使用页面按钮或 Command/Ctrl + I 打开助手。测试站启用了只读预览。输入商品名可搜索店铺目录，快捷按钮可查看退货政策或当前购物车。界面会提示 AI 对话已关闭。预览助手不调用模型，也不会代用户加购。支持 WebMCP 的浏览器仍可发现页面注册的工具，详见[工具清单、调用流程和验证方法](docs/webmcp.md)。

要启用 AI 对话，移除 `PREVIEW_ASSISTANT`，同时配置 Turnstile、Vercel AI Gateway 和请求限流。此时只有浏览器提供 WebMCP 的 `getTools` 和 `executeTool` 才显示入口。服务端入口是 Worker 的 `/api/assistant`。示例配置按来源地址每分钟限制 10 次。开发模式可在未配置私钥时跳过 Turnstile。

资料与地址工具只填写表单，访客点击保存后才写入。停止会中断进行中的调用，清除错误不会重放上一次操作。启用前应核对部署域名的 WebMCP 支持、Turnstile 域名和隐私告知。当前实现不会沿用其他站点的浏览器试用令牌。

## 验证

单元测试按业务模块放在 `tests/`。安装依赖后即可运行 `pnpm test`，其中包括 [GraphQL 校验](tests/graphql/schema.test.ts)。只检查 GraphQL 时运行 `pnpm test tests/graphql`，使用 Hydrogen 自带的 Schema，无需连接 Shopify。

首次运行类型检查前，先构建一次以生成路由类型。浏览器和 HTTP 端到端测试放在 `e2e/`，默认复用本地 3000 端口的服务，端口空闲时自动启动构建预览。

```bash
pnpm lint
pnpm test
pnpm build:staging
pnpm typecheck
pnpm exec node scripts/deploy.mjs staging --dry-run
pnpm exec playwright install chromium --only-shell
pnpm test:e2e
```

[Playwright](e2e/shop.ts) 从被测站点的首页读取店铺域名、默认市场和语言链接。账户跳转地址和只读助手的预期值取自本地环境配置。复测已部署的测试站时，使用 `CLOUDFLARE_ENV=staging TEST_URL=https://example.workers.dev pnpm test:e2e`，确保本地 `.env.staging` 与目标站点一致。

四项写入购物车的自动测试只在本地默认 `mock.shop` 示例店执行。真实店铺需使用独立测试数据复核价格、库存、账户、有效优惠和支付前订单摘要。

## 部署到 Cloudflare Workers

1. 确认当前 Wrangler 账号和 `wrangler.jsonc` 中的 Worker 名称。测试环境为 `staging`，正式环境为 `production`。自建副本应改成自己的 Worker 名称。
2. 把运行时普通变量写入对应环境的 `vars`，保留 `ENVIRONMENT`。私有令牌、会话密钥与助手凭据使用 Wrangler Secret，不能放进 `vars` 或客户端变量。构建环境需要的令牌单独注入。仅在控制台设置普通变量时，需留意后续 Wrangler 部署对变量的覆盖。
3. 用同一店铺和环境完成构建、预检和部署。Vite 插件将选中的环境写入 `dist/server/wrangler.json`。先核对名称和绑定，再执行最后一条发布命令。发布命令会重新构建，避免把预检时合入的旧文件再次归档。

```bash
pnpm exec wrangler whoami
pnpm build:staging
pnpm exec node scripts/deploy.mjs staging --dry-run
pnpm deploy:staging
```

发布脚本会把上一次成功发布的公开资源一起上传，让已经打开的旧页面仍能加载脚本、样式和字体。历史文件保存在 `.wrangler/release-assets/<Worker 名称>.json`，按环境隔离。切换发布机器或使用 CI 时，要恢复该环境上次成功发布的文件，成功后再保存新文件。首次发布没有旧文件可用。直接执行 `wrangler deploy` 会绕过这一步。详见 [Cloudflare 对版本切换的说明](https://developers.cloudflare.com/workers/versions-and-deployments/version-skew/)。

首次发布或更新绑定时，可用 `pnpm deploy:staging --secrets-file .env.worker-staging` 将文件交给 Wrangler。请单独准备这个文件，只放测试 Worker 所需的运行时变量。构建仍然读取 `.env.staging`。已有目标 Worker 时，也可用以下命令逐项设置密钥。切换环境时替换 `--env`，只设置启用功能所需的项目。

```bash
pnpm exec wrangler secret put PRIVATE_STOREFRONT_API_TOKEN --env staging
pnpm exec wrangler secret put SESSION_SECRET --env staging
pnpm exec wrangler secret put TURNSTILE_SECRET_KEY --env staging
pnpm exec wrangler secret put AI_GATEWAY_API_KEY --env staging
```

测试环境的应用响应带 `X-Shop-Version` 和 `X-Robots-Tag: noindex, nofollow`。前者应与 `pnpm exec wrangler deployments status --env staging` 中的版本 ID 一致。`robots.txt` 禁止抓取。测试链接可公开访问，勿在示例中放入敏感数据。生产环境使用 `pnpm build:production`，未连接真实店铺或缺少 HTTPS 站点地址时会中止。用 `pnpm exec node scripts/deploy.mjs production --dry-run` 检查生产配置。完成真实店铺验收后才使用 `pnpm deploy:production`。

同一市场的访客共享公共页面，登录或加购后也能命中 Cloudflare 边缘缓存。Worker 在进入 `PublicStorefront` 前去掉 Cookie。浏览器加载页面后再读取当前用户的登录状态和购物车。账户、购物车、搜索及个人数据接口均禁止缓存。详见[公共页面与个人数据](docs/architecture.md#公共页面与个人数据)。

发布后用两个独立浏览器会话打开同一商品页，检查边缘缓存命中情况。只在其中一个会话加购，刷新后核对两边的购物车数量，再切换市场检查币种、折扣和结账金额。另行核对 `/robots.txt`、`/sitemap_index.xml`、`/llms.txt` 和 `/openapi.json`。若用户数据、币种或订单金额异常，停止发布并切回同一环境上一次通过验收的版本。首次正式发布前需要准备独立的维护页。
