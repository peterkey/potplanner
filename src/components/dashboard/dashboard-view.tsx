'use client'

import { useMember } from '@/lib/context/member-context'
import { calculatePayWindowAllocations, getCurrentPayWindow, getWindowEnd, type PayFrequency, type Account, type Pot } from '@/lib/engine/paycheck'
import type { Bill as EngineBill, BillFrequency } from '@/lib/engine/types'
import { getIncomeInWindow } from '@/lib/engine/income'
import { getPeriodsUntilDate, getSavingsContributionPerPeriod } from '@/lib/engine/savings'
import { potColorMap } from '@/lib/palette'
import { getUpcomingBills } from '@/lib/engine/upcoming'
import { money, plural } from '@/lib/format'
import { format, startOfMonth, subDays } from 'date-fns'
import { ArrowRight, Banknote, CalendarCheck } from 'lucide-react'
import Link from 'next/link'
import { BillIcon } from '@/components/bill-icon'
import { MarkPaidButton } from '@/components/ledger/ledger-button'
import { Dot, EmptyState, Meter, PageHeader, Panel, Row, Rows } from '@/components/ui/page'

const UPCOMING_DAYS = 14
const MAX_UPCOMING = 6

function SeeAll({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">
      {children} <ArrowRight className="size-3.5" />
    </Link>
  )
}

interface Split {
  id: number
  memberId: number
  memberName: string
  percentage: number
}

interface BillWithSplits {
  id: number
  name: string
  amountPence: number
  frequency: string
  potId: number | null
  accountId: number | null
  nextDueDate: string
  splits: Split[]
}

interface DebtRow {
  id: number
  name: string
  balancePence: number
  interestRate: number
  minimumPaymentPence: number
  accountId: number | null
  potId: number | null
  paymentDueDate: string | null
  memberId: number | null
}

interface PotRow {
  id: number
  name: string
  accountId: number | null
}

interface AccountRow {
  id: number
  name: string
  ownerId: number | null
  shares: Array<{ memberId: number }>
}

interface IncomeRow {
  id: number
  name: string
  amountPence: number
  frequency: string
  nextPayDate: string
  memberId: number | null
}

interface SavingsGoalRow {
  id: number
  name: string
  targetPence: number
  savedPence: number
  goalDate: string | null
  members: Array<{ memberId: number; memberName: string; percentage: number }>
}

interface DashboardViewProps {
  billsWithSplits: BillWithSplits[]
  pots: PotRow[]
  accounts: AccountRow[]
  debts: DebtRow[]
  incomes: IncomeRow[]
  savingsGoals: SavingsGoalRow[]
}

