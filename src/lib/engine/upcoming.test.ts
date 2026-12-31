import { describe, expect, it } from 'vitest'
import { getUpcomingBills } from './upcoming'

const now = new Date(2026, 11, 30, 12)
const run = (frequency: string, nextDueDate: Date) => getUpcomingBills([{ frequency, nextDueDate }], now, 30)

describe('getUpcomingBills', () => {
  it('leaves out a payment already made', () => {
    // January's rent was paid early, so the next one is in February
    expect(run('monthly', new Date(2027, 1, 2))).toEqual([])
  })
  it('lists each payment and marks the next one', () => {
    const list = run('weekly', new Date(2027, 0, 8))
    expect(list.map((u) => [u.dueDate.getDate(), u.isNext])).toEqual([[8, true], [15, false], [22, false], [29, false]])
  })
  it('includes a bill due today without calling it overdue', () => {
    expect(run('monthly', new Date(2026, 11, 30))[0].overdue).toBe(false)
  })
  it('keeps an unpaid past bill at the top', () => {
    const list = run('monthly', new Date(2026, 11, 20))
    expect(list.map((u) => [u.dueDate.getDate(), u.overdue])).toEqual([[20, true], [20, false]])
  })
})
