'use client'

import { useMemo, useState } from 'react'
import { format } from 'date-fns'
import { Banknote, Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { EmptyState, PageHeader, Panel, Row, Rows } from '@/components/ui/page'
import { ItemActions } from '@/components/ui/item-actions'
import { IncomeForm } from '@/components/pay/income-form'
import { useMember } from '@/lib/context/member-context'
import { deleteIncomeAction } from '@/app/actions/incomes'
import { frequencyLabel, money } from '@/lib/format'

interface Income {
  id: number
  name: string
  amountPence: number
  frequency: string
  nextPayDate: Date
  memberId: number | null
  memberName: string | null
}

interface Member {
  id: number
  name: string
}

interface Props {
  incomes: Income[]
  members: Member[]
}

export function IncomeList({ incomes, members }: Props) {
  const [addOpen, setAddOpen] = useState(false)
  const [editing, setEditing] = useState<Income | null>(null)
  const { activeMemberId } = useMember()

  const visibleIncomes = useMemo(
    () =>
      activeMemberId === null
        ? incomes
        : incomes.filter((i) => i.memberId === activeMemberId || i.memberId === null),
    [incomes, activeMemberId],
  )

  const addButton = <Button onClick={() => setAddOpen(true)}><Plus /> Add income</Button>

  return (
    <>
      <PageHeader
        title="Income"
        description="Take-home pay and anything else that comes in regularly"
        action={visibleIncomes.length > 0 && addButton}
      />

      {visibleIncomes.length === 0 ? (
        <EmptyState icon={Banknote} title="No income yet" action={addButton}>
          Add your take-home pay and when you are next paid. Everything else is worked out from it.
        </EmptyState>
      ) : (
        <Panel>
          <Rows>
            {visibleIncomes.map((income) => (
              <Row
                key={income.id}
                icon={<span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-full bg-accent text-accent-foreground"><Banknote className="size-[18px]" /></span>}
                title={income.name}
                detail={[income.memberName, frequencyLabel(income.frequency)].filter(Boolean).join(' · ')}
                value={money(income.amountPence)}
                valueDetail={`Payday ${format(income.nextPayDate, 'd MMM')}`}
                inlineActions
                actions={<ItemActions name={income.name} onEdit={() => setEditing(income)} onDelete={async () => { await deleteIncomeAction(income.id); return {} }} />}
              />
            ))}
          </Rows>
        </Panel>
      )}

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <IncomeForm key={`new-${addOpen}`} members={members} onClose={() => setAddOpen(false)} />
      </Dialog>
      <Dialog open={editing !== null} onOpenChange={(o) => !o && setEditing(null)}>
        <IncomeForm key={editing?.id ?? 'none'} income={editing} members={members} onClose={() => setEditing(null)} />
      </Dialog>
    </>
  )
}
