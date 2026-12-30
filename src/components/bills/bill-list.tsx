'use client'

import { useMemo, useState } from 'react'
import { format } from 'date-fns'
import { Plus, Receipt } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { EmptyState, PageHeader, Panel, Row, Rows } from '@/components/ui/page'
import { ItemActions } from '@/components/ui/item-actions'
import { deleteBillAction } from '@/app/actions/bills'
import { BillForm } from '@/components/bills/bill-form'
import { BillIcon } from '@/components/bill-icon'
import { MarkPaidButton } from '@/components/ledger/ledger-button'
import { getUpcomingBills } from '@/lib/engine/upcoming'
import { frequencyLabel, money, plural } from '@/lib/format'
import { useMember } from '@/lib/context/member-context'

const SOON_DAYS = 30

interface Split {
  id: number
  memberId: number
  memberName: string
  percentage: number
}

interface Bill {
  id: number
  name: string
  amountPence: number
  frequency: string
  potId: number | null
  accountId: number | null
  nextDueDate: Date
  createdAt: Date
  splits: Split[]
}

interface Pot {
  id: number
  name: string
  accountId: number | null
}

interface AccountShare { memberId: number; memberName: string; defaultPercentage: number }
interface Account {
  id: number
  name: string
  ownerId: number | null
  shares: AccountShare[]
}

interface Member {
  id: number
  name: string
}

interface BillListProps {
  bills: Bill[]
  pots: Pot[]
  accounts: Account[]
  members?: Member[]
}

function getMemberAmount(bill: Bill, activeMemberId: number | null): number {
  const split = bill.splits.find((s) => s.memberId === activeMemberId)
  return split ? Math.round(bill.amountPence * split.percentage / 100) : bill.amountPence
}

export function BillList({ bills, pots, accounts, members = [] }: BillListProps) {
  const [createDialogOpen, setCreateDialogOpen] = useState(false)
  const [editingBill, setEditingBill] = useState<Bill | null>(null)
  const { activeMemberId } = useMember()

  const memberAccountIds = useMemo(() => {
    if (!activeMemberId) return null
    return new Set(
      accounts
        .filter((a) => a.ownerId === activeMemberId || a.shares.some((s) => s.memberId === activeMemberId))
        .map((a) => a.id)
    )
  }, [accounts, activeMemberId])

  const potAccountIdMap = useMemo(
    () => new Map(pots.map((p) => [p.id, p.accountId])),
    [pots]
  )

  const visibleBills = useMemo(() => {
    if (!memberAccountIds) return bills
    return bills.filter((bill) => {
      if (bill.splits.some((s) => s.memberId === activeMemberId)) return true
      if (bill.splits.length === 0) {
        const acctId = bill.accountId ?? (bill.potId !== null ? potAccountIdMap.get(bill.potId) ?? null : null)
        if (acctId === null) return true
        return memberAccountIds.has(acctId)
      }
      return false
    })
  }, [bills, memberAccountIds, potAccountIdMap, activeMemberId])

  const today = new Date()
  const upcoming = getUpcomingBills(visibleBills, today, SOON_DAYS)
  const totalPence = upcoming.reduce((sum, u) => sum + getMemberAmount(u.bill, activeMemberId), 0)
  const soonIds = new Set(upcoming.map((u) => u.bill.id))
  const byDate = [...visibleBills].sort((a, b) => a.nextDueDate.getTime() - b.nextDueDate.getTime())
  const groups = [
    { title: `Due in the next ${SOON_DAYS} days`, bills: byDate.filter((b) => soonIds.has(b.id)) },
    { title: 'Later', bills: byDate.filter((b) => !soonIds.has(b.id)) },
  ].filter((g) => g.bills.length > 0)

  function sourceName(bill: Bill) {
    if (bill.potId !== null) return pots.find((p) => p.id === bill.potId)?.name
    return accounts.find((a) => a.id === bill.accountId)?.name
  }

  const addButton = <Button onClick={() => setCreateDialogOpen(true)}><Plus /> Add bill</Button>

  return (
    <>
      <PageHeader
        title="Bills"
        description={visibleBills.length > 0
          ? `${plural(upcoming.length, 'payment')} in the next ${SOON_DAYS} days, ${money(totalPence)} in total`
          : undefined}
        action={visibleBills.length > 0 && addButton}
      />

      {visibleBills.length === 0 && (
        <EmptyState icon={Receipt} title="No bills yet" action={addButton}>
          Add rent, energy, subscriptions and anything else you pay regularly.
        </EmptyState>
      )}

      <div className="space-y-6">
        {groups.map((group) => (
          <Panel key={group.title} title={group.title}>
            <Rows>
              {group.bills.map((bill) => {
                const overdue = new Date(bill.nextDueDate) < new Date(today.getFullYear(), today.getMonth(), today.getDate())
                return (
                  <Row
                    key={bill.id}
                    icon={<BillIcon name={bill.name} />}
                    title={bill.name}
                    detail={[
                      frequencyLabel(bill.frequency), sourceName(bill),
                      ...bill.splits.map((s) => `${s.memberName} ${s.percentage}%`),
                    ].filter(Boolean).join(' · ')}
                    value={money(getMemberAmount(bill, activeMemberId))}
                    valueDetail={<span className={overdue ? 'text-warning' : undefined}>{overdue && 'Was due '}{format(bill.nextDueDate, 'd MMM yyyy')}</span>}
                    actions={
                      <>
                        <MarkPaidButton billId={bill.id} dueDate={bill.nextDueDate} />
                        <ItemActions name={bill.name} onEdit={() => setEditingBill(bill)} onDelete={() => deleteBillAction(bill.id)} />
                      </>
                    }
                  />
                )
              })}
            </Rows>
          </Panel>
        ))}
      </div>

      <Dialog open={createDialogOpen} onOpenChange={setCreateDialogOpen}>
        <BillForm key={`new-${createDialogOpen}`} pots={pots} accounts={accounts} members={members} onClose={() => setCreateDialogOpen(false)} />
      </Dialog>
      <Dialog open={editingBill !== null} onOpenChange={(open) => !open && setEditingBill(null)}>
        <BillForm key={editingBill?.id ?? 'none'} bill={editingBill} pots={pots} accounts={accounts} members={members} onClose={() => setEditingBill(null)} />
      </Dialog>
    </>
  )
}
