import { Link } from '@tanstack/react-router'
import { useShop } from '@/hooks/shop'

export function Logo({ onClick }: { onClick?: () => void }) {
  const { t } = useShop()
  return <Link to="/{-$locale}" aria-label={t('header.home')} onClick={onClick}
    className="flex items-end gap-1 rounded-md font-heading text-xl font-bold">
    <img src="/tanstack.png" alt="" width="32" height="32"/>Shop
  </Link>
}
