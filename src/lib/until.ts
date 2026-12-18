// 工具通过真实表单提交，等 Hydrogen 更新乐观状态和服务器回执。
export async function until(ready: () => boolean, signal: AbortSignal, timeout = 10000) {
  const start = Date.now()
  do {
    signal.throwIfAborted()
    if (ready()) return true
    await new Promise(resolve => setTimeout(resolve, 32))
  } while (Date.now() - start < timeout)
  return false
}
