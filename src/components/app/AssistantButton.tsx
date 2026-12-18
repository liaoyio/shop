import { useEventListener } from 'ahooks'
import { cn } from 'cn'
import { MessageCircle } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useStore } from 'zustand'
import { useShop } from '@/hooks/shop'
import { modelContext } from '@/hooks/tools'
import { previewAssistant } from '@/lib/config'

export function AssistantButton() {
  const { t, assistant } = useShop()
  const [supported, setSupported] = useState(previewAssistant)
  const state = useStore(assistant)
  useEffect(() => {
    if (previewAssistant) return
    const model = modelContext()
    setSupported(!!(model?.getTools && model.executeTool))
  }, [])
  useEventListener('keydown', event => {
    if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== 'i') return
    event.preventDefault()
    assistant.setState(state === 'open' ? 'closed' : 'open')
  }, { enable: supported })
  if (!supported || state === 'open') return null
  return <div className="sticky bottom-(--buy-bar-height) z-40 h-0 transition-[bottom]">
    <button className={cn(
      'absolute end-6 bottom-6 grid size-11 place-items-center rounded-full',
      'bg-inverted text-inverted'
    )} aria-label={t('assistant.open')} aria-haspopup="dialog" onClick={() => assistant.setState('open')}>
      <MessageCircle size={20}/>
    </button>
  </div>
}
