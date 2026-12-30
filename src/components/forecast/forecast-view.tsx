'use client'

import { useMemo, useState } from 'react'
import { format, isSameMonth, isSameYear, startOfMonth, subDays } from 'date-fns'
import { ChartNoAxesColumn, ChevronDown } from 'lucide-react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { EmptyState, PageHeader, Panel, Stat } from '@/components/ui/page'
import { money } from '@/lib/format'
import { cn } from '@/lib/utils'
import { useMember } from '@/lib/context/member-context'
import { forecastPayPeriods } from '@/lib/engine/forecast'
import { getIncomeInWindow } from '@/lib/engine/income'
import { getCurrentPayWindow } from '@/lib/engine/paycheck'
import type { PayFrequency, BillFrequency, Pot, Bill } from '@/lib/engine/types'

const PERIODS_PER_YEAR: Record<PayFrequency, number> = {
  weekly: 52,
  biweekly: 26,
  four_weekly: 13,
  monthly: 12,
}

interface IncomeRow {
  id: number
  name: string
  amountPence: number
  frequency: string
  nextPayDate: string
  memberId: number | null
}

interface BillWithSplits {
  id: number
  name: string
  amountPence: number
  frequency: string
  potId: number | null
  accountId: number | null
  nextDueDate: string
  splits: { memberId: number; percentage: number }[]
}

interface PotRow {
  id: number
  name: string
  allocatedPence: number
  accountId: number | null
}

interface AccountRow {
  id: number
  ownerId: number | null
  shares: { memberId: number }[]
}

interface DebtRow {
  id: number
  name: string
  minimumPaymentPence: number
  paymentDueDate: string | null
  accountId: number | null
  potId: number | null
  memberId: number | null
}

interface Props {
  incomes: IncomeRow[]
  billsWithSplits: BillWithSplits[]
  pots: PotRow[]
  accounts: AccountRow[]
  debts: DebtRow[]
}

/** `end` is the start of the next period, so the label stops a day earlier. */
function periodLabel(start: Date, end: Date): string {
  const last = subDays(end, 1)
  if (start.getDate() === 1 && isSameMonth(start, last)) return format(start, 'MMMM yyyy')
  return isSameYear(start, last)
    ? `${format(start, 'd MMM')} – ${format(last, 'd MMM yyyy')}`
    : `${format(start, 'd MMM yyyy')} – ${format(last, 'd MMM yyyy')}`
}

