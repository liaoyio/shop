import { Combobox } from '@base-ui/react/combobox'
import { cn } from 'cn'
import { Check, ChevronDown } from 'lucide-react'
import { useShop } from '@/hooks/shop'

type Choice = { code: string, name: string, currency?: string, flag?: string }

interface LocaleSelectFieldProps {
  label: string
  items: Choice[]
  change: (code: string) => void
  open: boolean
  onOpenChange: (value: boolean) => void
}

export default function LocaleSelectField({ label, items, change, open, onOpenChange }: LocaleSelectFieldProps) {
  const { locale } = useShop()
  const value = items.find(item => item.code === locale)
  return <Combobox.Root open={open} onOpenChange={onOpenChange} items={items} value={value ?? null} itemToStringLabel={item => item.name}
    isItemEqualToValue={(item, selected) => item.code === selected.code} onValueChange={item => { if (item) change(item.code) }}>
    <div>
      <Combobox.Label className="mb-1.5 block text-sm font-medium text-toned">{label}</Combobox.Label>
      <Combobox.Trigger className="shop-field flex items-center gap-2">
        {value?.flag && <span aria-hidden="true">{value.flag}</span>}
        {value?.name}<ChevronDown className="ms-auto size-5 text-dimmed"/>
      </Combobox.Trigger>
    </div>
    <Combobox.Portal>
      <Combobox.Positioner sideOffset={6} className="z-100 w-(--anchor-width)">
        <Combobox.Popup className="rounded-lg bg-default p-1 text-sm shadow-lg ring ring-default">
          {items.length > 8 && <Combobox.Input className="w-full border-b border-default p-2" placeholder={label} aria-label={label}/>}
          <Combobox.List className="max-h-[min(16rem,var(--available-height))] overflow-auto">
            {(item: Choice) => <Combobox.Item key={item.code} value={item} className={cn(
              'flex cursor-pointer items-center gap-2 rounded-md p-2',
              'data-highlighted:bg-elevated'
            )}>
              {item.flag && <span aria-hidden="true">{item.flag}</span>}
              {item.name} {item.currency && <span className="text-[13px] text-muted">{item.currency}</span>}
              <Combobox.ItemIndicator className="ms-auto"><Check size={16}/></Combobox.ItemIndicator>
            </Combobox.Item>}
          </Combobox.List>
        </Combobox.Popup>
      </Combobox.Positioner>
    </Combobox.Portal>
  </Combobox.Root>
}
