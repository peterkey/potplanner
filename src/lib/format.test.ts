import { describe, expect, it } from 'vitest'
import { money, whenDue } from './format'
import { getPotLeft } from './engine/pots'

describe('whenDue', () => {
  const now = new Date(2026, 11, 30, 22)
  it.each([
    [new Date(2026, 11, 29), 'Yesterday'],
    [new Date(2026, 11, 30), 'Today'],
    [new Date(2026, 11, 31), 'Tomorrow'],
    [new Date(2027, 0, 4), 'In 5 days'],
    [new Date(2027, 1, 7), 'Sun 7 Feb'],
  ])('%s is %s', (date, label) => expect(whenDue(date, now)).toBe(label))
})

it('writes money with separators and a real minus sign', () => {
  expect(money(-123456)).toBe('−£1,234.56')
})

it('counts added money in what a pot has left, and goes negative when overspent', () => {
  expect(getPotLeft({ allocatedPence: 1000, addedPence: 500, paidPence: 300 })).toBe(1200)
  expect(getPotLeft({ allocatedPence: 1000, addedPence: 0, paidPence: 1500 })).toBe(-500)
})
