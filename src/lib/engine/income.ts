import Decimal from 'decimal.js'
import type { Bill, Pot, IncomeValidation, IncomeSource } from './types'
import { getBillOccurrences, getMonthlyBillCost } from './bills'

/**
 * Validates an income value in pence.
 * Must be a non-negative finite integer.
 */
export function validateIncome(pence: number): IncomeValidation {
  if (!Number.isFinite(pence) || !Number.isInteger(pence) || pence < 0) {
    return { valid: false, error: 'Income must be a non-negative integer' }
  }
  return { valid: true, value: pence }
}

/**
 * Totals the pay landing in [windowStart, windowEnd), counting each source on
 * its own schedule. A payday on windowEnd belongs to the next window.
 */
export function getIncomeInWindow(
  incomes: IncomeSource[],
  windowStart: Date,
  windowEnd: Date,
): number {
  const inclusiveEnd = new Date(windowEnd.getTime() - 1)
  return incomes.reduce((total, income) => {
    const payDate = new Date(income.nextPayDate)
    payDate.setHours(0, 0, 0, 0)
    const payDays = getBillOccurrences(
      { frequency: income.frequency, nextDueDate: payDate }, windowStart, inclusiveEnd,
    )
    return total + payDays.length * income.amountPence
  }, 0)
}

/**
 * Calculates disposable income in pence using Decimal arithmetic to avoid
 * float accumulation errors.
 *
 * Result can be negative if pots + bills exceed income — this is intentional
 * and must NOT be clamped.
 */
export function calculateDisposableIncome(
  incomePence: number,
  pots: Pot[],
  bills: Bill[],
  year: number,
  month: number
): number {
  const income = new Decimal(incomePence)
  const potTotal = pots.reduce((acc, p) => acc.plus(p.allocatedPence), new Decimal(0))
  const billTotal = bills.reduce(
    (acc, b) => acc.plus(getMonthlyBillCost(b, year, month)),
    new Decimal(0)
  )
  return income.minus(potTotal).minus(billTotal).toNumber()
}
