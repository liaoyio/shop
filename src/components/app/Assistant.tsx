import { useChat } from '@ai-sdk/react'
import { createMCPClient, Experimental_WebMCPTransport } from '@ai-sdk/mcp'
import { DefaultChatTransport, getToolName, isTextUIPart, isToolUIPart, lastAssistantMessageIsCompleteWithToolCalls } from 'ai'
import { Markdown } from '@comark/react'
import security from '@comark/react/plugins/security'
import { cn } from 'cn'
import { ArrowUp, ListX, RotateCcw, Square, X } from 'lucide-react'
import { Fragment, useEffect, useRef, useState } from 'react'
import { ASSISTANT_LIMITS } from '@/lib/assistant'
import { AssistantPreview } from './AssistantPreview'
import { previewAssistant, turnstileSiteKey } from '@/lib/config'
import { useAssistantOpen, useShop } from '@/hooks/shop'
import { modelContext, stopTools } from '@/hooks/tools'
import { contentImage } from '@/components/content/image'

const plugins = [security({ blockedTags: ['script', 'style', 'iframe', 'object', 'embed', 'form'] })]
const stopped = 'The visitor stopped this request. Do not repeat it unless asked.'
const page = () => ({ path: location.pathname + location.search + location.hash, title: document.title })
type Client = Awaited<ReturnType<typeof createMCPClient>>
let script: Promise<void> | undefined

async function challenge() {
  if (!turnstileSiteKey) return ''
  await (script ??= new Promise<void>((resolve, reject) => {
    const element = document.createElement('script')
    element.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
    element.onload = () => resolve()
    element.onerror = () => { script = undefined; reject(Error('Turnstile unavailable')) }
    document.head.appendChild(element)
  }))
  const turnstile = (window as any).turnstile
  const element = document.createElement('div')
  document.body.appendChild(element)
  let id: string | undefined
  try {
    return await new Promise<string>((resolve, reject) => {
      const fail = () => reject(Error('Turnstile validation failed'))
      id = turnstile.render(element, { sitekey: turnstileSiteKey, callback:resolve, 'error-callback':fail, 'timeout-callback':fail })
    })
  } finally {
    if (id) turnstile.remove(id)
    element.remove()
  }
}

