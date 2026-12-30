'use client'

import { useMemo, useState } from 'react'
import { format, startOfMonth } from 'date-fns'
import { PiggyBank, Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import { Dialog } from '@/components/ui/dialog'
import { Dot, EmptyState, PageHeader, Panel, Stat } from '@/components/ui/page'
import { ItemActions } from '@/components/ui/item-actions'
import { useMember } from '@/lib/context/member-context'
import { deletePotAction, resetPotAllocationsAction } from '@/app/actions/pots'
import { AddMoneyButton } from '@/components/ledger/add-money-button'
import { PotForm } from '@/components/pots/pot-form'
import { getIncomeInWindow } from '@/lib/engine/income'
import { getWindowEnd } from '@/lib/engine/paycheck'
import { sumPotAllocations } from '@/lib/engine/pots'
import type { PayFrequency } from '@/lib/engine/types'
import { money, plural } from '@/lib/format'
import { potColorMap } from '@/lib/palette'

interface Pot {
  id: number
  name: string
  allocatedPence: number
  accountId: number | null
  createdAt: Date
  cycleStart: Date
  addedPence: number
  paidPence: number
}

interface Account {
  id: number
  name: string
  ownerId: number | null
  shares: Array<{ memberId: number }>
}

interface Income { amountPence: number; frequency: string; nextPayDate: Date; memberId: number | null }

interface PotListProps {
  pots: Pot[]
  accounts: Account[]
  incomes: Income[]
}

export function PotList({ pots, accounts, incomes }: PotListProps) {
  const [createOpen, setCreateOpen] = useState(false)
  const [editingPot, setEditingPot] = useState<Pot | null>(null)
  const { activeMemberId } = useMember()

  const memberAccountIds = useMemo(() => {
    if (!activeMemberId) return null
    return new Set(
      accounts
        .filter((a) => a.ownerId === activeMemberId || a.shares.some((s) => s.memberId === activeMemberId))
        .map((a) => a.id)
    )
  }, [accounts, activeMemberId])

  const visiblePots = useMemo(() => {
    if (!memberAccountIds) return pots
    return pots.filter((p) => p.accountId === null || memberAccountIds.has(p.accountId))
  }, [pots, memberAccountIds])

  const monthStart = startOfMonth(new Date())
  const incomePence = getIncomeInWindow(
    incomes
      .filter((i) => activeMemberId === null || i.memberId === activeMemberId || i.memberId === null)
      .map((i) => ({ ...i, frequency: i.frequency as PayFrequency })),
    monthStart,
    getWindowEnd(monthStart, 'monthly'),
  )
  const allocatedPence = sumPotAllocations(visiblePots)
  const leftPence = incomePence - allocatedPence
  const colors = potColorMap(pots)
  const barTotal = Math.max(incomePence, allocatedPence, 1)
  const addButton = <Button onClick={() => setCreateOpen(true)}><Plus /> Add pot</Button>

  return (
    <>
      <PageHeader
        title="Pots"
        description={visiblePots.length > 0 ? `${plural(visiblePots.length, 'pot')}. Each starts afresh when you are paid.` : undefined}
        action={visiblePots.length > 0 && <><ClearAmounts />{addButton}</>}
      />

      {visiblePots.length === 0 ? (
        <EmptyState icon={PiggyBank} title="No pots yet" action={addButton}>
          Split your pay into pots, such as Home, Food and Fun, so you know what each one can spend.
        </EmptyState>
      ) : (
        <>
          <Panel className="mb-6 p-4 sm:p-5">
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
              <Stat label="In pots each month" value={money(allocatedPence)} />
              <Stat label={`Pay in ${format(monthStart, 'MMMM')}`} value={money(incomePence)} />
              <Stat label={leftPence < 0 ? 'More than your pay by' : 'Not in a pot'} value={money(Math.abs(leftPence))} tone={leftPence < 0 ? 'negative' : undefined} />
            </div>
            <div className="mt-5 flex h-3 gap-0.5 overflow-hidden rounded-full bg-secondary" aria-hidden>
              {visiblePots.filter((p) => p.allocatedPence > 0).map((p) => (
                <div key={p.id} title={`${p.name}: ${money(p.allocatedPence)}`} style={{ width: `${(p.allocatedPence / barTotal) * 100}%`, background: colors.get(p.id) }} />
              ))}
            </div>
          </Panel>

          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {visiblePots.map((pot) => (
              <li key={pot.id} className="flex flex-col rounded-2xl border bg-card p-4 sm:p-5">
                <div className="flex items-center gap-2.5">
                  <Dot color={colors.get(pot.id)!} />
                  <h2 className="min-w-0 flex-1 truncate font-semibold">{pot.name}</h2>
                  <ItemActions name={pot.name} onEdit={() => setEditingPot(pot)} onDelete={() => deletePotAction(pot.id)} />
                </div>
                <p className="mt-3 text-3xl font-semibold tracking-tight">{money(pot.allocatedPence)}</p>
                <p className="text-sm text-muted-foreground">
                  a month{pot.accountId !== null && `, from ${accounts.find((a) => a.id === pot.accountId)?.name ?? 'an account'}`}
                </p>
                <dl className="mt-5 grid grid-cols-2 gap-3 border-t pt-4 text-sm">
                  <div><dt className="text-muted-foreground">Paid out</dt><dd className="font-medium">{money(pot.paidPence)}</dd></div>
                  <div><dt className="text-muted-foreground">Added</dt><dd className="font-medium">{money(pot.addedPence)}</dd></div>
                </dl>
                <div className="mt-4 flex items-center justify-between gap-3">
                  <p className="text-sm text-muted-foreground">Since {format(pot.cycleStart, 'd MMM')}</p>
                  <AddMoneyButton type="pot" id={pot.id} name={pot.name} />
                </div>
              </li>
            ))}
          </ul>
        </>
      )}

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <PotForm key={`new-${createOpen}`} accounts={accounts} onClose={() => setCreateOpen(false)} />
      </Dialog>
      <Dialog open={editingPot !== null} onOpenChange={(open) => !open && setEditingPot(null)}>
        <PotForm key={editingPot?.id ?? 'none'} pot={editingPot} accounts={accounts} onClose={() => setEditingPot(null)} />
      </Dialog>
    </>
  )
}

function ClearAmounts() {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild><Button variant="outline">Set all to £0</Button></AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Set every pot to £0?</AlertDialogTitle>
          <AlertDialogDescription>
            This clears the monthly amount on every pot in the household. The pots and their bills stay.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Keep amounts</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={() => resetPotAllocationsAction()}>Set all to £0</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
