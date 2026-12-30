import Decimal from 'decimal.js'
import type { BillFrequency } from './types'

/**
 * Due dates are calendar days stored as midnight UTC, so all arithmetic here is
 * in UTC. Local-time arithmetic would shift a day when the clocks change.
 */
export function toCalendarDay(now: Date): Date {
  return new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()))
}

const STEP_DAYS = { weekly: 7, biweekly: 14, four_weekly: 28 } as const

/**
 * Next due date after `due`. `dueDay` is the day of the month the user chose:
 * a bill due on the 31st goes to 28 Feb, then back to 31 Mar.
 */
export function advanceDueDate(due: Date, frequency: BillFrequency, dueDay = due.getUTCDate()): Date {
  if (frequency !== 'monthly' && frequency !== 'annual') {
    return new Date(Date.UTC(due.getUTCFullYear(), due.getUTCMonth(), due.getUTCDate() + STEP_DAYS[frequency]))
  }
  const months = due.getUTCMonth() + (frequency === 'monthly' ? 1 : 12)
  const lastDay = new Date(Date.UTC(due.getUTCFullYear(), months + 1, 0)).getUTCDate()
  return new Date(Date.UTC(due.getUTCFullYear(), months, Math.min(dueDay, lastDay)))
}

/** Moves a due date on until it is `today` or later. */
export function rollDueDateForward(due: Date, frequency: BillFrequency, today: Date, dueDay?: number): Date {
  const day = dueDay ?? due.getUTCDate()
  let next = due
  while (next < today) next = advanceDueDate(next, frequency, day)
  return next
}

/** Due date after paying a bill: always at least one period on, and never in the past. */
export function nextDueDateAfterPayment(due: Date, frequency: BillFrequency, today: Date, dueDay?: number): Date {
  const day = dueDay ?? due.getUTCDate()
  return rollDueDateForward(advanceDueDate(due, frequency, day), frequency, today, day)
}

export interface DebtPayment {
  dueDate: Date
  paymentPence: number
  interestPence: number
  /** How much the amount owed fell by. Negative if interest exceeds the payment. */
  principalPence: number
}

/**
 * Applies every minimum payment whose due date has passed: a month's interest is
 * added, then the payment comes off. A payment due today has not passed yet.
 */
export function applyPassedDebtPayments(
  debt: { balancePence: number; interestRate: number; minimumPaymentPence: number; dueDate: Date; dueDay?: number },
  today: Date,
): { payments: DebtPayment[]; balancePence: number; dueDate: Date } {
  const day = debt.dueDay ?? debt.dueDate.getUTCDate()
  const payments: DebtPayment[] = []
  let balancePence = debt.balancePence
  let dueDate = debt.dueDate

  while (dueDate < today && balancePence > 0) {
    const interestPence = new Decimal(balancePence)
      .times(debt.interestRate).div(10000).div(12)
      .toDecimalPlaces(0, Decimal.ROUND_HALF_UP).toNumber()
    const paymentPence = Math.min(debt.minimumPaymentPence, balancePence + interestPence)
    const principalPence = paymentPence - interestPence
    payments.push({ dueDate, paymentPence, interestPence, principalPence })
    balancePence -= principalPence
    dueDate = advanceDueDate(dueDate, 'monthly', day)
  }

  return { payments, balancePence, dueDate }
}

export interface LedgerEntry {
  id: number
  kind: string | null
  sourceType: string
  sourceId: number | null
  destinationType: string
  destinationId: number | null
  amountPence: number
  description: string | null
  reversesId: number | null
}

/** Entries recorded before `reversesId` existed marked an undo in the description. */
function isLegacyReversal(e: LedgerEntry): boolean {
  return e.kind === null && (e.description?.startsWith('Reversed:') ?? false)
}

/** Drops undone entries along with the entries that undid them. */
export function withoutUndone<T extends LedgerEntry>(entries: T[], undoneIds: Set<number>): T[] {
  return entries.filter((e) => e.reversesId === null && !undoneIds.has(e.id))
}

/** Money paid out of each pot. */
export function getSpentByPot(entries: LedgerEntry[]): Record<number, number> {
  const spent: Record<number, number> = {}
  for (const e of entries) {
    if (e.sourceType === 'pot' && e.sourceId !== null) {
      spent[e.sourceId] = (spent[e.sourceId] ?? 0) + e.amountPence
    }
    if (isLegacyReversal(e) && e.destinationType === 'pot' && e.destinationId !== null) {
      spent[e.destinationId] = (spent[e.destinationId] ?? 0) - e.amountPence
    }
  }
  return spent
}

/** Money added to one pot or goal. */
export function getAddedTo(entries: LedgerEntry[], type: 'pot' | 'goal', id: number): number {
  return entries
    .filter((e) => e.destinationType === type && e.destinationId === id && !isLegacyReversal(e))
    .reduce((sum, e) => sum + e.amountPence, 0)
}
