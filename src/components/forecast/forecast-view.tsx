'use client'

import { useState, useMemo, Fragment } from 'react'
import { format, isSameMonth, isSameYear, startOfMonth } from 'date-fns'
import { ChevronDown } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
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
  rollover: boolean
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

function pence(n: number) {
  const abs = Math.abs(n) / 100
  return `${n < 0 ? '-' : ''}£${abs.toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

function periodLabel(startIso: string, endIso: string): string {
  const start = new Date(startIso)
  // periodEnd is the exclusive start of the next window — display one day before
  const end = new Date(new Date(endIso).getTime() - 86400000)

  if (isSameMonth(start, end) && isSameYear(start, end)) {
    return `${format(start, 'd')}–${format(end, 'd MMM yyyy')}`
  }
  if (isSameYear(start, end)) {
    return `${format(start, 'd MMM')} – ${format(end, 'd MMM yyyy')}`
  }
  return `${format(start, 'd MMM yyyy')} – ${format(end, 'd MMM yyyy')}`
}

export function ForecastView({ incomes, billsWithSplits, pots, accounts, debts }: Props) {
  const [expandedKey, setExpandedKey] = useState<string | null>(null)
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
        name: `${debt.name} (min. payment)`,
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
    return filtered.map((p) => ({ id: p.id, name: p.name, allocatedPence: p.allocatedPence, rollover: p.rollover }))
  }, [pots, activeMemberId, memberAccountIds])

  const { periods, forecastFrequency } = useMemo(() => {
    if (visibleIncomes.length === 0) {
      return { periods: [], forecastFrequency: 'monthly' as PayFrequency }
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
    const result = forecastPayPeriods(
      firstPeriodStart,
      freq,
      (start, end) => getIncomeInWindow(sources, start, end),
      enginePots,
      engineBills,
      PERIODS_PER_YEAR[freq],
    )

    return { periods: result, forecastFrequency: freq }
  }, [visibleIncomes, enginePots, engineBills, activeMemberId])

  const serializedPeriods = useMemo(
    () =>
      periods.map((p) => ({
        ...p,
        periodStart: p.periodStart.toISOString(),
        periodEnd: p.periodEnd.toISOString(),
        billsDue: p.billsDue.map((b) => ({ ...b, dueDate: b.dueDate.toISOString() })),
      })),
    [periods],
  )

  const freqLabel: Record<PayFrequency, string> = {
    weekly: 'weekly',
    biweekly: 'fortnightly',
    four_weekly: '4-weekly',
    monthly: 'monthly',
  }

  if (visibleIncomes.length === 0) {
    return (
      <div className="space-y-8">
        <div>
          <h1 className="t-h1">12-Month Forecast</h1>
        </div>
        <div className="flex flex-col items-center justify-center py-24 text-center">
          <p className="text-muted-foreground text-sm">
            {activeMemberId !== null ? 'No income found for this member.' : 'No income set up yet.'}
          </p>
          {activeMemberId === null && (
            <a href="/pay" className="mt-3 text-sm text-primary hover:underline">
              Set up income →
            </a>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="t-h1">12-Month Forecast</h1>
        <p className="t-body text-muted-foreground mt-1">
          {serializedPeriods.length} {freqLabel[forecastFrequency]} pay periods · projected cash flow
        </p>
      </div>

      <Card className="elevation-1 overflow-hidden">
        <CardHeader className="pb-0">
          <CardTitle className="t-h2">Pay Period Overview</CardTitle>
        </CardHeader>
        <CardContent className="p-0 mt-3">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/40">
                  <th className="text-left px-2 sm:px-4 py-2.5 font-medium text-muted-foreground">Period</th>
                  <th className="hidden sm:table-cell text-right px-4 py-2.5 font-medium text-muted-foreground">Pay</th>
                  <th className="hidden sm:table-cell text-right px-4 py-2.5 font-medium text-muted-foreground">Bills</th>
                  <th className="text-right px-2 sm:px-4 py-2.5 font-medium text-muted-foreground">Disposable</th>
                  <th className="w-8 px-2" />
                </tr>
              </thead>
              <tbody>
                {serializedPeriods.map((p, i) => {
                  const key = `${i}`
                  const isExpanded = expandedKey === key
                  const disposableNeg = p.disposableIncomePence < 0

                  return (
                    <Fragment key={key}>
                      <tr
                        className="border-b hover:bg-muted/30 cursor-pointer transition-colors"
                        onClick={() => setExpandedKey(isExpanded ? null : key)}
                      >
                        <td className="px-2 sm:px-4 py-2.5 font-medium">
                          {periodLabel(p.periodStart, p.periodEnd)}
                        </td>
                        <td className="hidden sm:table-cell px-4 py-2.5 text-right tabular-nums font-money">{pence(p.incomePence)}</td>
                        <td className="hidden sm:table-cell px-4 py-2.5 text-right tabular-nums text-muted-foreground font-money">
                          {p.totalBillsPence > 0 ? `-${pence(p.totalBillsPence)}` : '—'}
                        </td>
                        <td
                          className={`px-2 sm:px-4 py-2.5 text-right tabular-nums font-medium font-money ${
                            disposableNeg ? 'text-destructive' : 'text-[var(--color-success)]'
                          }`}
                        >
                          {pence(p.disposableIncomePence)}
                        </td>
                        <td className="px-2 py-2.5 text-center">
                          <ChevronDown
                            className={`h-4 w-4 text-muted-foreground transition-transform duration-150 ${
                              isExpanded ? 'rotate-180' : ''
                            }`}
                          />
                        </td>
                      </tr>
                      {isExpanded && (
                        <tr key={`${key}-detail`} className="bg-muted/20">
                          <td colSpan={5} className="px-6 py-3">
                            {p.billsDue.length === 0 ? (
                              <p className="text-sm text-muted-foreground">No bills due this period.</p>
                            ) : (
                              <div className="space-y-1.5">
                                {[...p.billsDue]
                                  .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
                                  .map((bill, j) => (
                                    <div key={j} className="flex items-center justify-between text-sm">
                                      <span>
                                        {bill.name}
                                        <span className="text-muted-foreground ml-2">
                                          {format(new Date(bill.dueDate), 'd MMM')}
                                        </span>
                                      </span>
                                      <span className="tabular-nums font-money">{pence(bill.amountPence)}</span>
                                    </div>
                                  ))}
                              </div>
                            )}
                            {p.potAllocationsPence > 0 && (
                              <div className="mt-3 pt-3 border-t space-y-1.5 text-sm">
                                {[
                                  { label: 'Pay', value: p.incomePence },
                                  { label: 'Set aside in pots', value: -p.potAllocationsPence },
                                  { label: 'Bills not covered by pots', value: -(p.directBillsPence + p.potShortfallPence) },
                                  { label: 'Disposable', value: p.disposableIncomePence },
                                ].map(({ label, value }) => (
                                  <div key={label} className="flex items-center justify-between">
                                    <span className="text-muted-foreground">{label}</span>
                                    <span className="tabular-nums font-money">{pence(value)}</span>
                                  </div>
                                ))}
                              </div>
                            )}
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  )
                })}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
