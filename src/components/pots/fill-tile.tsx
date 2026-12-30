import { cn } from '@/lib/utils'

/** A tile that holds liquid up to `level` percent: a pot draining, or a goal filling. */
export function FillTile({ color, level, children, className }: {
  color: string
  level: number
  children: React.ReactNode
  className?: string
}) {
  const height = Math.max(0, Math.min(100, level))
  const liquid = `color-mix(in oklab, ${color} 42%, var(--card))`
  return (
    <div
      className={cn('relative isolate overflow-hidden rounded-3xl', className)}
      style={{ background: `color-mix(in oklab, ${color} 14%, var(--card))` }}
    >
      {height > 0 && (
        <div aria-hidden className="absolute inset-x-0 bottom-0 -z-10 transition-[height] duration-700" style={{ height: `${height}%`, background: liquid }}>
          {height < 100 && (
            <svg className="absolute inset-x-0 bottom-full -mb-px h-3 w-full" viewBox="0 0 400 12" preserveAspectRatio="none">
              <path d="M0 12V6q50-9 100 0t100 0 100 0 100 0v6z" fill={liquid} />
            </svg>
          )}
        </div>
      )}
      {children}
    </div>
  )
}
