import { NameIcon } from '@/components/bill-icon'
import { FillTile } from '@/components/pots/fill-tile'
import { Money } from '@/components/ui/money'
import { money } from '@/lib/format'
import { PiggyBank } from 'lucide-react'

/** A pot as an object: its level is how much is left. */
export function PotTile({ name, leftPence, totalPence, color, menu, className }: {
  name: string
  leftPence: number
  totalPence: number
  color: string
  menu?: React.ReactNode
  className?: string
}) {
  return (
    <FillTile color={color} level={totalPence > 0 ? (leftPence / totalPence) * 100 : 0} className={className}>
      <div className="flex h-full flex-col justify-between p-4 sm:p-5">
        <div className="flex items-center gap-2">
          <NameIcon name={name} fallback={PiggyBank} className="size-5 shrink-0" />
          <h3 className="min-w-0 flex-1 truncate text-lg leading-tight font-semibold">{name}</h3>
          {menu}
        </div>
        <div>
          <p className="font-display text-2xl leading-none font-bold tracking-tight sm:text-3xl"><Money pence={Math.abs(leftPence)} /></p>
          <p className={leftPence < 0 ? 'mt-1 text-sm font-semibold text-destructive' : 'mt-1 text-sm'}>
            {leftPence < 0 ? 'overspent' : `left of ${money(totalPence)}`}
          </p>
        </div>
      </div>
    </FillTile>
  )
}
