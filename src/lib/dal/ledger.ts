import 'server-only'
import { and, eq, gt, isNotNull, lt } from 'drizzle-orm'
import { db } from '@/lib/db'
import { bills, debts, pots, savingsGoals, transferHistory } from '@/lib/db/schema'
import { applyPassedDebtPayments, nextDueDateAfterPayment, toCalendarDay } from '@/lib/engine/ledger'

/** A problem worth showing to the user as it is. */
export class LedgerError extends Error {}

function paymentSource(item: { potId: number | null; accountId: number | null }) {
  if (item.potId !== null) return { sourceType: 'pot', sourceId: item.potId }
  if (item.accountId !== null) return { sourceType: 'account', sourceId: item.accountId }
  return { sourceType: 'external', sourceId: null }
}

/** `expectedDueDate` is the date the user saw, so a double click cannot pay twice. */
export async function markBillPaid(id: number, expectedDueDate: Date) {
  await db.transaction(async (tx) => {
    const [bill] = await tx.select().from(bills).where(eq(bills.id, id)).for('update')
    if (!bill) throw new LedgerError('That bill no longer exists.')
    if (bill.nextDueDate.getTime() !== expectedDueDate.getTime()) {
      throw new LedgerError('This bill has already been updated. Refresh the page to see it.')
    }
    const newDueDate = nextDueDateAfterPayment(
      bill.nextDueDate, bill.frequency, toCalendarDay(new Date()), bill.dueDay ?? undefined,
    )
    await tx.insert(transferHistory).values({
      ...paymentSource(bill),
      destinationType: 'external',
      amountPence: bill.amountPence,
      description: bill.name,
      kind: 'bill_payment',
      billId: bill.id,
      previousDueDate: bill.nextDueDate,
      newDueDate,
    })
    await tx.update(bills)
      .set({ nextDueDate: newDueDate, dueDay: bill.dueDay ?? bill.nextDueDate.getUTCDate() })
      .where(eq(bills.id, id))
  })
}

export async function addMoney(type: 'pot' | 'goal', id: number, amountPence: number) {
  const [target] = type === 'pot'
    ? await db.select({ name: pots.name, accountId: pots.accountId }).from(pots).where(eq(pots.id, id))
    : await db.select({ name: savingsGoals.name }).from(savingsGoals).where(eq(savingsGoals.id, id))
  if (!target) throw new LedgerError(`That ${type} no longer exists.`)
  const accountId = 'accountId' in target ? target.accountId : null

  await db.insert(transferHistory).values({
    ...paymentSource({ potId: null, accountId: accountId as number | null }),
    destinationType: type,
    destinationId: id,
    amountPence,
    description: `Added to ${target.name}`,
    kind: 'deposit',
  })
}

/**
 * Records the minimum payment for every debt whose due date has passed. The app
 * has no scheduler, so this runs whenever debts are read. The row lock and the
 * moved due date make it safe to run at any time, any number of times.
 */
export async function recordPassedDebtPayments() {
  const today = toCalendarDay(new Date())
  const isDue = and(isNotNull(debts.paymentDueDate), lt(debts.paymentDueDate, today), gt(debts.balancePence, 0))
  const due = await db.select({ id: debts.id }).from(debts).where(isDue)

  for (const { id } of due) {
    await db.transaction(async (tx) => {
      const [debt] = await tx.select().from(debts).where(and(eq(debts.id, id), isDue)).for('update')
      if (!debt?.paymentDueDate) return
      const dueDay = debt.dueDay ?? debt.paymentDueDate.getUTCDate()
      const result = applyPassedDebtPayments({ ...debt, dueDate: debt.paymentDueDate, dueDay }, today)
      await tx.insert(transferHistory).values(result.payments.map((p) => ({
        ...paymentSource(debt),
        destinationType: 'debt',
        destinationId: debt.id,
        amountPence: p.paymentPence,
        description: p.interestPence > 0
          ? `${debt.name} (includes £${(p.interestPence / 100).toFixed(2)} interest)`
          : debt.name,
        kind: 'debt_payment',
        principalPence: p.principalPence,
        createdAt: p.dueDate,
      })))
      await tx.update(debts)
        .set({ balancePence: result.balancePence, paymentDueDate: result.dueDate, dueDay })
        .where(eq(debts.id, id))
    })
  }
}

/** Undoes an entry by adding its opposite. The original stays in the history. */
export async function undoEntry(id: number) {
  await db.transaction(async (tx) => {
    const [entry] = await tx.select().from(transferHistory).where(eq(transferHistory.id, id)).for('update')
    if (!entry || entry.kind === null || entry.kind === 'reversal') {
      throw new LedgerError('This entry cannot be undone.')
    }
    const [existing] = await tx.select({ id: transferHistory.id })
      .from(transferHistory).where(eq(transferHistory.reversesId, id))
    if (existing) throw new LedgerError('This entry has already been undone.')

    await tx.insert(transferHistory).values({
      sourceType: entry.destinationType,
      sourceId: entry.destinationId,
      destinationType: entry.sourceType,
      destinationId: entry.sourceId,
      amountPence: entry.amountPence,
      description: `Reversed: ${entry.description ?? ''}`.trim(),
      kind: 'reversal',
      reversesId: entry.id,
    })

    if (entry.kind === 'bill_payment' && entry.billId !== null && entry.previousDueDate && entry.newDueDate) {
      // Only if the date is still where this payment left it
      await tx.update(bills).set({ nextDueDate: entry.previousDueDate })
        .where(and(eq(bills.id, entry.billId), eq(bills.nextDueDate, entry.newDueDate)))
    }
    if (entry.kind === 'debt_payment' && entry.destinationId !== null && entry.principalPence !== null) {
      // The due date stays: putting it back would record the same payment again
      const [debt] = await tx.select().from(debts).where(eq(debts.id, entry.destinationId)).for('update')
      if (debt) {
        await tx.update(debts)
          .set({ balancePence: Math.max(0, debt.balancePence + entry.principalPence) })
          .where(eq(debts.id, debt.id))
      }
    }
  })
}
