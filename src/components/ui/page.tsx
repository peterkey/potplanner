import type { LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'

export function Page({ children }: { children: React.ReactNode }) {
  return <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-8 sm:py-10">{children}</div>
}

export function PageHeader({ title, description, action }: {
  title: string
  description?: React.ReactNode
  action?: React.ReactNode
}) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-4 sm:mb-8">
      <div className="min-w-0">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{title}</h1>
        {description && <p className="mt-1.5 text-sm text-muted-foreground sm:text-base">{description}</p>}
      </div>
      {action && <div className="flex flex-wrap items-center gap-2">{action}</div>}
    </header>
  )
}

export function Panel({ title, meta, action, children, className }: {
  title?: React.ReactNode
  meta?: React.ReactNode
  action?: React.ReactNode
  children: React.ReactNode
  className?: string
}) {
  return (
    <section className={cn('min-w-0 overflow-hidden rounded-3xl bg-card', className)}>
      {(title || action) && (
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-5 pt-5 pb-3 sm:px-6">
          <div className="min-w-0">
            <h2 className="text-xl font-semibold tracking-tight">{title}</h2>
            {meta && <p className="mt-0.5 text-sm text-muted-foreground">{meta}</p>}
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  )
}

export function Rows({ children, className }: { children: React.ReactNode; className?: string }) {
  return <ul className={cn('py-1.5', className)}>{children}</ul>
}

/** One line of a list. On a phone the actions drop below the text. */
export function Row({ icon, title, detail, value, valueDetail, actions, inlineActions, muted }: {
  icon?: React.ReactNode
  title: React.ReactNode
  detail?: React.ReactNode
  value?: React.ReactNode
  valueDetail?: React.ReactNode
  actions?: React.ReactNode
  /** Keep the actions beside the text on a phone: for a single small button */
  inlineActions?: boolean
  muted?: boolean
}) {
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-2 px-5 py-2.5 sm:flex-nowrap sm:px-6">
      {icon}
      <div className={cn('min-w-0 flex-1', muted && 'opacity-60')}>
        <p className="truncate text-base font-semibold">{title}</p>
        {detail && <p className="text-sm text-muted-foreground">{detail}</p>}
      </div>
      {value !== undefined && (
        <div className={cn('shrink-0 text-right', muted && 'opacity-60')}>
          <p className="text-base font-semibold">{value}</p>
          {valueDetail && <p className="text-sm text-muted-foreground">{valueDetail}</p>}
        </div>
      )}
      {actions && (
        <div className={cn('flex items-center gap-1', !inlineActions && 'max-sm:w-full', !inlineActions && icon && 'max-sm:pl-13')}>
          {actions}
        </div>
      )}
    </li>
  )
}

export function Stat({ label, value, detail, tone }: {
  label: string
  value: React.ReactNode
  detail?: React.ReactNode
  tone?: 'negative'
}) {
  return (
    <div className="min-w-0">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className={cn('mt-0.5 font-display text-2xl font-semibold tracking-tight sm:text-3xl', tone && 'text-destructive')}>{value}</p>
      {detail && <p className="mt-0.5 text-sm text-muted-foreground">{detail}</p>}
    </div>
  )
}

export function Dot({ color }: { color: string }) {
  return <span aria-hidden className="inline-block size-2.5 shrink-0 rounded-full" style={{ background: color }} />
}

export function Meter({ value, label, color = 'var(--primary)' }: { value: number; label: string; color?: string }) {
  const pct = Math.max(0, Math.min(100, value))
  return (
    <div
      role="progressbar" aria-label={label} aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}
      className="h-3 overflow-hidden rounded-full bg-secondary"
    >
      <div className="h-full rounded-full transition-[width] duration-500" style={{ width: `${pct}%`, background: color }} />
    </div>
  )
}

export function EmptyState({ icon: Icon, title, children, action }: {
  icon: LucideIcon
  title: string
  children: React.ReactNode
  action?: React.ReactNode
}) {
  return (
    <div className="flex flex-col items-center rounded-3xl bg-card px-6 py-16 text-center">
      <div className="mb-4 flex size-14 items-center justify-center rounded-full bg-hero text-hero-foreground">
        <Icon className="size-5" />
      </div>
      <h2 className="text-xl font-semibold">{title}</h2>
      <p className="mt-1 max-w-sm text-sm text-muted-foreground">{children}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}
