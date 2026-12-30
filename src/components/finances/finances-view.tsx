'use client'

import { useState } from 'react'
import { format } from 'date-fns'
import { CreditCard, Landmark, Plus } from 'lucide-react'
import { useMember } from '@/lib/context/member-context'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { Dot, EmptyState, PageHeader, Panel, Row, Rows } from '@/components/ui/page'
import { ItemActions } from '@/components/ui/item-actions'
import { AccountForm } from '@/components/accounts/account-form'
import { PotForm } from '@/components/pots/pot-form'
import { BillForm } from '@/components/bills/bill-form'
import { BillIcon } from '@/components/bill-icon'
import { AddMoneyButton } from '@/components/ledger/add-money-button'
import { MarkPaidButton } from '@/components/ledger/ledger-button'
import { deleteAccountAction } from '@/app/actions/accounts'
import { deletePotAction } from '@/app/actions/pots'
import { deleteBillAction } from '@/app/actions/bills'
import { frequencyLabel, money, plural } from '@/lib/format'
import { potColorMap } from '@/lib/palette'

interface AccountShare { memberId: number; memberName: string; defaultPercentage: number }
interface Account { id: number; name: string; ownerId: number | null; ownerName: string | null; shares: AccountShare[] }
interface Pot { id: number; name: string; allocatedPence: number; accountId: number | null }
interface Split { id: number; memberId: number; memberName: string; percentage: number }
interface Bill { id: number; name: string; amountPence: number; frequency: string; potId: number | null; accountId: number | null; nextDueDate: Date; splits: Split[] }
interface Debt { id: number; name: string; minimumPaymentPence: number; paymentDueDate: Date | null; accountId: number | null; potId: number | null }
interface Member { id: number; name: string }

interface Props {
  accounts: Account[]
  pots: Pot[]
  bills: Bill[]
  debts: Debt[]
  members: Member[]
}

function getMemberBillAmount(bill: Bill, activeMemberId: number | null): number {
  if (!activeMemberId || bill.splits.length === 0) return bill.amountPence
  const split = bill.splits.find((s) => s.memberId === activeMemberId)
  if (!split) return bill.amountPence
  return Math.round(bill.amountPence * split.percentage / 100)
}

function isBillRelevantToMember(bill: Bill, activeMemberId: number | null): boolean {
  if (!activeMemberId || bill.splits.length === 0) return true
  return bill.splits.some((s) => s.memberId === activeMemberId)
}

type Editor =
  | { kind: 'account'; account: Account | null }
  | { kind: 'pot'; pot: Pot | null; accountId: number | null }
  | { kind: 'bill'; bill: Bill | null; accountId: number | null; potId: number | null }

