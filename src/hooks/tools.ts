import { useEffect } from 'react'
import { useLatest } from 'ahooks'
import type { Experimental_WebMCPModelContext } from '@ai-sdk/mcp'

type Tool = { name: string, description: string, inputSchema: any, execute: (args: any, client?: any) => unknown }
type UseTool = (
  name: string,
  description: string,
  inputSchema: object,
  execute: (args: any, signal: AbortSignal) => unknown,
  enabled?: boolean
) => void
type Model = Experimental_WebMCPModelContext & {
  registerTool?: (tool: Tool, options?: { signal: AbortSignal }) => void | Promise<void> | (() => void)
  unregisterTool?: (name: string) => void
}

export function modelContext(): Model | undefined {
  return (document as Document & { modelContext?: Model }).modelContext ?? (navigator as Navigator & { modelContext?: Model }).modelContext
}

const handlers = new Map<string, Tool[]>()
const active = new Map<AbortController, string>()
function announce() {
  window.dispatchEvent(new CustomEvent('shop-activity', { detail: [...active.values()].at(-1) }))
}
export function stopTools() {
  for (const controller of active.keys()) controller.abort()
  active.clear()
  announce()
}

// A quick-buy dialog temporarily takes priority over the underlying product page.
export const useTool: UseTool = (name, description, inputSchema, execute, enabled = true) => {
  const ref = useLatest(execute)
  const schema = JSON.stringify({ type: 'object', properties: {}, ...inputSchema })
  useEffect(() => {
    const model = modelContext()
    if (!enabled || !model?.registerTool) return
    const tools = handlers.get(name) ?? []
    const tool: Tool = {
      name, description, inputSchema: JSON.parse(schema),
      async execute(args, client) {
        const controller = new AbortController()
        const external = client?.signal ?? (client instanceof AbortSignal ? client : null)
        const signal = external ? AbortSignal.any([controller.signal, external]) : controller.signal
        active.set(controller, name)
        announce()
        try {
          signal.throwIfAborted()
          const value = await ref.current(args, signal)
          signal.throwIfAborted()
          return typeof value === 'string' ? value : JSON.stringify(value ?? {})
        } finally {
          active.delete(controller)
          announce()
        }
      }
    }
    tools.push(tool)
    handlers.set(name, tools)
    if (tools.length === 1) {
      const controller = new AbortController()
      const cancel = model.registerTool({ ...tool, execute: (args, client) => tools.at(-1)?.execute(args, client) }, { signal: controller.signal })
      // Chromium may return a registration promise which rejects when the signal is aborted.
      if (cancel && typeof cancel !== 'function') {
        void Promise.resolve(cancel).catch(error => {
          if (!controller.signal.aborted) console.warn('WebMCP registration failed', name, error)
        })
      }
      cleanup.set(name, () => {
        controller.abort()
        if (typeof cancel === 'function') cancel()
        else model.unregisterTool?.(name)
      })
    }
    return () => {
      tools.splice(tools.indexOf(tool), 1)
      if (!tools.length) {
        cleanup.get(name)?.()
        cleanup.delete(name)
        handlers.delete(name)
      }
    }
  }, [name, description, schema, enabled])
}
const cleanup = new Map<string, () => void>()
