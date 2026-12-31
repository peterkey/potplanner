'use client'

import { useMember } from '@/lib/context/member-context'
import { calculatePayWindowAllocations, getCurrentPayWindow, getWindowEnd, type PayFrequency, type Account, type Pot } from '@/lib/engine/paycheck'
import type { Bill as EngineBill, BillFrequency } from '@/lib/engine/types'
import { getIncomeInWindow } from '@/lib/engine/income'
import { getPeriodsUntilDate, getSavingsContributionPerPeriod } from '@/lib/engine/savings'
import { potColorMap } from '@/lib/palette'
import { getUpcomingBills } from '@/lib/engine/upcoming'
import { money, plural, whenDue } from '@/lib/format'
import { addDays, differenceInCalendarDays, format, isSameDay, startOfMonth, subDays } from 'date-fns'
import { ArrowRight, Banknote, CalendarCheck } from 'lucide-react'
import Link from 'next/link'
import { BillIcon } from '@/components/bill-icon'
import { PotTile } from '@/components/pots/pot-tile'
import { Money } from '@/components/ui/money'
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
  leftPence: number
  totalPence: number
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

  const visiblePots = pots.filter((p) =>
    memberAccountIds === null || p.accountId === null || memberAccountIds.has(p.accountId))
  const perDay = Math.floor(remaining / differenceInCalendarDays(windowEnd, windowStart))
  const nextPayday = visibleIncomes
    .map((i) => getCurrentPayWindow(new Date(i.nextPayDate), i.frequency as PayFrequency).windowEnd)
    .reduce((soonest, d) => (d < soonest ? d : soonest))
  const strip = Array.from({ length: UPCOMING_DAYS }, (_, i) => addDays(today, i))
  const potOf = new Map(billsWithSplits.map((b) => [b.id, b.potId]))
  const billColor = (id: number) => colors.get(potOf.get(id) ?? -1)

  return (
    <>
      <PageHeader
        title="Overview"
        description={activeMemberId === null
          ? format(today, 'MMMM yyyy')
          : `${format(windowStart, 'd MMM')} → ${format(subDays(windowEnd, 1), 'd MMM yyyy')}`}
      />

      <section className="grid gap-6 rounded-[2rem] bg-hero p-3 text-hero-foreground lg:grid-cols-[1fr_minmax(0,26rem)]">
        <div className="flex flex-col justify-between gap-6 px-3 pt-4 sm:p-5">
          <h2 className="text-lg font-medium">{remaining < 0 ? 'Short by' : 'Left after bills'}</h2>
          <div>
            <p className="font-display text-6xl leading-none font-bold tracking-tight sm:text-8xl"><Money pence={Math.abs(remaining)} /></p>
            <p className="mt-4 text-hero-muted">
              {perDay > 0 && <>About {money(perDay)} a day. </>}
              Next payday {whenDue(nextPayday, today).replace(/^[IT]/, (c) => c.toLowerCase())}.
            </p>
          </div>
        </div>

        <div className="rounded-3xl bg-card p-5 text-card-foreground">
          <dl className="flex justify-between gap-4">
            <div><dt className="text-sm text-muted-foreground">Pay</dt><dd className="font-display text-xl font-semibold">{money(payPence)}</dd></div>
            <div className="text-right"><dt className="text-sm text-muted-foreground">Bills and debts</dt><dd className="font-display text-xl font-semibold">{money(allocation.totalNeededPence)}</dd></div>
          </dl>
          <div className="mt-4 flex h-5 gap-0.5 overflow-hidden rounded-full bg-secondary" aria-hidden>
            {segments.map((x) => (
              <div key={x.key} title={`${x.label}: ${money(x.pence)}`} style={{ width: `${(x.pence / barTotal) * 100}%`, background: x.color }} />
            ))}
          </div>
          <ul className="mt-4 space-y-2 text-sm">
            {segments.map((x) => (
              <li key={x.key} className="flex items-center gap-2.5">
                <Dot color={x.color} />
                <span className="min-w-0 flex-1 truncate">{x.label}</span>
                <span className="font-semibold">{money(x.pence)}</span>
              </li>
            ))}
            {segments.length === 0 && <li className="text-muted-foreground">No bills this period.</li>}
          </ul>
        </div>
      </section>

      {visiblePots.length > 0 && (
        <section className="mt-10">
          <div className="mb-3 flex items-baseline justify-between gap-4 px-1">
            <h2 className="text-xl font-semibold tracking-tight">Pots</h2>
            <SeeAll href="/pots">All pots</SeeAll>
          </div>
          <ul className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:grid sm:grid-cols-[repeat(auto-fit,minmax(11rem,1fr))] sm:px-0">
            {visiblePots.map((pot) => (
              <li key={pot.id} className="w-40 shrink-0 snap-start scroll-ml-4 sm:w-auto">
                <Link href="/pots" className="block rounded-3xl"><PotTile {...pot} color={colors.get(pot.id)!} className="h-40" /></Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="mt-10 grid items-start gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] lg:gap-6">
        <Panel title="Coming up" action={<SeeAll href="/bills">All bills</SeeAll>}>
          <ol className="grid grid-cols-7 gap-y-3 px-3 pt-1 pb-3 sm:grid-cols-14 sm:px-5" aria-hidden>
            {strip.map((day, i) => {
              const due = upcoming.filter((u) => isSameDay(u.dueDate, day))
              return (
                <li key={i} className="flex flex-col items-center gap-1 text-sm">
                  <span className="text-xs text-muted-foreground">{format(day, 'EEEEE')}</span>
                  <span className={`flex size-8 items-center justify-center rounded-full font-semibold ${i === 0 ? 'bg-primary text-primary-foreground' : due.length > 0 ? 'bg-secondary' : 'font-normal text-muted-foreground'}`}>{format(day, 'd')}</span>
                  <span className="flex h-2 gap-0.5">
                    {due.slice(0, 3).map((u) => <span key={u.bill.id} className="size-2 rounded-full" style={{ background: billColor(u.bill.id) ?? 'var(--pot-other)' }} />)}
                  </span>
                </li>
              )
            })}
          </ol>
          {upcoming.length === 0 ? (
            <p className="flex items-center gap-3 px-5 pt-2 pb-7 text-muted-foreground sm:px-6">
              <CalendarCheck className="size-5" /> Nothing due in the next two weeks.
            </p>
          ) : (
            <Rows>
              {upcoming.slice(0, MAX_UPCOMING).map(({ bill, dueDate, isNext, overdue }) => (
                <Row
                  key={`${bill.id}-${dueDate.getTime()}`}
                  icon={<BillIcon name={bill.name} color={billColor(bill.id)} />}
                  title={bill.name}
                  detail={<span className={overdue ? 'text-warning' : undefined}>{overdue && 'Was due '}{overdue ? format(dueDate, 'EEE d MMM') : whenDue(dueDate, today)}</span>}
                  value={money(shares.get(bill.id)!)}
                  actions={isNext ? <MarkPaidButton billId={bill.id} dueDate={bill.nextDueDate} /> : undefined}
                />
              ))}
            </Rows>
          )}
          {upcoming.length > MAX_UPCOMING && (
            <p className="px-5 pb-5 text-sm text-muted-foreground sm:px-6">{plural(upcoming.length - MAX_UPCOMING, 'more payment')} due</p>
          )}
        </Panel>

        <div className="space-y-4 lg:space-y-6">
          {transfers.length > 0 && (
            <Panel title="Move on payday" meta="What each account needs to cover its bills">
              <ul className="space-y-5 px-5 pt-1 pb-6 sm:px-6">
                {transfers.map((t) => (
                  <li key={t.key}>
                    <div className="flex justify-between gap-3 font-semibold">
                      <span className="truncate">{t.name}</span>
                      <span>{money(t.totalPence)}</span>
                    </div>
                    <ul className="mt-1.5 space-y-1 text-sm text-muted-foreground">
                      {[
                        ...t.pots.filter((p) => p.totalPence > 0).map((p) => ({ key: `p${p.potId}`, name: p.potName, pence: p.totalPence, color: colors.get(p.potId)! })),
                        ...t.bills.map((b) => ({ key: `b${b.billId}-${b.dueDate.getTime()}`, name: b.name, pence: b.amountPence, color: 'var(--pot-other)' })),
                      ].map((x) => (
                        <li key={x.key} className="flex items-center gap-2.5">
                          <Dot color={x.color} />
                          <span className="min-w-0 flex-1 truncate">{x.name}</span>
                          <span>{money(x.pence)}</span>
                        </li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ul>
            </Panel>
          )}
          {savingsCommitments.length > 0 && (
            <Panel title="Saving for" action={<SeeAll href="/savings">Goals</SeeAll>}>
              <ul className="space-y-5 px-5 pt-1 pb-6 sm:px-6">
                {savingsCommitments.map((goal) => {
                  const { savedPence, targetPence } = savingsGoals.find((g) => g.id === goal.id)!
                  return (
                    <li key={goal.id}>
                      <p className="mb-2 flex justify-between gap-3 font-semibold">
                        <span className="truncate">{goal.name}</span><span>{money(savedPence)}</span>
                      </p>
                      <Meter value={(savedPence / targetPence) * 100} label={`${goal.name} progress`} color="var(--success)" />
                      <p className="mt-2 text-sm text-muted-foreground">Put aside {money(goal.perPeriodPence)} this period to reach {money(targetPence)}</p>
                    </li>
                  )
                })}
              </ul>
            </Panel>
          )}
          {totalDebtPence > 0 && (
            <Link href="/debts" className="flex items-center justify-between gap-4 rounded-3xl bg-card px-5 py-5 hover:bg-muted sm:px-6">
              <span>
                <span className="block text-sm text-muted-foreground">Owed on {plural(visibleDebts.length, 'debt')}</span>
                <span className="font-display text-2xl font-semibold"><Money pence={totalDebtPence} /></span>
              </span>
              <ArrowRight className="size-5" />
            </Link>
          )}
        </div>
      </div>
    </>
  )
}