export function DashboardView({ billsWithSplits, pots, accounts, debts, incomes, savingsGoals }: DashboardViewProps) {
  const { activeMemberId } = useMember()

  // Incomes visible to the active member: member-specific ones + unlinked (household) ones
  const visibleIncomes = activeMemberId
    ? incomes.filter((i) => i.memberId === activeMemberId || i.memberId === null)
    : incomes

  const today = new Date()
  // With all members selected, or none of this member's income to set a pay
  // period, use the current calendar month. Otherwise use the pay period of the
  // member's first income.
  const primaryIncome = activeMemberId === null ? undefined : visibleIncomes[0]
  const frequency = (primaryIncome?.frequency ?? 'monthly') as PayFrequency
  const windowStart = primaryIncome
    ? getCurrentPayWindow(new Date(primaryIncome.nextPayDate), frequency).windowStart
    : startOfMonth(today)
  const windowEnd = getWindowEnd(windowStart, frequency) // exclusive

  const payPence = getIncomeInWindow(
    visibleIncomes.map((i) => ({
      amountPence: i.amountPence,
      frequency: i.frequency as PayFrequency,
      nextPayDate: new Date(i.nextPayDate),
    })),
    windowStart,
    windowEnd,
  )

  const memberAccountIds = activeMemberId !== null
    ? new Set(
        accounts
          .filter((a) => a.ownerId === activeMemberId || a.shares.some((s) => s.memberId === activeMemberId))
          .map((a) => a.id)
      )
    : null

  const potAccountIdMap = new Map(pots.map((p) => [p.id, p.accountId]))

  // Apply member filter: adjust bill amounts to member's share, exclude bills outside member's accounts
  const memberBills: EngineBill[] = billsWithSplits.flatMap((bill) => {
    if (activeMemberId === null) {
      return [{
        id: bill.id, name: bill.name, amountPence: bill.amountPence,
        frequency: bill.frequency as BillFrequency, potId: bill.potId, accountId: bill.accountId,
        nextDueDate: new Date(bill.nextDueDate),
      }]
    }
    if (bill.splits.length > 0) {
      const split = bill.splits.find((s) => s.memberId === activeMemberId)
      if (!split) return []
      return [{
        id: bill.id, name: bill.name,
        amountPence: Math.round(bill.amountPence * split.percentage / 100),
        frequency: bill.frequency as BillFrequency, potId: bill.potId, accountId: bill.accountId,
        nextDueDate: new Date(bill.nextDueDate),
      }]
    }
    // No splits: only include if the bill lives in the member's account (or is floating)
    const acctId = bill.accountId ?? (bill.potId !== null ? potAccountIdMap.get(bill.potId) ?? null : null)
    if (acctId !== null && !memberAccountIds!.has(acctId)) return []
    return [{
      id: bill.id, name: bill.name, amountPence: bill.amountPence,
      frequency: bill.frequency as BillFrequency, potId: bill.potId, accountId: bill.accountId,
      nextDueDate: new Date(bill.nextDueDate),
    }]
  })

  // Filter debts by member when a member is selected
  const visibleDebts = activeMemberId
    ? debts.filter((d) => d.memberId === activeMemberId)
    : debts

  const linkedDebts = visibleDebts.filter((d) => d.accountId !== null || d.potId !== null)
  const debtBills: EngineBill[] = linkedDebts.map((d) => ({
    id: -(d.id),
    name: `${d.name} payment`,
    amountPence: d.minimumPaymentPence,
    frequency: 'monthly' as BillFrequency,
    potId: d.potId,
    accountId: d.accountId,
    nextDueDate: d.paymentDueDate ? new Date(d.paymentDueDate) : new Date(windowStart),
  }))

  const engineBills = [...memberBills, ...debtBills]
  const engineAccounts: Account[] = accounts.map((a) => ({ id: a.id, name: a.name }))
  const enginePots: Pot[] = pots.map((p) => ({ id: p.id, name: p.name, accountId: p.accountId }))

  const allocation = calculatePayWindowAllocations(windowStart, frequency, engineAccounts, enginePots, engineBills)

  const totalDebtPence = visibleDebts.reduce((s, d) => s + d.balancePence, 0)

  // Savings commitments for this member's dashboard
  const memberFrequency = (visibleIncomes[0]?.frequency ?? 'monthly') as PayFrequency
  const savingsCommitments = savingsGoals
    .filter((g) => g.goalDate !== null)
    .flatMap((g) => {
      const goalDate = new Date(g.goalDate!)
      const periods = getPeriodsUntilDate(goalDate, memberFrequency)
      if (activeMemberId !== null) {
        const contrib = g.members.find((m) => m.memberId === activeMemberId)
        if (!contrib) return []
        const perPeriod = getSavingsContributionPerPeriod(g.targetPence, g.savedPence, contrib.percentage, periods)
        if (perPeriod <= 0) return []
        return [{ id: g.id, name: g.name, perPeriodPence: perPeriod, goalDate }]
      }
      // All members: sum all contributors' per-period amounts
      const total = g.members.reduce((s, m) => {
        return s + getSavingsContributionPerPeriod(g.targetPence, g.savedPence, m.percentage, periods)
      }, 0)
      if (total <= 0) return []
      return [{ id: g.id, name: g.name, perPeriodPence: total, goalDate }]
    })

  const remaining = payPence - allocation.totalNeededPence

  if (visibleIncomes.length === 0) {
    return (
      <>
        <PageHeader title="Overview" />
        <EmptyState icon={Banknote} title="No income for this member">
          Choose Everyone, or add an income for this member on the Income page.
        </EmptyState>
      </>
    )
  }

  const colors = potColorMap(pots)
  const allPots = [...allocation.accountAllocations.flatMap((a) => a.pots), ...allocation.unassignedPots]
  const potTotal = allPots.reduce((sum, p) => sum + p.totalPence, 0)
  const segments = [
    ...allPots
      .filter((p) => p.totalPence > 0)
      .map((p) => ({ key: `pot-${p.potId}`, label: p.potName, pence: p.totalPence, color: colors.get(p.potId)! })),
    { key: 'other', label: 'Bills outside pots', pence: allocation.totalNeededPence - potTotal, color: 'var(--pot-other)' },
  ].filter((x) => x.pence > 0)
  const barTotal = Math.max(payPence, allocation.totalNeededPence, 1)

  const shares = new Map(memberBills.map((b) => [b.id, b.amountPence]))
  const upcoming = getUpcomingBills(billsWithSplits.filter((b) => shares.has(b.id)), today, UPCOMING_DAYS)

  const transfers = [
    ...allocation.accountAllocations.map((a) => ({
      key: `account-${a.accountId}`, name: a.accountName, totalPence: a.totalPence, pots: a.pots, bills: a.directBills,
    })),
    {
      key: 'unassigned', name: 'No account', pots: allocation.unassignedPots, bills: allocation.unlinkedBills,
      totalPence: allocation.unassignedPots.reduce((sum, p) => sum + p.totalPence, 0)
        + allocation.unlinkedBills.reduce((sum, b) => sum + b.amountPence, 0),
    },
  ].filter((t) => t.totalPence > 0)

  return (
    <>
      <PageHeader
        title="Overview"
        description={activeMemberId === null
          ? format(today, 'MMMM yyyy')
          : `${format(windowStart, 'd MMM')} → ${format(subDays(windowEnd, 1), 'd MMM yyyy')}`}
      />

      <div className="grid gap-4 lg:grid-cols-3 lg:gap-6">
        <section className="flex flex-col justify-between gap-8 rounded-2xl bg-hero p-5 text-hero-foreground sm:p-7 lg:col-span-2">
          <div>
            <p className="text-hero-muted">{remaining < 0 ? 'Short by' : 'Left after bills'}</p>
            <p className="mt-1 text-4xl font-semibold tracking-tight sm:text-6xl">{money(Math.abs(remaining))}</p>
          </div>
          <dl className="grid grid-cols-2 gap-4 border-t border-white/15 pt-5">
            <div>
              <dt className="text-sm text-hero-muted">Pay</dt>
              <dd className="mt-0.5 text-lg font-semibold sm:text-xl">{money(payPence)}</dd>
            </div>
            <div>
              <dt className="text-sm text-hero-muted">Bills and debts</dt>
              <dd className="mt-0.5 text-lg font-semibold sm:text-xl">{money(allocation.totalNeededPence)}</dd>
            </div>
          </dl>
        </section>

        <Panel title="Where it goes" className="flex flex-col">
          <div className="flex-1 px-4 pb-5 sm:px-5">
            <div className="flex h-3 gap-0.5 overflow-hidden rounded-full bg-secondary" aria-hidden>
              {segments.map((x) => (
                <div key={x.key} title={`${x.label}: ${money(x.pence)}`} style={{ width: `${(x.pence / barTotal) * 100}%`, background: x.color }} />
              ))}
            </div>
            <ul className="mt-4 space-y-2.5 text-sm">
              {segments.map((x) => (
                <li key={x.key} className="flex items-center gap-2.5">
                  <Dot color={x.color} />
                  <span className="min-w-0 flex-1 truncate">{x.label}</span>
                  <span className="font-medium">{money(x.pence)}</span>
                </li>
              ))}
              {segments.length === 0 && <li className="text-muted-foreground">No bills this period.</li>}
            </ul>
          </div>
        </Panel>

        <div className="min-w-0 space-y-4 lg:col-span-2 lg:space-y-6">
        <Panel
          title="Due in the next two weeks"
          action={<SeeAll href="/bills">All bills</SeeAll>}
        >
          {upcoming.length === 0 ? (
            <p className="flex items-center gap-3 border-t px-4 py-8 text-sm text-muted-foreground sm:px-5">
              <CalendarCheck className="size-5" /> Nothing due.
            </p>
          ) : (
            <Rows>
              {upcoming.slice(0, MAX_UPCOMING).map(({ bill, dueDate, isNext, overdue }) => (
                <Row
                  key={`${bill.id}-${dueDate.getTime()}`}
                  icon={<BillIcon name={bill.name} />}
                  title={bill.name}
                  detail={<span className={overdue ? 'text-warning' : undefined}>{overdue ? 'Was due' : 'Due'} {format(dueDate, 'EEE d MMM')}</span>}
                  value={money(shares.get(bill.id)!)}
                  actions={isNext ? <MarkPaidButton billId={bill.id} dueDate={bill.nextDueDate} /> : undefined}
                />
              ))}
            </Rows>
          )}
          {upcoming.length > MAX_UPCOMING && (
            <p className="border-t px-4 py-3 text-sm text-muted-foreground sm:px-5">
              {plural(upcoming.length - MAX_UPCOMING, 'more payment')} due
            </p>
          )}
        </Panel>

        {transfers.length > 0 && (
          <Panel title="What each account needs" meta="Enough to cover every bill this period">
            <div className="grid border-t md:grid-cols-2 md:divide-x">
              {transfers.map((t) => (
                <div key={t.key} className="border-b px-4 py-4 last:border-b-0 sm:px-5 md:border-b-0">
                  <div className="flex justify-between gap-3 text-sm font-semibold">
                    <span className="truncate">{t.name}</span>
                    <span>{money(t.totalPence)}</span>
                  </div>
                  <ul className="mt-3 space-y-2 text-sm">
                    {t.pots.filter((p) => p.totalPence > 0).map((p) => (
                      <li key={p.potId} className="flex items-center gap-2.5">
                        <Dot color={colors.get(p.potId)!} />
                        <span className="min-w-0 flex-1 truncate">{p.potName}</span>
                        <span>{money(p.totalPence)}</span>
                      </li>
                    ))}
                    {t.bills.map((b) => (
                      <li key={`${b.billId}-${b.dueDate.getTime()}`} className="flex items-center gap-2.5">
                        <Dot color="var(--pot-other)" />
                        <span className="min-w-0 flex-1 truncate">{b.name}</span>
                        <span>{money(b.amountPence)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </Panel>
        )}
        </div>

        <div className="space-y-4 lg:space-y-6">
          {savingsCommitments.length > 0 && (
            <Panel title="Savings" meta="To put aside this period" action={<SeeAll href="/savings">Goals</SeeAll>}>
              <ul className="space-y-4 px-4 pb-5 sm:px-5">
                {savingsCommitments.map((goal) => {
                  const { savedPence, targetPence } = savingsGoals.find((g) => g.id === goal.id)!
                  return (
                    <li key={goal.id}>
                      <div className="mb-2 flex justify-between gap-3 text-sm">
                        <span className="truncate font-medium">{goal.name}</span>
                        <span className="font-semibold">{money(goal.perPeriodPence)}</span>
                      </div>
                      <Meter value={(savedPence / targetPence) * 100} label={`${goal.name} progress`} />
                      <p className="mt-1.5 text-sm text-muted-foreground">{money(savedPence)} of {money(targetPence)}</p>
                    </li>
                  )
                })}
              </ul>
            </Panel>
          )}
          {totalDebtPence > 0 && (
            <Panel title="Debts" meta={`${money(totalDebtPence)} owed`} action={<SeeAll href="/debts">Plan</SeeAll>}>
              <Rows>
                {visibleDebts.map((d) => (
                  <Row key={d.id} title={d.name} detail={`${(d.interestRate / 100).toFixed(1)}% interest`} value={money(d.balancePence)} />
                ))}
              </Rows>
            </Panel>
          )}
        </div>
      </div>
    </>
  )
}
