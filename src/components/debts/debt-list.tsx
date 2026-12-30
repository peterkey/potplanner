'use client'

import { useState } from 'react'
import { format } from 'date-fns'
import { CreditCard, Plus } from 'lucide-react'
import { useMember } from '@/lib/context/member-context'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Dialog } from '@/components/ui/dialog'
import { EmptyState, PageHeader, Panel, Row, Rows, Stat } from '@/components/ui/page'
import { ItemActions } from '@/components/ui/item-actions'
import { deleteDebtAction } from '@/app/actions/debts'
import { DebtForm } from '@/components/debts/debt-form'
import { calculateAvalanche, calculateSnowball } from '@/lib/engine/debt'
import type { DebtInput, DebtPayoffPlan } from '@/lib/engine/debt'
import { money } from '@/lib/format'

interface Account { id: number; name: string }
interface Pot { id: number; name: string; accountId: number | null }
interface Member { id: number; name: string }

interface Debt {
  id: number
  name: string
  balancePence: number
  interestRate: number
  minimumPaymentPence: number
  paymentDueDate: Date | null
  accountId: number | null
  potId: number | null
  memberId: number | null
  createdAt: Date
}

interface DebtListProps {
  debts: Debt[]
  accounts: Account[]
  pots: Pot[]
  members: Member[]
}

function duration(totalMonths: number): string {
  const years = Math.floor(totalMonths / 12)
  const months = totalMonths % 12
  return [years > 0 && `${years} yr`, months > 0 && `${months} mo`].filter(Boolean).join(' ')
}

function PlanPanel({ title, meta, plan, debtCount }: {
  title: string; meta?: string; plan: DebtPayoffPlan; debtCount: number
}) {
  const clears = plan.payoffOrder.length === debtCount
  return (
    <Panel title={title} meta={meta}>
      <div className="grid grid-cols-2 gap-4 px-4 pb-4 sm:px-5">
        <Stat label="Debt free in" value={clears ? duration(plan.totalMonths) : 'Never'} />
        <Stat label="Interest to pay" value={clears ? money(plan.totalInterestPence) : 'Keeps growing'} />
      </div>
      {clears ? (
        <p className="px-4 pb-4 text-sm sm:px-5">
          <span className="text-muted-foreground">Clears </span>{plan.payoffOrder.join(', then ')}
        </p>
      ) : (
        <p className="px-4 pb-4 text-sm text-destructive sm:px-5">The minimum payments do not cover the interest. Paying more is the only way to clear this.</p>
      )}
      <details className="border-t">
        <summary className="cursor-pointer px-4 py-3 text-sm font-medium text-primary sm:px-5">Month by month</summary>
        <div className="max-h-80 overflow-y-auto border-t px-2 sm:px-3">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Month</TableHead><TableHead>Debt</TableHead>
                <TableHead className="text-right">Payment</TableHead><TableHead className="text-right">Left</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {plan.timeline.slice(0, 240).map((row) => (
                <TableRow key={`${row.month}-${row.debtId}`}>
                  <TableCell>{row.month}</TableCell>
                  <TableCell>{row.debtName}</TableCell>
                  <TableCell className="text-right">{money(row.paymentPence)}</TableCell>
                  <TableCell className="text-right">
                    {row.remainingBalancePence === 0 ? <Badge variant="success">Paid off</Badge> : money(row.remainingBalancePence)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {plan.timeline.length > 240 && <p className="p-3 text-sm text-muted-foreground">Showing the first 240 payments.</p>}
        </div>
      </details>
    </Panel>
  )
}

export function DebtList({ debts, accounts, pots, members }: DebtListProps) {
  const { activeMemberId } = useMember()
  const [createOpen, setCreateOpen] = useState(false)
  const [editing, setEditing] = useState<Debt | null>(null)

  const visibleDebts = activeMemberId ? debts.filter((d) => d.memberId === activeMemberId) : debts
  const owed: DebtInput[] = visibleDebts.filter((d) => d.balancePence > 0)
  const totalPence = owed.reduce((sum, d) => sum + d.balancePence, 0)
  const monthlyPence = owed.reduce((sum, d) => sum + d.minimumPaymentPence, 0)
  const avalanche = calculateAvalanche(owed)
  const snowball = calculateSnowball(owed)
  const samePlan = avalanche.totalInterestPence === snowball.totalInterestPence
    && avalanche.payoffOrder.join() === snowball.payoffOrder.join()
  const addButton = <Button onClick={() => setCreateOpen(true)}><Plus /> Add debt</Button>

  return (
    <>
      <PageHeader
        title="Debts"
        description={totalPence > 0 ? `${money(totalPence)} owed, with ${money(monthlyPence)} a month in minimum payments` : undefined}
        action={visibleDebts.length > 0 && addButton}
      />

      {visibleDebts.length === 0 ? (
        <EmptyState icon={CreditCard} title="No debts" action={addButton}>
          Add a loan or credit card to see when it will be paid off. The balance updates itself after each payment date.
        </EmptyState>
      ) : (
        <Panel>
          <Rows className="border-t-0">
            {visibleDebts.map((debt) => (
              <Row
                key={debt.id}
                icon={<span aria-hidden className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-destructive/10 text-destructive"><CreditCard className="size-[18px]" /></span>}
                title={debt.name}
                detail={`${(debt.interestRate / 100).toFixed(2)}% interest · ${money(debt.minimumPaymentPence)} a month`}
                value={debt.balancePence === 0 ? <Badge variant="success">Paid off</Badge> : money(debt.balancePence)}
                valueDetail={debt.balancePence > 0 && debt.paymentDueDate ? `Next ${format(debt.paymentDueDate, 'd MMM')}` : undefined}
                actions={<ItemActions name={debt.name} onEdit={() => setEditing(debt)} onDelete={() => deleteDebtAction(debt.id)} />}
              />
            ))}
          </Rows>
        </Panel>
      )}

      {owed.length > 0 && (
        <>
          <h2 className="mt-10 text-xl font-semibold tracking-tight">{samePlan ? 'Paying it off' : 'Ways to pay it off'}</h2>
          <p className="mt-1 mb-4 max-w-2xl text-sm text-muted-foreground">
            This assumes you keep paying every minimum{owed.length > 1 && ', and when one debt clears its payment moves on to the next'}.
          </p>
          <div className={samePlan ? undefined : 'grid items-start gap-4 lg:grid-cols-2 lg:gap-6'}>
            {samePlan ? (
              <PlanPanel
                title="Your plan" plan={avalanche} debtCount={owed.length}
                meta={owed.length > 1 ? 'The debt with the highest interest is also the first to clear' : undefined}
              />
            ) : (
              <>
                <PlanPanel title="Highest interest first" meta="Usually costs the least" plan={avalanche} debtCount={owed.length} />
                <PlanPanel title="Smallest debt first" meta="Clears the first debt sooner" plan={snowball} debtCount={owed.length} />
              </>
            )}
          </div>
        </>
      )}

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DebtForm key={`new-${createOpen}`} accounts={accounts} pots={pots} members={members} onClose={() => setCreateOpen(false)} />
      </Dialog>
      <Dialog open={editing !== null} onOpenChange={(open) => !open && setEditing(null)}>
        <DebtForm key={editing?.id ?? 'none'} debt={editing} accounts={accounts} pots={pots} members={members} onClose={() => setEditing(null)} />
      </Dialog>
    </>
  )
}
