'use client'

import { useMemo, useState } from 'react'
import { addDays, addMonths, differenceInCalendarDays, endOfMonth, format, isSameDay, startOfDay } from 'date-fns'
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
import { potColorMap } from '@/lib/palette'
import { BillCalendar } from '@/components/bills/bill-calendar'
import { frequencyLabel, money, plural, whenDue } from '@/lib/format'
import { useMember } from '@/lib/context/member-context'

const SOON_DAYS = 30
const CALENDAR_MONTHS = 11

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
  const [selectedDay, setSelectedDay] = useState<Date | null>(null)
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
  const colors = potColorMap(pots)
  const colorOf = (bill: Bill) => colors.get(bill.potId ?? -1) ?? 'var(--pot-other)'
  const year = getUpcomingBills(visibleBills, today, differenceInCalendarDays(endOfMonth(addMonths(today, CALENDAR_MONTHS)), today))
  const soonEnd = addDays(startOfDay(today), SOON_DAYS + 1)
  const soon = year.filter((u) => u.dueDate < soonEnd)
  const totalPence = soon.reduce((sum, u) => sum + getMemberAmount(u.bill, activeMemberId), 0)
  const rows = selectedDay ? year.filter((u) => isSameDay(u.dueDate, selectedDay)) : year.filter((u) => u.isNext)
  const groups = (selectedDay
    ? [{ title: format(selectedDay, 'EEEE d MMMM'), rows }]
    : [
        { title: `Next ${SOON_DAYS} days`, rows: rows.filter((u) => u.dueDate < soonEnd) },
        { title: 'Later', rows: rows.filter((u) => u.dueDate >= soonEnd) },
        // A yearly bill can fall just past the end of the calendar
        { title: 'More than a year away', rows: visibleBills.filter((b) => !year.some((u) => u.bill.id === b.id))
          .map((bill) => ({ bill, dueDate: new Date(bill.nextDueDate), isNext: true, overdue: false })) },
      ]
  ).filter((g) => g.rows.length > 0)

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
          ? `${plural(soon.length, 'payment')} in the next ${SOON_DAYS} days, ${money(totalPence)} in total`
          : undefined}
        action={visibleBills.length > 0 && addButton}
      />

      {visibleBills.length === 0 && (
        <EmptyState icon={Receipt} title="No bills yet" action={addButton}>
          Add rent, energy, subscriptions and anything else you pay regularly.
        </EmptyState>
      )}

      {visibleBills.length > 0 && (
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-6">
          <div className="lg:sticky lg:top-6 lg:order-2">
            <BillCalendar
              selected={selectedDay} onSelect={setSelectedDay} maxMonths={CALENDAR_MONTHS}
              payments={year.map((u) => ({
                id: u.bill.id, name: u.bill.name, dueDate: u.dueDate, color: colorOf(u.bill),
                amountPence: getMemberAmount(u.bill, activeMemberId),
              }))}
            />
          </div>
          <div className="space-y-4 lg:space-y-6">
            {groups.map((group) => (
              <Panel
                key={group.title} title={group.title}
                action={selectedDay && <Button variant="outline" size="sm" onClick={() => setSelectedDay(null)}>Show all bills</Button>}
              >
                <Rows>
                  {group.rows.map(({ bill, dueDate, isNext, overdue }) => (
                    <Row
                      key={`${bill.id}-${dueDate.getTime()}`}
                      icon={<BillIcon name={bill.name} color={colorOf(bill)} />}
                      title={bill.name}
                      detail={[
                        frequencyLabel(bill.frequency), sourceName(bill),
                        ...bill.splits.map((s) => `${s.memberName} ${s.percentage}%`),
                      ].filter(Boolean).join(' · ')}
                      value={money(getMemberAmount(bill, activeMemberId))}
                      valueDetail={
                        <span className={overdue ? 'text-warning' : undefined} title={format(dueDate, 'd MMMM yyyy')}>
                          {overdue ? `Was due ${format(dueDate, 'd MMM')}` : whenDue(dueDate, today)}
                        </span>
                      }
                      actions={
                        <>
                          {isNext && <MarkPaidButton billId={bill.id} dueDate={bill.nextDueDate} />}
                          <ItemActions name={bill.name} onEdit={() => setEditingBill(bill)} onDelete={() => deleteBillAction(bill.id)} />
                        </>
                      }
                    />
                  ))}
                </Rows>
              </Panel>
            ))}
            {selectedDay && groups.length === 0 && (
              <Panel title={format(selectedDay, 'EEEE d MMMM')} action={<Button variant="outline" size="sm" onClick={() => setSelectedDay(null)}>Show all bills</Button>}>
                <p className="px-5 pb-6 text-muted-foreground sm:px-6">Nothing left to pay.</p>
              </Panel>
            )}
          </div>
        </div>
      )}

      <Dialog open={createDialogOpen} onOpenChange={setCreateDialogOpen}>
        <BillForm key={`new-${createDialogOpen}`} pots={pots} accounts={accounts} members={members} onClose={() => setCreateDialogOpen(false)} />
      </Dialog>
      <Dialog open={editingBill !== null} onOpenChange={(open) => !open && setEditingBill(null)}>
        <BillForm key={editingBill?.id ?? 'none'} bill={editingBill} pots={pots} accounts={accounts} members={members} onClose={() => setEditingBill(null)} />
      </Dialog>
    </>
  )
}