export default function Assistant() {
  const { t, assistant, locale } = useShop()
  const assistantOpen = useAssistantOpen()
  const close = () => assistant.setState('closed')
  const [ready, setReady] = useState(previewAssistant)
  const [input, setInput] = useState('')
  const [setupError, setSetupError] = useState<Error>()
  const [attempt, setAttempt] = useState(0)
  const panel = useRef<HTMLDialogElement>(null)
  const conversation = useRef<HTMLDivElement>(null)
  const client = useRef<Client | null>(null)
  const running = useRef(new Set<AbortController>())
  const halted = useRef(false)

  useEffect(() => {
    if (previewAssistant) return
    let cancelled = false
    const connect = createMCPClient({ transport:new Experimental_WebMCPTransport({modelContext:modelContext()!}) })
    connect.then(c => {
      if (cancelled) return c.close()
      client.current = c
      setReady(true)
    }).catch(e => { if (!cancelled) setSetupError(e) })
    return () => { cancelled = true; void client.current?.close(); client.current = null }
  }, [attempt])

  useEffect(() => {
    const dialog = panel.current!
    const desktop = matchMedia('(min-width: 80rem)')
    function show() {
      dialog.close()
      if (assistantOpen) {
        if (desktop.matches) dialog.show()
        else dialog.showModal()
      }
    }
    show()
    desktop.addEventListener('change',show)
    return () => desktop.removeEventListener('change',show)
  }, [assistantOpen])

  const { messages, status, error, sendMessage, stop:cancel, addToolOutput, clearError, setMessages } = useChat({
    transport: new DefaultChatTransport({
      api: '/api/assistant',
      async prepareSendMessagesRequest({ messages }) {
        const [{ tools }, token] = await Promise.all([client.current!.listTools(), challenge()])
        return { body: { messages, tools, page:page(), locale }, headers: token ? { 'x-turnstile-token':token } : undefined }
      }
    }),
    sendAutomaticallyWhen: options => !halted.current && lastAssistantMessageIsCompleteWithToolCalls(options),
    async onToolCall({ toolCall }) {
      if (!toolCall.dynamic || halted.current) return
      const controller = new AbortController()
      const result = { tool:toolCall.toolName, toolCallId:toolCall.toolCallId }
      running.current.add(controller)
      try {
        const output = await client.current!.callTool({
          name:toolCall.toolName, arguments:toolCall.input as Record<string,unknown>, options:{ signal:controller.signal }
        })
        if (!controller.signal.aborted) void addToolOutput({ ...result, output:{ content:output.content, isError:output.isError } })
      } catch (cause) {
        if (!controller.signal.aborted) void addToolOutput({ ...result, state:'output-error', errorText:cause instanceof Error ? cause.message : String(cause) })
      } finally { running.current.delete(controller) }
    }
  })
  useEffect(() => {
    const list = conversation.current
    if (assistantOpen && list) list.scrollTop = list.scrollHeight
  }, [assistantOpen, messages])
  const busy = status === 'submitted' || status === 'streaming'
  let failure = (error || setupError)?.message
  if (failure) { try { failure = JSON.parse(failure).message ?? failure } catch { /* Plain transport error. */ } }

  async function stop() {
    halted.current = true
    for (const c of running.current) c.abort()
    stopTools()
    await cancel()
    setMessages(previous => previous.map(m => ({ ...m, parts:m.parts.map(p =>
      p.type === 'dynamic-tool' && p.state !== 'output-available' && p.state !== 'output-error'
        ? { type:'dynamic-tool' as const, toolName:p.toolName, toolCallId:p.toolCallId, state:'output-error' as const, input:p.input ?? {}, errorText:stopped } : p) })))
  }
  function ask(text:string) {
    if (!ready || busy || !text.trim() || failure) return
    halted.current = false
    if (previewAssistant) {
      setMessages(previous => [...previous, { id: crypto.randomUUID(), role: 'user', parts: [{ type: 'text', text: text.trim() }] }])
    } else {
      void sendMessage({ text:text.trim(), metadata:{ page:page() } })
    }
    setInput('')
  }

  function reset() {
    clearError()
    if (setupError) {
      setSetupError(undefined)
      setAttempt(value => value + 1)
    }
  }

  return <div data-assistant-open={assistantOpen || undefined} className="w-(--assistant-width) shrink-0">
    <dialog ref={panel} className={cn(
      'fixed inset-y-0 end-0 start-auto z-70 m-0 h-dvh max-h-dvh w-96 max-w-full',
      'flex-col bg-white p-0 text-default backdrop:bg-inverted/42 open:flex',
      'xl:sticky xl:border-s xl:border-default'
    )} onCancel={close} aria-label={t('assistant.title')}>
      <div className="flex h-15 items-center gap-0.5 px-5">
        <h2 className="grow font-sans font-medium">{t('assistant.title')}</h2>
        {!!messages.length && <button className="icon-button" aria-label={t('assistant.clear')} onClick={async () => { await stop(); clearError(); setMessages([]) }}><ListX size={20}/></button>}
        <button className="icon-button" aria-label={t('close')} onClick={close}><X size={20}/></button>
      </div>
      <div ref={conversation} className="flex-1 space-y-4 overflow-y-auto px-6 py-4 text-sm/6" aria-live="polite">
        {!messages.length && <>
          <p className="text-muted">{t(previewAssistant ? 'assistant.preview' : 'assistant.intro')}</p>
          <div className="flex flex-col items-start gap-2">{['search','returns','cart'].map(k => {
            const text = t('assistant.suggestions.' + k)
            return <button key={k} className="rounded-full bg-elevated px-3 py-1.5 font-medium" disabled={!ready || busy} onClick={() => ask(text)}>{text}</button>
          })}</div>
        </>}
        {messages.map(message => <Fragment key={message.id}><div className={cn(
          message.role === 'user'
            ? 'ms-auto w-fit max-w-full rounded-xl bg-elevated px-4 py-2 whitespace-pre-wrap'
            : 'space-y-2'
        )}>
          {message.parts.map((part,i) => {
            if (isTextUIPart(part)) return message.role === 'assistant'
              ? <Markdown key={i} value={part.text} streaming={part.state === 'streaming'} plugins={plugins}
                transformNode={contentImage} className="space-y-2 wrap-anywhere [&_a]:underline [&_li]:ms-4 [&_li]:list-disc"/>
              : part.text
            if (!isToolUIPart(part)) return null
            const name = getToolName(part)
            return <p key={i} className="text-xs text-muted">{part.state === 'output-error' ? (part.errorText === stopped ? t('assistant.stopped') : part.errorText) : t('agent.tools.' + name) || t('assistant.tool',{name})}</p>
          })}
        </div>
        {previewAssistant && message.parts[0]?.type === 'text' && <AssistantPreview text={message.parts[0].text}/>}
        </Fragment>)}
        {busy && <p className="animate-pulse text-muted">{t('assistant.thinking')}</p>}
      </div>
      <div className="p-6">
        {failure && <p role="alert" className="mb-2 rounded-lg bg-error/10 p-3 text-sm text-error">{failure}</p>}
        <form className="flex items-end gap-2 rounded-3xl bg-elevated p-2 ps-4" onSubmit={e => { e.preventDefault(); ask(input) }}>
          <textarea className={cn(
            'field-sizing-content max-h-36 min-w-0 flex-1 resize-none',
            'py-3 text-sm outline-none'
          )} rows={1} maxLength={ASSISTANT_LIMITS.text} value={input}
            placeholder={t(previewAssistant ? 'search.placeholder' : 'assistant.placeholder')} disabled={!ready || !!failure} onChange={e => setInput(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); ask(input) } }}/>
          <button className="shop-button size-11 rounded-full px-0"
            type={busy || failure ? 'button' : 'submit'}
            aria-label={t(busy ? 'agent.stop' : failure ? 'assistant.reset' : 'assistant.send')}
            onClick={busy ? stop : failure ? reset : undefined}
            disabled={!busy && !failure && (!input.trim() || !ready)}>
            {busy ? <Square size={16}/> : failure ? <RotateCcw size={18}/> : <ArrowUp size={20}/>}
          </button>
        </form>
      </div>
    </dialog>
  </div>
}
