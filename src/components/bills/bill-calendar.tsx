'use client'

import { useState } from 'react'
import { addMonths, differenceInCalendarMonths, eachDayOfInterval, endOfMonth, endOfWeek, format, isSameDay, isSameMonth, isToday, startOfMonth, startOfWeek } from 'date-fns'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { money } from '@/lib/format'
import { cn } from '@/lib/utils'

export interface CalendarPayment { id: number; name: string; dueDate: Date; amountPence: number; color: string }

const WEEK = { weekStartsOn: 1 } as const

/** A month of payments still to make. Picking a day filters the list beside it. */
export function BillCalendar({ payments, selected, onSelect, maxMonths }: {
  payments: CalendarPayment[]
  selected: Date | null
  onSelect: (day: Date | null) => void
  maxMonths: number
}) {
  // Late in a month there may be nothing left to pay, so open on the next payment
  const [offset, setOffset] = useState(() =>
    payments.length > 0 ? Math.max(0, differenceInCalendarMonths(payments[0].dueDate, new Date())) : 0)
  const month = addMonths(startOfMonth(new Date()), offset)
  const days = eachDayOfInterval({ start: startOfWeek(month, WEEK), end: endOfWeek(endOfMonth(month), WEEK) })
  const total = payments.filter((p) => isSameMonth(p.dueDate, month)).reduce((sum, p) => sum + p.amountPence, 0)

  function move(by: number) {
    setOffset(offset + by)
    onSelect(null)
  }

  return (
    <section aria-label="Bills calendar" className="rounded-3xl bg-card p-4 sm:p-5">
      <div className="mb-3 flex items-center justify-between pl-1.5">
        <div>
          <h2 className="text-xl font-semibold tracking-tight">{format(month, 'MMMM yyyy')}</h2>
          <p className="text-sm text-muted-foreground">{total > 0 ? `${money(total)} still to pay` : 'Nothing left to pay'}</p>
        </div>
        <div className="flex">
          <Button variant="ghost" size="icon" aria-label="Previous month" disabled={offset === 0} onClick={() => move(-1)}><ChevronLeft /></Button>
          <Button variant="ghost" size="icon" aria-label="Next month" disabled={offset === maxMonths} onClick={() => move(1)}><ChevronRight /></Button>
        </div>
      </div>
      <div className="grid grid-cols-7 text-center text-xs text-muted-foreground" aria-hidden>
        {days.slice(0, 7).map((d) => <span key={d.getTime()} className="py-1.5">{format(d, 'EEEEE')}</span>)}
      </div>
      <div className="grid grid-cols-7 gap-0.5">
        {days.map((day) => {
          if (!isSameMonth(day, month)) return <span key={day.getTime()} />
          const due = payments.filter((p) => isSameDay(p.dueDate, day))
          const active = selected !== null && isSameDay(day, selected)
          const sum = due.reduce((t, p) => t + p.amountPence, 0)
          return (
            <button
              key={day.getTime()} type="button" disabled={due.length === 0} aria-pressed={active}
              aria-label={`${format(day, 'd MMMM')}${due.length > 0 ? `: ${due.map((p) => p.name).join(', ')}, ${money(sum)}` : ''}`}
              onClick={() => onSelect(active ? null : day)}
              className={cn(
                'flex aspect-square min-h-11 w-full flex-col items-center justify-center gap-1 rounded-2xl text-sm',
                due.length > 0 ? 'bg-muted font-semibold hover:bg-accent' : 'text-muted-foreground',
                isToday(day) && !active && 'ring-2 ring-primary ring-inset',
                active && 'bg-primary text-primary-foreground hover:bg-primary',
              )}
            >
              {format(day, 'd')}
              <span className="flex h-1.5 gap-0.5">
                {due.slice(0, 3).map((p) => <span key={p.id} className="size-1.5 rounded-full" style={{ background: p.color }} />)}
              </span>
            </button>
          )
        })}
      </div>
    </section>
  )
}