export function FinancesView({ accounts, pots, bills, debts, members }: Props) {
  const { activeMemberId } = useMember()
  const [editor, setEditor] = useState<Editor | null>(null)
  const close = () => setEditor(null)
  const colors = potColorMap(pots)

  const visibleAccounts = accounts.filter((a) =>
    activeMemberId === null || a.ownerId === activeMemberId || a.shares.some((s) => s.memberId === activeMemberId))
  const relevant = (bill: Bill) => isBillRelevantToMember(bill, activeMemberId)

  const loosePots = pots.filter((p) => p.accountId === null
    && (activeMemberId === null || bills.some((b) => b.potId === p.id && relevant(b))))
  const looseBills = bills.filter((b) => b.potId === null && b.accountId === null && relevant(b))

  const billRow = (bill: Bill) => (
    <Row
      key={`bill-${bill.id}`}
      icon={<BillIcon name={bill.name} color={colors.get(bill.potId ?? -1)} />}
      title={bill.name}
      detail={`${frequencyLabel(bill.frequency)} · next ${format(bill.nextDueDate, 'd MMM yyyy')}`}
      value={money(getMemberBillAmount(bill, activeMemberId))}
      actions={
        <>
          <MarkPaidButton billId={bill.id} dueDate={bill.nextDueDate} />
          <ItemActions
            name={bill.name}
            onEdit={() => setEditor({ kind: 'bill', bill, accountId: null, potId: null })}
            onDelete={() => deleteBillAction(bill.id)}
          />
        </>
      }
    />
  )
  const debtRow = (debt: Debt) => (
    <Row
      key={`debt-${debt.id}`}
      icon={<span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-full bg-destructive/10 text-destructive"><CreditCard className="size-[18px]" /></span>}
      title={debt.name}
      detail={`Minimum payment${debt.paymentDueDate ? ` · next ${format(debt.paymentDueDate, 'd MMM yyyy')}` : ''}`}
      value={money(debt.minimumPaymentPence)}
    />
  )
  const potSection = (pot: Pot) => (
    <div key={pot.id}>
      <div
        className="mx-2 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-2xl px-3 py-1.5 sm:px-4"
        style={{ background: `color-mix(in oklab, ${colors.get(pot.id)} 16%, var(--card))` }}
      >
        <Dot color={colors.get(pot.id)!} />
        <h3 className="min-w-0 flex-1 truncate text-lg font-semibold">
          {pot.name} <span className="font-sans text-sm font-normal">{money(pot.allocatedPence)} a month</span>
        </h3>
        <div className="flex items-center gap-1 max-sm:w-full">
          <AddMoneyButton type="pot" id={pot.id} name={pot.name} />
          <Button variant="ghost" size="sm" onClick={() => setEditor({ kind: 'bill', bill: null, accountId: null, potId: pot.id })}><Plus /> Bill</Button>
          <span className="max-sm:ml-auto">
            <ItemActions
              name={pot.name}
              onEdit={() => setEditor({ kind: 'pot', pot, accountId: null })}
              onDelete={() => deletePotAction(pot.id)}
            />
          </span>
        </div>
      </div>
      <Rows>
        {bills.filter((b) => b.potId === pot.id).map(billRow)}
        {debts.filter((d) => d.potId === pot.id).map(debtRow)}
      </Rows>
    </div>
  )

  const addAccount = <Button onClick={() => setEditor({ kind: 'account', account: null })}><Plus /> Add account</Button>

  return (
    <>
      <PageHeader
        title="Accounts"
        description="Your bank accounts, with the pots and bills paid from each"
        action={visibleAccounts.length > 0 && addAccount}
      />

      {visibleAccounts.length === 0 && (
        <EmptyState icon={Landmark} title={activeMemberId ? 'No accounts for this member' : 'No accounts yet'} action={addAccount}>
          Add the account your pay goes into, then add its pots and bills.
        </EmptyState>
      )}

      <div className="space-y-6">
        {visibleAccounts.map((account) => {
          const accountPots = pots.filter((p) => p.accountId === account.id)
          const directBills = bills.filter((b) => b.potId === null && b.accountId === account.id)
          const directDebts = debts.filter((d) => d.potId === null && d.accountId === account.id)
          return (
            <Panel
              key={account.id}
              title={account.name}
              meta={[account.ownerName, account.shares.length > 0 && 'Shared', plural(accountPots.length, 'pot')].filter(Boolean).join(' · ')}
              action={
                <div className="flex items-center gap-1">
                  <Button variant="outline" size="sm" onClick={() => setEditor({ kind: 'pot', pot: null, accountId: account.id })}><Plus /> Pot</Button>
                  <Button variant="outline" size="sm" onClick={() => setEditor({ kind: 'bill', bill: null, accountId: account.id, potId: null })}><Plus /> Bill</Button>
                  <ItemActions
                    name={account.name}
                    warning="Move or delete its pots, bills and debts first."
                    onEdit={() => setEditor({ kind: 'account', account })}
                    onDelete={() => deleteAccountAction(account.id)}
                  />
                </div>
              }
            >
              {accountPots.map(potSection)}
              {directBills.length + directDebts.length > 0 && (
                <div>
                  <h3 className="mx-2 rounded-2xl bg-muted px-3 py-2.5 text-lg font-semibold sm:px-4">Not in a pot</h3>
                  <Rows>{directBills.map(billRow)}{directDebts.map(debtRow)}</Rows>
                </div>
              )}
              {accountPots.length + directBills.length + directDebts.length === 0 && (
                <p className="px-5 pb-6 text-sm text-muted-foreground sm:px-6">No pots or bills yet.</p>
              )}
            </Panel>
          )
        })}

        {loosePots.length + looseBills.length > 0 && (
          <Panel title="No account" meta="Edit these to choose which account pays for them">
            {loosePots.map(potSection)}
            {looseBills.length > 0 && <Rows>{looseBills.map(billRow)}</Rows>}
          </Panel>
        )}
      </div>

      <Dialog open={editor !== null} onOpenChange={(open) => !open && close()}>
        {editor?.kind === 'account' && <AccountForm account={editor.account} members={members} onClose={close} />}
        {editor?.kind === 'pot' && <PotForm pot={editor.pot} accounts={accounts} defaultAccountId={editor.accountId} onClose={close} />}
        {editor?.kind === 'bill' && (
          <BillForm
            bill={editor.bill} pots={pots} accounts={accounts} members={members}
            defaultPotId={editor.potId} defaultAccountId={editor.accountId} onClose={close}
          />
        )}
      </Dialog>
    </>
  )
}
