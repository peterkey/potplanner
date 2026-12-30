import 'server-only'
import { db } from '@/lib/db'
import { debts } from '@/lib/db/schema'
import { eq } from 'drizzle-orm'
import { recordPassedDebtPayments } from '@/lib/dal/ledger'
import { rollDueDateForward, toCalendarDay } from '@/lib/engine/ledger'

/**
 * The balance typed into the form is what is owed today, so a due date that has
 * already passed moves on without taking another payment off.
 */
function upcomingDueDate(date: Date | null, dueDay: number | null) {
  if (!date) return { paymentDueDate: null, dueDay: null }
  const day = dueDay ?? date.getUTCDate()
  return { paymentDueDate: rollDueDateForward(date, 'monthly', toCalendarDay(new Date()), day), dueDay: day }
}

export async function getDebts() {
  await recordPassedDebtPayments()
  return db.select().from(debts).orderBy(debts.createdAt)
}

export async function createDebt(
  name: string,
  balancePence: number,
  interestRate: number,
  minimumPaymentPence: number,
  paymentDueDate: Date | null,
  accountId: number | null,
  potId: number | null,
  memberId: number | null
) {
  const [debt] = await db
    .insert(debts)
    .values({ name, balancePence, interestRate, minimumPaymentPence, accountId, potId, memberId, ...upcomingDueDate(paymentDueDate, null) })
    .returning()
  return debt
}

export async function updateDebt(
  id: number,
  name: string,
  balancePence: number,
  interestRate: number,
  minimumPaymentPence: number,
  paymentDueDate: Date | null,
  accountId: number | null,
  potId: number | null,
  memberId: number | null
) {
  const [existing] = await db.select().from(debts).where(eq(debts.id, id))
  const unchanged = existing?.paymentDueDate?.getTime() === paymentDueDate?.getTime()
  const [debt] = await db
    .update(debts)
    .set({ name, balancePence, interestRate, minimumPaymentPence, accountId, potId, memberId, ...upcomingDueDate(paymentDueDate, unchanged ? existing?.dueDay ?? null : null) })
    .where(eq(debts.id, id))
    .returning()
  return debt
}

export async function deleteDebt(id: number) {
  await db.delete(debts).where(eq(debts.id, id))
}
