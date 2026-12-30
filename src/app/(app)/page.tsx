import { getPotsWithActivity } from '@/lib/dal/pot-activity'
import { getBillsWithSplits } from '@/lib/dal/bills'
import { getDebts } from '@/lib/dal/debts'
import { getAccountsWithShares } from '@/lib/dal/accounts'
import { getIncomes } from '@/lib/dal/incomes'
import { getSavingsGoals, getSavingsGoalProgress } from '@/lib/dal/savings-goals'
import { DashboardView } from '@/components/dashboard/dashboard-view'
import { PageTransition } from '@/components/page-transition'
import { EmptyState, PageHeader } from '@/components/ui/page'
import { Button } from '@/components/ui/button'
import { getPotLeft } from '@/lib/engine/pots'
import { Banknote } from 'lucide-react'
import Link from 'next/link'

export default async function DashboardPage() {
  const [accounts, pots, billsWithSplits, debts, incomes, goals] = await Promise.all([
    getAccountsWithShares(),
    getPotsWithActivity(),
    getBillsWithSplits(),
    getDebts(),
    getIncomes(),
    getSavingsGoals(),
  ])

  const savingsGoals = await Promise.all(
    goals.map(async (g) => ({
      ...g,
      savedPence: await getSavingsGoalProgress(g.id, g.potId),
    }))
  )

  if (incomes.length === 0) {
    return (
      <PageTransition>
        <PageHeader title="Overview" />
        <EmptyState
          icon={Banknote}
          title="Add your income to get started"
          action={<Button asChild><Link href="/pay">Add income</Link></Button>}
        >
          PotPlanner then shows what your bills need and what is left to spend.
        </EmptyState>
      </PageTransition>
    )
  }

  return (
    <PageTransition>
    <DashboardView
      billsWithSplits={billsWithSplits.map((b) => ({
        ...b,
        nextDueDate: new Date(b.nextDueDate).toISOString(),
      }))}
      pots={pots.map((p) => ({ id: p.id, name: p.name, accountId: p.accountId ?? null, leftPence: getPotLeft(p), totalPence: p.allocatedPence + p.addedPence }))}
      accounts={accounts.map((a) => ({
        id: a.id,
        name: a.name,
        ownerId: a.ownerId,
        shares: a.shares.map((s) => ({ memberId: s.memberId })),
      }))}
      debts={debts.filter((d) => d.balancePence > 0).map((d) => ({
        ...d,
        paymentDueDate: d.paymentDueDate ? new Date(d.paymentDueDate).toISOString() : null,
      }))}
      incomes={incomes.map((i) => ({
        id: i.id,
        name: i.name,
        amountPence: i.amountPence,
        frequency: i.frequency,
        nextPayDate: new Date(i.nextPayDate).toISOString(),
        memberId: i.memberId ?? null,
      }))}
      savingsGoals={savingsGoals.map((g) => ({
        id: g.id,
        name: g.name,
        targetPence: g.targetPence,
        savedPence: g.savedPence,
        goalDate: g.goalDate ? new Date(g.goalDate).toISOString() : null,
        members: g.members,
      }))}
    />
    </PageTransition>
  )
}
