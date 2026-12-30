import { differenceInCalendarDays, format } from 'date-fns'
import type { BillFrequency } from '@/lib/engine/types'

/** Stands for money coming from, or going to, anywhere PotPlanner does not track. */
export const OUTSIDE = 'External'

export function money(pence: number): string {
  const pounds = (Math.abs(pence) / 100).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  return `${pence < 0 ? '−' : ''}£${pounds}`
}

export const FREQUENCY_LABELS: Record<BillFrequency, string> = {
  weekly: 'Weekly',
  biweekly: 'Every 2 weeks',
  four_weekly: 'Every 4 weeks',
  monthly: 'Monthly',
  annual: 'Yearly',
}

export function frequencyLabel(frequency: string): string {
  return FREQUENCY_LABELS[frequency as BillFrequency] ?? frequency
}

export function plural(count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? '' : 's'}`
}

/** "Today", "In 5 days" or, further off, "Sun 7 Feb". */
export function whenDue(date: Date, now: Date): string {
  const days = differenceInCalendarDays(date, now)
  if (days < 0) return days === -1 ? 'Yesterday' : `${-days} days ago`
  if (days === 0) return 'Today'
  if (days === 1) return 'Tomorrow'
  return days <= 14 ? `In ${days} days` : format(date, 'EEE d MMM')
}
