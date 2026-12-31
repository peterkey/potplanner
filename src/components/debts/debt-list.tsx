'use client'

import { useState } from 'react'
import { format } from 'date-fns'
import { CreditCard, Plus } from 'lucide-react'
import { useMember } from '@/lib/context/member-context'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Dialog } from '@/components/ui/dialog'
import { EmptyState, PageHeader, Panel, Row, Rows } from '@/components/ui/page'
import { ItemActions } from '@/components/ui/item-actions'
import { deleteDebtAction } from '@/app/actions/debts'
import { DebtForm } from '@/components/debts/debt-form'
import { PayoffPlanner } from '@/components/debts/payoff-planner'
import type { DebtInput } from '@/lib/engine/debt'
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

export function DebtList({ debts, accounts, pots, members }: DebtListProps) {
  const { activeMemberId } = useMember()
  const [createOpen, setCreateOpen] = useState(false)
  const [editing, setEditing] = useState<Debt | null>(null)

  const visibleDebts = activeMemberId ? debts.filter((d) => d.memberId === activeMemberId) : debts
  const owed: DebtInput[] = visibleDebts.filter((d) => d.balancePence > 0)
  const totalPence = owed.reduce((sum, d) => sum + d.balancePence, 0)
  const monthlyPence = owed.reduce((sum, d) => sum + d.minimumPaymentPence, 0)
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
          <Rows>
            {visibleDebts.map((debt) => (
              <Row
                key={debt.id}
                icon={<span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-full bg-destructive/10 text-destructive"><CreditCard className="size-[18px]" /></span>}
                title={debt.name}
                detail={`${(debt.interestRate / 100).toFixed(2)}% interest · ${money(debt.minimumPaymentPence)} a month`}
                value={debt.balancePence === 0 ? <Badge variant="success">Paid off</Badge> : money(debt.balancePence)}
                valueDetail={debt.balancePence > 0 && debt.paymentDueDate ? `Next ${format(debt.paymentDueDate, 'd MMM')}` : undefined}
                inlineActions
                actions={<ItemActions name={debt.name} onEdit={() => setEditing(debt)} onDelete={() => deleteDebtAction(debt.id)} />}
              />
            ))}
          </Rows>
        </Panel>
      )}

      {owed.length > 0 && <PayoffPlanner debts={owed} />}

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DebtForm key={`new-${createOpen}`} accounts={accounts} pots={pots} members={members} onClose={() => setCreateOpen(false)} />
      </Dialog>
      <Dialog open={editing !== null} onOpenChange={(open) => !open && setEditing(null)}>
        <DebtForm key={editing?.id ?? 'none'} debt={editing} accounts={accounts} pots={pots} members={members} onClose={() => setEditing(null)} />
      </Dialog>
    </>
  )
}
