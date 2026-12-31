import { addDays, startOfDay } from 'date-fns'
import { getBillOccurrences } from './bills'
import type { BillFrequency } from './types'

interface Schedule {
  frequency: string
  nextDueDate: Date | string
}

export interface UpcomingBill<T> {
  bill: T
  dueDate: Date
  /** The payment "Mark as paid" would record */
  isNext: boolean
  overdue: boolean
}

/**
 * Payments still to make in the next `days` days, soonest first. Anything before
 * a bill's next due date has been paid, so it is left out.
 */
export function getUpcomingBills<T extends Schedule>(bills: T[], now: Date, days: number): UpcomingBill<T>[] {
  const today = startOfDay(now)
  const end = addDays(today, days + 1)
  return bills
    .flatMap((bill) => {
      const next = new Date(bill.nextDueDate)
      const from = next > today ? next : today
      const later = getBillOccurrences(
        { frequency: bill.frequency as BillFrequency, nextDueDate: next }, from, new Date(end.getTime() - 1),
      ).filter((d) => d > next)
      return (next < end ? [next, ...later] : []).map((dueDate) => ({
        bill, dueDate, isNext: dueDate === next, overdue: dueDate < today,
      }))
    })
    .sort((a, b) => a.dueDate.getTime() - b.dueDate.getTime())
}