export function ForecastView({ incomes, billsWithSplits, pots, accounts, debts }: Props) {
  const [openIndex, setOpenIndex] = useState<number | null>(null)
  const { activeMemberId } = useMember()

  const memberAccountIds = useMemo(() => {
    if (activeMemberId === null) return null
    const ids = new Set<number>()
    for (const a of accounts) {
      if (a.ownerId === activeMemberId || a.shares.some((s) => s.memberId === activeMemberId)) {
        ids.add(a.id)
      }
    }
    return ids
  }, [accounts, activeMemberId])

  const potAccountIdMap = useMemo(
    () => new Map(pots.map((p) => [p.id, p.accountId])),
    [pots],
  )

  const visibleIncomes = useMemo(() => {
    if (activeMemberId === null) return incomes
    return incomes.filter((i) => i.memberId === activeMemberId || i.memberId === null)
  }, [incomes, activeMemberId])

  const engineBills = useMemo((): Bill[] => {
    const regularBills = billsWithSplits.flatMap((bill) => {
      const nextDueDate = new Date(bill.nextDueDate)
      const frequency = bill.frequency as BillFrequency

      if (activeMemberId === null) {
        return [{ id: bill.id, name: bill.name, amountPence: bill.amountPence, frequency, potId: bill.potId, accountId: bill.accountId, nextDueDate }]
      }

      if (bill.splits.length > 0) {
        const split = bill.splits.find((s) => s.memberId === activeMemberId)
        if (!split) return []
        return [{ id: bill.id, name: bill.name, amountPence: Math.round(bill.amountPence * split.percentage / 100), frequency, potId: bill.potId, accountId: bill.accountId, nextDueDate }]
      }

      const billAcctId = bill.accountId ?? (bill.potId !== null ? (potAccountIdMap.get(bill.potId) ?? null) : null)
      if (billAcctId !== null && !memberAccountIds!.has(billAcctId)) return []
      return [{ id: bill.id, name: bill.name, amountPence: bill.amountPence, frequency, potId: bill.potId, accountId: bill.accountId, nextDueDate }]
    })

    const today = new Date()
    const debtBills = debts.flatMap((debt) => {
      if (activeMemberId !== null && debt.memberId !== activeMemberId) return []
      const nextDueDate = debt.paymentDueDate ? new Date(debt.paymentDueDate) : today
      return [{
        id: -(debt.id),
        name: `${debt.name} payment`,
        amountPence: debt.minimumPaymentPence,
        frequency: 'monthly' as BillFrequency,
        potId: debt.potId,
        accountId: debt.accountId,
        nextDueDate,
      }]
    })

    return [...regularBills, ...debtBills]
  }, [billsWithSplits, debts, activeMemberId, memberAccountIds, potAccountIdMap])

  const enginePots = useMemo((): Pot[] => {
    const filtered =
      activeMemberId === null
        ? pots
        : pots.filter((p) => p.accountId === null || memberAccountIds!.has(p.accountId))
    return filtered.map((p) => ({ id: p.id, name: p.name, allocatedPence: p.allocatedPence }))
  }, [pots, activeMemberId, memberAccountIds])

  const periods = useMemo(() => {
    if (visibleIncomes.length === 0) {
      return []
    }

    // All members: 12 calendar months. One member: a year of their pay periods.
    const primaryIncome = activeMemberId === null ? undefined : visibleIncomes[0]
    const freq = (primaryIncome?.frequency ?? 'monthly') as PayFrequency
    const firstPeriodStart = primaryIncome
      ? getCurrentPayWindow(new Date(primaryIncome.nextPayDate), freq).windowStart
      : startOfMonth(new Date())

    const sources = visibleIncomes.map((i) => ({
      amountPence: i.amountPence,
      frequency: i.frequency as PayFrequency,
      nextPayDate: new Date(i.nextPayDate),
    }))
    return forecastPayPeriods(
      firstPeriodStart,
      freq,
      (start, end) => getIncomeInWindow(sources, start, end),
      enginePots,
      engineBills,
      PERIODS_PER_YEAR[freq],
    )
  }, [visibleIncomes, enginePots, engineBills, activeMemberId])

  if (periods.length === 0) {
    return (
      <>
        <PageHeader title="Forecast" />
        <EmptyState
          icon={ChartNoAxesColumn}
          title={activeMemberId !== null ? 'No income for this member' : 'Add your income first'}
          action={<Button asChild><Link href="/pay">Add income</Link></Button>}
        >
          The forecast needs to know what comes in before it can show what is left.
        </EmptyState>
      </>
    )
  }

  const yearLeft = periods.reduce((sum, p) => sum + p.disposableIncomePence, 0)
  const tightest = periods.reduce((min, p) => (p.disposableIncomePence < min.disposableIncomePence ? p : min))
  const scale = Math.max(...periods.map((p) => Math.max(p.incomePence, p.incomePence - p.disposableIncomePence)), 1)

  return (
    <>
      <PageHeader title="Forecast" description="What should be left from each pay over the next year" />

      <Panel className="mb-6 p-4 sm:p-6">
        <div className="grid gap-4 sm:grid-cols-3">
          <Stat label="Left over in a year" value={money(yearLeft)} tone={yearLeft < 0 ? 'negative' : undefined} />
          <Stat label="A typical period" value={money(Math.round(yearLeft / periods.length))} />
          <Stat
            label="Tightest period" value={money(tightest.disposableIncomePence)}
            detail={periodLabel(tightest.periodStart, tightest.periodEnd)}
            tone={tightest.disposableIncomePence < 0 ? 'negative' : undefined}
          />
        </div>

        <div className="mt-8 flex h-48 items-end gap-0.5 border-b sm:h-56 sm:gap-2">
          {periods.map((p, i) => {
            const out = p.incomePence - p.disposableIncomePence
            const over = Math.max(0, -p.disposableIncomePence)
            const label = `${periodLabel(p.periodStart, p.periodEnd)}: ${money(out)} going out, ${money(p.disposableIncomePence)} left over`
            return (
              <button
                key={i} type="button" title={label} aria-label={label} aria-pressed={openIndex === i}
                onClick={() => setOpenIndex(openIndex === i ? null : i)}
                className={cn('group flex h-full min-w-0 flex-1 flex-col justify-end gap-0.5 rounded-t-md', openIndex === i ? 'bg-accent' : 'hover:bg-muted')}
              >
                {over > 0
                  ? <span className="mx-auto w-full max-w-10 rounded-t bg-destructive" style={{ height: `${(over / scale) * 100}%` }} />
                  : <span className="mx-auto w-full max-w-10 rounded-t bg-primary" style={{ height: `${(p.disposableIncomePence / scale) * 100}%` }} />}
                <span className="mx-auto w-full max-w-10 bg-muted-foreground/35" style={{ height: `${((out - over) / scale) * 100}%` }} />
              </button>
            )
          })}
        </div>
        <div className="mt-2 flex gap-0.5 text-xs text-muted-foreground sm:gap-2" aria-hidden>
          {periods.map((p, i) => (
            <span key={i} className="min-w-0 flex-1 text-center">
              {(periods.length <= 13 || i % Math.ceil(periods.length / 12) === 0) && format(p.periodStart, periods.length <= 13 ? 'MMM' : 'MMMMM')}
            </span>
          ))}
        </div>
        <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted-foreground">
          <li className="flex items-center gap-2"><span className="size-2.5 rounded-sm bg-primary" /> Left over</li>
          <li className="flex items-center gap-2"><span className="size-2.5 rounded-sm bg-muted-foreground/35" /> Pots, bills and debts</li>
          {periods.some((p) => p.disposableIncomePence < 0) && <li className="flex items-center gap-2"><span className="size-2.5 rounded-sm bg-destructive" /> More than your pay</li>}
        </ul>
      </Panel>

      <Panel>
        <ul className="divide-y">
          {periods.map((p, i) => {
            const open = openIndex === i
            const lines = [
              { label: 'Pay', value: p.incomePence },
              { label: 'Set aside in pots', value: -p.potAllocationsPence },
              { label: 'Bills not covered by pots', value: -(p.directBillsPence + p.potShortfallPence) },
            ].filter((l) => l.value !== 0)
            return (
              <li key={i}>
                <button
                  type="button" aria-expanded={open} onClick={() => setOpenIndex(open ? null : i)}
                  className="flex w-full items-center gap-3 px-4 py-3.5 text-left text-sm hover:bg-muted sm:px-5"
                >
                  <span className="min-w-0 flex-1 font-medium">{periodLabel(p.periodStart, p.periodEnd)}</span>
                  <span className="hidden text-muted-foreground sm:block">{money(p.incomePence)} pay</span>
                  <span className={cn('w-28 text-right font-semibold', p.disposableIncomePence < 0 && 'text-destructive')}>{money(p.disposableIncomePence)}</span>
                  <ChevronDown className={cn('size-4 shrink-0 text-muted-foreground transition-transform', open && 'rotate-180')} />
                </button>
                {open && (
                  <div className="grid gap-6 border-t bg-muted px-4 py-5 text-sm sm:grid-cols-2 sm:px-5">
                    <div>
                      <h3 className="mb-2 font-semibold">How it adds up</h3>
                      <dl className="space-y-1.5">
                        {lines.map((l) => <div key={l.label} className="flex justify-between gap-3"><dt className="text-muted-foreground">{l.label}</dt><dd>{money(l.value)}</dd></div>)}
                        <div className="flex justify-between gap-3 border-t pt-1.5 font-semibold"><dt>Left over</dt><dd>{money(p.disposableIncomePence)}</dd></div>
                      </dl>
                    </div>
                    <div>
                      <h3 className="mb-2 font-semibold">Bills due</h3>
                      {p.billsDue.length === 0 && <p className="text-muted-foreground">None.</p>}
                      <ul className="space-y-1.5">
                        {[...p.billsDue].sort((a, b) => a.dueDate.getTime() - b.dueDate.getTime()).map((b, j) => (
                          <li key={j} className="flex justify-between gap-3">
                            <span className="min-w-0 truncate">{b.name} <span className="text-muted-foreground">{format(b.dueDate, 'd MMM')}</span></span>
                            <span>{money(b.amountPence)}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      </Panel>
    </>
  )
}
