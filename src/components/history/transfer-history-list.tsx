'use client'

import { useState } from 'react'
import { format, isToday, isYesterday } from 'date-fns'
import { ArrowDownToLine, History, Undo2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Dot, EmptyState, PageHeader, Panel, Row, Rows } from '@/components/ui/page'
import { UndoButton } from '@/components/ledger/ledger-button'
import { BillIcon } from '@/components/bill-icon'
import { money, OUTSIDE } from '@/lib/format'

interface Entry {
  id: number
  sourceName: string
  destinationName: string
  amountPence: number
  description: string | null
  createdAt: Date
  kind: string | null
  undone: boolean
  color?: string
}

interface Props {
  entries: Entry[]
  spending: { potId: number; potName: string; amountPence: number; color: string }[]
  month: string
}

function dayLabel(date: Date): string {
  if (isToday(date)) return 'Today'
  if (isYesterday(date)) return 'Yesterday'
  return format(date, 'EEEE d MMMM yyyy')
}

function route({ sourceName, destinationName }: Entry): string {
  if (sourceName === OUTSIDE) return `Into ${destinationName}`
  if (destinationName === OUTSIDE) return `From ${sourceName}`
  return `${sourceName} to ${destinationName}`
}

function EntryIcon({ entry }: { entry: Entry }) {
  const Icon = entry.kind === 'deposit' ? ArrowDownToLine : entry.kind === 'reversal' ? Undo2 : null
  if (!Icon) return <BillIcon name={entry.description ?? ''} color={entry.color} />
  return (
    <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-full bg-secondary text-muted-foreground">
      <Icon className="size-[18px]" />
    </span>
  )
}

export function TransferHistoryList({ entries, spending, month }: Props) {
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')

  const shown = entries.filter((e) => {
    const day = format(e.createdAt, 'yyyy-MM-dd')
    return (!from || day >= from) && (!to || day <= to)
  })
  const days = new Map<string, Entry[]>()
  for (const entry of shown) {
    const key = format(entry.createdAt, 'yyyy-MM-dd')
    days.set(key, [...(days.get(key) ?? []), entry])
  }
  const maxSpend = Math.max(...spending.map((s) => s.amountPence), 1)

  if (entries.length === 0) {
    return (
      <>
        <PageHeader title="History" />
        <EmptyState icon={History} title="Nothing recorded yet">
          Mark a bill as paid or add money to a pot and it appears here, where you can also undo it.
        </EmptyState>
      </>
    )
  }

  return (
    <>
      <PageHeader title="History" description="Everything you have recorded, newest first" />

      <div className="grid items-start gap-6 lg:grid-cols-3">
        <div className="min-w-0 space-y-6 lg:col-span-2">
          <div className="flex flex-wrap items-end gap-3">
            <div className="min-w-0 flex-1 space-y-1.5 sm:max-w-44"><Label htmlFor="from-date">From</Label><Input id="from-date" type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></div>
            <div className="min-w-0 flex-1 space-y-1.5 sm:max-w-44"><Label htmlFor="to-date">To</Label><Input id="to-date" type="date" value={to} onChange={(e) => setTo(e.target.value)} /></div>
            {(from || to) && <Button variant="ghost" className="h-11" onClick={() => { setFrom(''); setTo('') }}>Show all</Button>}
          </div>
          {shown.length === 0 && <p className="rounded-3xl bg-card px-5 py-12 text-center text-sm text-muted-foreground">Nothing between these dates.</p>}
          {[...days].map(([day, list]) => (
            <section key={day}>
              <h2 className="mb-2 text-sm font-medium text-muted-foreground">{dayLabel(list[0].createdAt)}</h2>
              <Panel>
                <Rows>
                  {list.map((entry) => (
                    <Row
                      key={entry.id}
                      icon={<EntryIcon entry={entry} />}
                      title={entry.description ?? 'Transfer'}
                      detail={route(entry)}
                      muted={entry.undone || entry.kind === 'reversal'}
                      value={money(entry.amountPence)}
                      actions={entry.undone
                        ? <Badge variant="secondary">Undone</Badge>
                        : entry.kind !== null && entry.kind !== 'reversal' ? <UndoButton entryId={entry.id} /> : undefined}
                    />
                  ))}
                </Rows>
              </Panel>
            </section>
          ))}
        </div>

        <aside>
          {spending.length > 0 && (
            <Panel title="Paid from pots" meta={month}>
              <ul className="space-y-3.5 px-5 pb-5 text-sm sm:px-6">
                {spending.map((s) => (
                  <li key={s.potId}>
                    <div className="mb-1.5 flex items-center gap-2.5">
                      <Dot color={s.color} />
                      <span className="min-w-0 flex-1 truncate">{s.potName}</span>
                      <span className="font-medium">{money(s.amountPence)}</span>
                    </div>
                    <div className="h-1.5 rounded-full" style={{ width: `${(s.amountPence / maxSpend) * 100}%`, background: s.color }} aria-hidden />
                  </li>
                ))}
              </ul>
            </Panel>
          )}
        </aside>
      </div>
    </>
  )
}
