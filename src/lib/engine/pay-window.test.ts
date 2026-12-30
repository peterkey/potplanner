import { describe, it, expect } from 'vitest'
import { calculatePayWindowAllocations } from './paycheck'
import { forecastPayPeriods } from './forecast'
import { getIncomeInWindow } from './income'
import { getBillOccurrences } from './bills'
import type { Bill, Pot } from './types'

const bill = (o: Partial<Bill> = {}): Bill => ({
  id: 1, name: 'Rent', amountPence: 50000, frequency: 'monthly', potId: null,
  nextDueDate: new Date(2027, 0, 28), ...o,
})
const pot = (o: Partial<Pot> = {}): Pot => ({
  id: 1, name: 'Bills', allocatedPence: 50000, rollover: false, ...o,
})

describe('getBillOccurrences - day-based bill due mid-window', () => {
  it('includes earlier occurrences in the window', () => {
    const dates = getBillOccurrences(
      bill({ frequency: 'weekly', nextDueDate: new Date(2027, 0, 20) }),
      new Date(2027, 0, 1), new Date(2027, 0, 31),
    )
    expect(dates.map((d) => d.getDate())).toEqual([6, 13, 20, 27])
  })
})

describe('calculatePayWindowAllocations - payday boundaries', () => {
  it('counts a bill due on payday once', () => {
    const r = calculatePayWindowAllocations(new Date(2027, 0, 28), 'monthly', [], [], [bill()])
    expect(r.totalNeededPence).toBe(50000)
    expect(r.unlinkedBills[0].dueDate).toEqual(new Date(2027, 0, 28))
  })

  it('treats an overridden window end as exclusive', () => {
    const r = calculatePayWindowAllocations(
      new Date(2027, 0, 1), 'monthly', [], [],
      [bill({ nextDueDate: new Date(2027, 1, 1) })], new Date(2027, 1, 1),
    )
    expect(r.unlinkedBills.map((b) => b.dueDate)).toEqual([new Date(2027, 0, 1)])
  })
})

describe('getIncomeInWindow', () => {
  const start = new Date(2027, 0, 1)
  const end = new Date(2027, 1, 1)

  it('counts each source on its own schedule', () => {
    const total = getIncomeInWindow([
      { amountPence: 200000, frequency: 'monthly', nextPayDate: new Date(2027, 0, 28) },
      { amountPence: 10000, frequency: 'weekly', nextPayDate: new Date(2027, 0, 15) }, // 1, 8, 15, 22, 29
    ], start, end)
    expect(total).toBe(250000)
  })

  it('excludes a payday on the window end', () => {
    expect(getIncomeInWindow(
      [{ amountPence: 10000, frequency: 'four_weekly', nextPayDate: end }], new Date(2027, 0, 5), end,
    )).toBe(0)
  })
})

describe('forecastPayPeriods - pots and their bills', () => {
  const run = (pots: Pot[], bills: Bill[], n = 1) =>
    forecastPayPeriods(new Date(2027, 0, 1), 'monthly', 200000, pots, bills, n)

  it('deducts a pot once when it covers its bills', () => {
    expect(run([pot()], [bill({ potId: 1 })])[0].disposableIncomePence).toBe(150000)
  })

  it('also deducts the amount bills go over the pot', () => {
    const [p] = run([pot()], [bill({ potId: 1, amountPence: 60000 })])
    expect(p.potShortfallPence).toBe(10000)
    expect(p.disposableIncomePence).toBe(140000)
  })

  it('deducts bills outside any known pot in full', () => {
    const [p] = run([pot()], [bill(), bill({ id: 2, potId: 99 })])
    expect(p.directBillsPence).toBe(100000)
    expect(p.disposableIncomePence).toBe(50000)
  })

  it('does not let one pot cover another', () => {
    const [p] = run([pot(), pot({ id: 2, allocatedPence: 1000 })], [bill({ potId: 2, amountPence: 3000 })])
    expect(p.potShortfallPence).toBe(2000)
  })

  it('carries unspent pot money forward to later bills', () => {
    const periods = run([pot({ allocatedPence: 5000 })],
      [bill({ potId: 1, frequency: 'annual', amountPence: 15000, nextDueDate: new Date(2027, 2, 10) })], 4)
    expect(periods.map((p) => p.potShortfallPence)).toEqual([0, 0, 0, 0])
    expect(periods.map((p) => p.disposableIncomePence)).toEqual([195000, 195000, 195000, 195000])
  })

  it('accepts income that varies by period', () => {
    const periods = forecastPayPeriods(new Date(2027, 0, 1), 'monthly',
      (start) => (start.getMonth() === 0 ? 100 : 200), [], [], 2)
    expect(periods.map((p) => p.incomePence)).toEqual([100, 200])
    expect(periods[1].cumulativeBalancePence).toBe(300)
  })
})
