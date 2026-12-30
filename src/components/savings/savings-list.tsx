'use client'

import { useState } from 'react'
import { format, isPast } from 'date-fns'
import { Plus, Target } from 'lucide-react'
import { useMember } from '@/lib/context/member-context'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Dialog } from '@/components/ui/dialog'
import { EmptyState, Meter, PageHeader } from '@/components/ui/page'
import { ItemActions } from '@/components/ui/item-actions'
import { deleteSavingsGoalAction } from '@/app/actions/savings-goals'
import { SavingsForm } from '@/components/savings/savings-form'
import { AddMoneyButton } from '@/components/ledger/add-money-button'
import { getPeriodsUntilDate, getSavingsContributionPerPeriod } from '@/lib/engine/savings'
import type { PayFrequency } from '@/lib/engine/types'
import { money } from '@/lib/format'

interface Pot {
  id: number
  name: string
}

interface Member {
  id: number
  name: string
}

interface GoalMember {
  memberId: number
  memberName: string
  percentage: number
}

interface SavingsGoal {
  id: number
  name: string
  targetPence: number
  goalDate: Date | null
  potId: number | null
  memberId: number | null
  createdAt: Date
  savedPence: number
  members: GoalMember[]
}

interface IncomeRow {
  memberId: number | null
  frequency: string
}

interface SavingsListProps {
  goals: SavingsGoal[]
  pots: Pot[]
  members: Member[]
  incomes: IncomeRow[]
}

function getMemberFrequency(memberId: number | null, incomes: IncomeRow[]): PayFrequency {
  const income = incomes.find((i) => i.memberId === memberId || i.memberId === null)
  return (income?.frequency ?? 'monthly') as PayFrequency
}

export function SavingsList({ goals, pots, members, incomes }: SavingsListProps) {
  const { activeMemberId } = useMember()
  const [createOpen, setCreateOpen] = useState(false)
  const [editing, setEditing] = useState<SavingsGoal | null>(null)

  const visibleGoals = activeMemberId
    ? goals.filter((g) =>
        g.members.some((m) => m.memberId === activeMemberId) || (g.members.length === 0 && g.memberId === activeMemberId))
    : goals
  const savedPence = visibleGoals.reduce((sum, g) => sum + g.savedPence, 0)
  const addButton = <Button onClick={() => setCreateOpen(true)}><Plus /> Add goal</Button>

  return (
    <>
      <PageHeader
        title="Savings"
        description={visibleGoals.length > 0 ? `${money(savedPence)} saved so far` : undefined}
        action={visibleGoals.length > 0 && addButton}
      />

      {visibleGoals.length === 0 ? (
        <EmptyState icon={Target} title="No savings goals yet" action={addButton}>
          Set an amount and a date, and PotPlanner works out what to put aside each payday.
        </EmptyState>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2 lg:gap-6">
          {visibleGoals.map((goal) => (
            <GoalCard key={goal.id} goal={goal} pots={pots} incomes={incomes} activeMemberId={activeMemberId} onEdit={() => setEditing(goal)} />
          ))}
        </ul>
      )}

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <SavingsForm key={`new-${createOpen}`} pots={pots} members={members} onClose={() => setCreateOpen(false)} />
      </Dialog>
      <Dialog open={editing !== null} onOpenChange={(open) => !open && setEditing(null)}>
        <SavingsForm key={editing?.id ?? 'none'} goal={editing} pots={pots} members={members} onClose={() => setEditing(null)} />
      </Dialog>
    </>
  )
}

function GoalCard({ goal, pots, incomes, activeMemberId, onEdit }: {
  goal: SavingsGoal
  pots: Pot[]
  incomes: IncomeRow[]
  activeMemberId: number | null
  onEdit: () => void
}) {
  const achieved = goal.savedPence >= goal.targetPence
  const pct = goal.targetPence > 0 ? Math.min(100, Math.floor((goal.savedPence / goal.targetPence) * 100)) : 0
  const goalDate = goal.goalDate ? new Date(goal.goalDate) : null
  const overdue = goalDate !== null && isPast(goalDate) && !achieved
  const potName = pots.find((p) => p.id === goal.potId)?.name
  const contributors = activeMemberId ? goal.members.filter((m) => m.memberId === activeMemberId) : goal.members

  return (
    <li className="flex flex-col rounded-2xl border bg-card p-4 sm:p-6">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-lg font-semibold tracking-tight">{goal.name}</h2>
          <p className="text-sm text-muted-foreground">
            {[goalDate && `By ${format(goalDate, 'd MMM yyyy')}`, potName && `Linked to ${potName}`].filter(Boolean).join(' · ') || 'No date set'}
          </p>
        </div>
        {achieved && <Badge variant="success">Reached</Badge>}
        {overdue && <Badge variant="warning">Date passed</Badge>}
        <ItemActions name={goal.name} onEdit={onEdit} onDelete={() => deleteSavingsGoalAction(goal.id)} />
      </div>

      <p className="mt-6 text-3xl font-semibold tracking-tight">{money(goal.savedPence)}</p>
      <p className="mt-0.5 mb-3 text-sm text-muted-foreground">{pct}% of {money(goal.targetPence)}</p>
      <Meter value={pct} label={`${goal.name} progress`} />

      {goalDate && !achieved && contributors.length > 0 && (
        <dl className="mt-5 space-y-2 border-t pt-4 text-sm">
          {contributors.map((c) => {
            const periods = getPeriodsUntilDate(goalDate, getMemberFrequency(c.memberId, incomes))
            return (
              <div key={c.memberId} className="flex justify-between gap-3">
                <dt className="text-muted-foreground">{c.memberName}, each payday</dt>
                <dd className="font-medium">{money(getSavingsContributionPerPeriod(goal.targetPence, goal.savedPence, c.percentage, periods))}</dd>
              </div>
            )
          })}
        </dl>
      )}
      <div className="mt-auto pt-5"><AddMoneyButton type="goal" id={goal.id} name={goal.name} /></div>
    </li>
  )
}
