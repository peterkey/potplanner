import { describe, expect, it } from 'vitest'
import {
  advanceDueDate, applyPassedDebtPayments, getAddedTo, getSpentByPot, nextDueDateAfterPayment,
  rollDueDateForward, withoutUndone, type LedgerEntry,
} from './ledger'

const day = (y: number, m: number, d: number) => new Date(Date.UTC(y, m - 1, d))

describe('due dates', () => {
  it('returns to the 31st after a short month', () => {
    const feb = advanceDueDate(day(2027, 1, 31), 'monthly', 31)
    expect(feb).toEqual(day(2027, 2, 28))
    expect(advanceDueDate(feb, 'monthly', 31)).toEqual(day(2027, 3, 31))
  })
  it('crosses the year end', () => {
    expect(advanceDueDate(day(2026, 12, 15), 'monthly')).toEqual(day(2027, 1, 15))
  })
  it('handles annual bills on 29 February', () => {
    expect(advanceDueDate(day(2028, 2, 29), 'annual', 29)).toEqual(day(2029, 2, 28))
  })
  it.each([['weekly', 8], ['biweekly', 15], ['four_weekly', 29]] as const)('advances %s bills', (f, d) => {
    expect(advanceDueDate(day(2027, 1, 1), f)).toEqual(day(2027, 1, d))
  })
  it('moves an early payment on one period', () => {
    expect(nextDueDateAfterPayment(day(2027, 1, 5), 'monthly', day(2026, 12, 30))).toEqual(day(2027, 2, 5))
  })
  it('catches up a bill whose date was left in the past', () => {
    expect(nextDueDateAfterPayment(day(2026, 6, 15), 'monthly', day(2026, 12, 30))).toEqual(day(2027, 1, 15))
  })
  it('leaves a date that is today', () => {
    expect(rollDueDateForward(day(2027, 1, 5), 'monthly', day(2027, 1, 5))).toEqual(day(2027, 1, 5))
  })
})

describe('applyPassedDebtPayments', () => {
  const debt = { balancePence: 100000, interestRate: 1200, minimumPaymentPence: 10000, dueDate: day(2026, 12, 15) }

  it('does nothing before or on the due date', () => {
    expect(applyPassedDebtPayments(debt, day(2026, 12, 15)).payments).toEqual([])
  })
  it('adds interest then takes off the payment once the date passes', () => {
    const r = applyPassedDebtPayments(debt, day(2026, 12, 16))
    expect(r.payments).toEqual([
      { dueDate: day(2026, 12, 15), paymentPence: 10000, interestPence: 1000, principalPence: 9000 },
    ])
    expect(r.balancePence).toBe(91000)
    expect(r.dueDate).toEqual(day(2027, 1, 15))
  })
  it('catches up each missed month', () => {
    const r = applyPassedDebtPayments({ ...debt, interestRate: 0 }, day(2027, 3, 1))
    expect(r.payments).toHaveLength(3)
    expect(r.balancePence).toBe(70000)
    expect(r.dueDate).toEqual(day(2027, 3, 15))
  })
  it('stops at zero and never overpays', () => {
    const r = applyPassedDebtPayments({ ...debt, balancePence: 15000, interestRate: 0 }, day(2027, 12, 1))
    expect(r.payments.map((p) => p.paymentPence)).toEqual([10000, 5000])
    expect(r.balancePence).toBe(0)
  })
  it('grows the debt when interest is more than the payment', () => {
    const r = applyPassedDebtPayments({ ...debt, minimumPaymentPence: 500 }, day(2026, 12, 16))
    expect(r.balancePence).toBe(100500)
  })
})

describe('ledger totals', () => {
  const entry = (o: Partial<LedgerEntry>): LedgerEntry => ({
    id: 1, kind: 'deposit', sourceType: 'external', sourceId: null, destinationType: 'external',
    destinationId: null, amountPence: 1000, description: null, reversesId: null, ...o,
  })

  it('does not treat money added to a pot as negative spending', () => {
    const entries = [
      entry({ id: 1, kind: 'bill_payment', sourceType: 'pot', sourceId: 7 }),
      entry({ id: 2, destinationType: 'pot', destinationId: 7, amountPence: 400 }),
    ]
    expect(getSpentByPot(entries)).toEqual({ 7: 1000 })
    expect(getAddedTo(entries, 'pot', 7)).toBe(400)
  })
  it('ignores undone entries and their undo', () => {
    const entries = [
      entry({ id: 1, destinationType: 'goal', destinationId: 3 }),
      entry({ id: 2, kind: 'reversal', sourceType: 'goal', sourceId: 3, reversesId: 1 }),
      entry({ id: 3, destinationType: 'goal', destinationId: 3, amountPence: 250 }),
    ]
    expect(getAddedTo(withoutUndone(entries, new Set([1])), 'goal', 3)).toBe(250)
  })
  it('still understands reversals from older versions', () => {
    const entries = [
      entry({ id: 1, kind: null, sourceType: 'pot', sourceId: 7, description: 'Rent' }),
      entry({ id: 2, kind: null, destinationType: 'pot', destinationId: 7, description: 'Reversed: Rent' }),
    ]
    expect(getSpentByPot(entries)).toEqual({ 7: 0 })
    expect(getAddedTo(entries, 'pot', 7)).toBe(0)
  })
})
