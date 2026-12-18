# WebMCP 与购物助手

访客在商品页说“帮我选绿色、M 码，加购两件”时，智能体可以先调用 `select_options`，读到价格和库存后再调用 `add_to_cart`。两个工具都在当前标签页执行。访客能看到规格变化，加购也沿用手动操作时的表单和购物车。

[WebMCP](https://developer.chrome.com/docs/ai/webmcp/imperative-api) 让网页向浏览器声明可用的操作。支持 WebMCP 的浏览器智能体和站内购物助手都可以使用这些工具。**只读预览只限制站内助手，页面仍会注册工具。**

## 先看当前页面能做什么

打开商品页，等页面可以交互后，在浏览器控制台运行下面的代码。它只读取工具清单，不执行任何工具。

```js
const context = document.modelContext ?? navigator.modelContext

if (typeof context?.getTools === 'function') {
  const tools = await context.getTools()
  console.table(tools.map(({ name, description }) => ({ name, description })))
} else {
  console.info('当前浏览器未提供 WebMCP 工具列表接口')
}
```

切换到集合页后重新运行。商品页的 `select_options` 会随商品组件卸载，带筛选器的集合页会出现 `filter_products`。打开快捷加购弹窗时，规格和加购操作针对弹窗里的商品。关闭后，工具重新指向底层商品页。

页面优先读取 `document.modelContext`，旧版浏览器可回退到 `navigator.modelContext`。三个接口各有用途。

| 接口 | 项目何时使用 |
| --- | --- |
| `registerTool` | React 组件挂载且满足启用条件时，向浏览器注册工具。缺少此接口时跳过注册，手动操作仍可用。 |
| `getTools` | 站内助手每轮请求前读取当前可用工具，页面跳转后也会更新清单。 |
| `executeTool` | 浏览器执行模型选中的工具，把结果交还给助手。 |

## 谁提供工具

### 商店组件

[`useTool`](../src/hooks/tools.ts) 接收工具名、用途描述、参数的 JSON Schema、执行函数和可选的启用条件。组件在浏览器中注册工具，卸载或禁用时撤销注册。同名工具只向浏览器注册一次，执行时优先使用最近启用的处理函数。

例如，[个人资料组件](../src/components/account/Profile.tsx) 让工具和“编辑”按钮共用 `begin()`。打开表单后，`save_profile` 才会出现在工具清单里。

```ts
useTool('edit_profile', 'Open the customer name form.', emptyToolSchema, () => {
  begin()
  return 'Profile form opened.'
})
```

项目定义了以下 14 个工具。实际清单取决于当前页面、购物车状态和打开的表单。

| 工具 | 可用条件与行为 | 源码 |
| --- | --- | --- |
| `navigate` | 在当前市场内打开允许访问的同源商城路径 | [全局操作](../src/components/app/AgentActivity.tsx) |
| `list_targets` | 列出页头和主内容区中可见的链接与按钮，最多 80 项 | [全局操作](../src/components/app/AgentActivity.tsx) |
| `list_discounts` | 查询当前市场的折扣商品，返回原价、现价和可售情况 | [全局操作](../src/components/app/AgentActivity.tsx) |
| `set_market` | 切换到已启用的国家和语言组合，等待页面重新加载 | [市场选择器](../src/components/app/LocaleSelect.tsx) |
| `filter_products` | 查看当前筛选条件，或筛选、排序后读取新结果 | [商品筛选](../src/hooks/filter-tool.ts) |
| `select_options` | 选择当前商品的规格，返回选中值、价格和可售状态 | [商品配置](../src/components/product/Configurator.tsx) |
| `add_to_cart` | 商品可加购且表单空闲时，按当前规格提交数量 | [商品配置](../src/components/product/Configurator.tsx) |
| `apply_discount` | 购物车有商品时应用优惠码并检查是否生效。抽屉打开时使用抽屉里的表单 | [优惠码](../src/components/cart/Discounts.tsx) |
| `save_note` | 仅在有商品的购物车页面保存或清除备注，保存期间暂停接收新备注 | [购物车备注](../src/components/cart/Note.tsx) |
| `edit_profile` | 打开客户姓名编辑表单 | [个人资料](../src/components/account/Profile.tsx) |
| `new_address` | 打开新建地址表单 | [客户地址](../src/components/account/Addresses.tsx) |
| `edit_address` | 按显示顺序打开已有地址，序号从 1 开始 | [客户地址](../src/components/account/Addresses.tsx) |
| `save_profile` | 在已打开的资料表单中填写姓名，等待访客保存 | [账户表单](../src/components/account/Form.tsx) |
| `save_address` | 在已打开的地址表单中填写地址，等待访客保存 | [账户表单](../src/components/account/Form.tsx) |

### Shopify

[根路由](../src/routes/__root.tsx) 渲染 Hydrogen 的 `ShopifyScripts`。检测到浏览器提供 `modelContext` 后，Hydrogen 会尝试加载 Shopify 的 WebMCP 脚本。`search_catalog`、`get_product`、`get_cart` 等属于 [Shopify 官方工具](https://shopify.dev/docs/api/web-mcp)，可用性以当前标签页的 `getTools()` 结果为准。

项目保留了 [Shopify 的远程 MCP 接口](../src/server/shopify/routes.ts)，例如 `/api/ucp/mcp`。站内助手使用 [AI SDK](https://ai-sdk.dev/docs/ai-sdk-core/mcp-tools) 的 `Experimental_WebMCPTransport` 连接当前页面，调用页面工具无需另起 MCP 服务。

## 站内助手如何调用工具

[只读预览](../src/components/app/AssistantPreview.tsx) 使用商品搜索接口、退货政策和当前购物车数据。`PREVIEW_ASSISTANT=true` 只在非生产构建生效。此模式下，打开助手无需浏览器支持 WebMCP，输入消息也不会请求 `/api/assistant`。

启用 AI 对话后，[助手入口](../src/components/app/AssistantButton.tsx) 会检查 `getTools` 和 `executeTool`。两者都可用时，访客可以点击按钮或按 Command/Ctrl + I 打开助手。

```mermaid
flowchart TD
  A[访客发送消息] --> B[浏览器读取当前工具清单]
  B --> C[向 Worker 提交对话、工具定义、页面和市场]
  C --> D[Worker 校验请求并调用 AI Gateway]
  D --> E{模型返回什么}
  E -->|文字| F[在面板显示回复]
  E -->|工具名称和参数| G[浏览器执行当前页面的工具]
  G --> H[将工具结果或错误加入对话]
  H --> B
```

[助手面板](../src/components/app/Assistant.tsx) 每轮通过 `listTools()` 读取工具说明和参数格式，把它们连同对话、当前网址路径、标题和市场发给 [`POST /api/assistant`](../src/routes/api/assistant.ts)。执行函数留在浏览器里。

[Worker](../src/server/assistant.ts) 检查请求来源和频率，验证 Turnstile 令牌，并按[助手限制](../src/lib/assistant.ts)检查消息及工具定义。随后，`createMCPTools` 把工具定义转换为模型可识别的格式。

模型发出调用请求后，面板通过 `callTool()` 执行工具，再用 `addToolOutput()` 把结果加入对话。下一轮会带上更新后的工具清单。例如，助手先用 `navigate` 打开购物车页，等备注表单挂载后才可以调用 `save_note`。

### 加购如何确认成功

以绿色 M 码卫衣为例，下面是两次调用的参数。规格名称和值以当前商品提供的选项为准。

| 顺序 | 工具 | 参数 |
| --- | --- | --- |
| 1 | `select_options` | `{"options":{"Color":"Green","Size":"Medium"}}` |
| 2 | `add_to_cart` | `{"quantity":2}` |

[商品配置组件](../src/components/product/Configurator.tsx) 先检查规格是否存在，再调用 `form.selectOption()`，等选中状态和商品变体更新。如果该组合缺货，助手不能继续用 `add_to_cart` 加购该变体。

加购数量默认为 1 件，[单次最多 10 件](../src/lib/product.ts)。已知可售库存为正且不足 10 件时，以库存为上限。组件记录购物车中该变体的原有件数，通过 `requestSubmit()` 向[购物车接口](../src/routes/%7B-%24locale%7D/api/cart.ts)提交现有表单。即使快捷加购弹窗已经关闭，工具仍会核对购物车的更新结果。上例中，绿色 M 码卫衣至少增加两件才会报告成功。

如果[等待超时](../src/lib/until.ts)，工具会提示仍在处理中。**先查看购物车再决定是否重试**，直接重复提交可能多加商品。停止按钮能中断等待和后续调用，已经提交的修改不会自动撤销。

## 配置与验证

启用 AI 对话时，按 [README 的环境变量说明](../README.md#连接-shopify) 移除 `PREVIEW_ASSISTANT`，设置 `TURNSTILE_SITE_KEY` 后重新构建。在 Worker 中配置 `TURNSTILE_SECRET_KEY`、`AI_GATEWAY_API_KEY` 和 [`ASSISTANT_LIMITER`](../wrangler.jsonc)，并在 Turnstile 中登记实际域名。

工具结果会随对话发送给模型。新增工具时只返回完成任务所需的字段，沿用现有业务接口的权限和输入校验。账户工具只填表，访客点击保存后才会写入 Shopify。站内助手的模型指令要求访客自行确认结账和付款。

| 验证场景 | 检查方法 |
| --- | --- |
| 浏览器原生支持 | 在目标域名运行上面的控制台代码，分别检查商品页、集合页及弹窗。能列出工具后，再测试站内助手能否调用它们。 |
| 只读预览 | [预览测试](../e2e/preview.spec.ts) 检查商品搜索、退货政策和购物车，确认没有发出模型请求。 |
| 规格与加购 | [加购测试](../e2e/purchase.spec.ts) 在本地默认 `mock.shop` 目录模拟浏览器工具接口，实际操作 React 表单并核对购物车。 |
| 网关异常 | [助手测试](../e2e/shell.spec.ts) 模拟 HTTP 503，确认清除错误后不会重复发送消息。 |

在本地默认 `mock.shop` 环境中，按 [README 的验证步骤](../README.md#验证) 构建后，可运行 `pnpm test:e2e e2e/purchase.spec.ts -g WebMCP` 单独检查规格与加购。使用其他店铺目录时，这条用例会跳过。

### 本地验证记录

2026 年 12 月 17 日，Playwright 的 Chromium 160 默认启动时未提供 `modelContext`。在隔离浏览器中启用 `--enable-experimental-web-platform-features` 后，本地预览站的 `/products/canvas-sneakers` 列出 6 个自定义工具，`/collections/men` 列出 5 个。

此次只读取了工具清单，未发现 Shopify 附加工具，也未验证真实模型网关。上线前还需在目标域名用测试账户核对工具清单、模型调用和执行结果。
