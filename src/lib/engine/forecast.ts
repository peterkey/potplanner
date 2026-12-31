import Decimal from 'decimal.js'
import { endOfMonth } from 'date-fns'
import type { ForecastInput, ForecastMonth, BillOccurrence, Pot, Bill, PayFrequency, PayPeriodForecast } from './types'
import { getBillOccurrences } from './bills'
import { getWindowEnd } from './paycheck'

const PERIODS_PER_YEAR: Record<PayFrequency, number> = {
  weekly: 52,
  biweekly: 26,
  four_weekly: 13,
  monthly: 12,
}

/**
 * Projects cash flow for N pay periods starting from firstPeriodStart.
 *
 * Each period covers [periodStart, periodEnd) where periodEnd is the exclusive
 * start of the next period. Bill queries use periodEnd - 1ms so boundary dates
 * fall in exactly one window.
 *
 * Pot allocations are prorated: monthly × 12 / periodsPerYear.
 *
 * Bills linked to a pot are paid from that pot, so only the allocation is
 * deducted, plus any amount the pot cannot cover. Unspent money never
 * carries forward: pots start afresh every payday for monthly pay. For more
 * frequent pay they start afresh each calendar month, because a pot's allocation
 * is monthly and one payday only funds part of it.
 */
export function forecastPayPeriods(
  firstPeriodStart: Date,
  frequency: PayFrequency,
  incomePerPeriod: number | ((periodStart: Date, periodEnd: Date) => number),
  pots: Pot[],
  bills: Bill[],
  n: number,
  startingBalancePence = 0,
): PayPeriodForecast[] {
  const results: PayPeriodForecast[] = []
  let cumulativeBalance = new Decimal(startingBalancePence)
  let periodStart = new Date(firstPeriodStart)

  const periodsPerYear = PERIODS_PER_YEAR[frequency]
  const potAllocationsPence = pots.reduce(
    (acc, p) => acc + Math.round((p.allocatedPence * 12) / periodsPerYear),
    0,
  )
  const monthlyAllocations = new Map(pots.map((p) => [p.id, p.allocatedPence]))
  // What is left in each pot, keyed by pot and the cycle it was funded for
  const potBalances = new Map<string, number>()

  for (let i = 0; i < n; i++) {
    const nextStart = getWindowEnd(periodStart, frequency)
    // Use 1ms before next period start as inclusive endDate to avoid double-counting boundary dates
    const inclusiveEnd = new Date(nextStart.getTime() - 1)
    const incomePence =
      typeof incomePerPeriod === 'function' ? incomePerPeriod(periodStart, nextStart) : incomePerPeriod

    let directBillsPence = 0
    let potShortfallPence = 0

    const billsDue: BillOccurrence[] = []
    let totalBillsPence = new Decimal(0)

    for (const bill of bills) {
      const occurrenceDates = getBillOccurrences(bill, periodStart, inclusiveEnd)
      for (const dueDate of occurrenceDates) {
        billsDue.push({ billId: bill.id, name: bill.name, amountPence: bill.amountPence, dueDate, potId: bill.potId })
        totalBillsPence = totalBillsPence.plus(bill.amountPence)
        const allocation = bill.potId === null ? undefined : monthlyAllocations.get(bill.potId)
        if (allocation === undefined) {
          directBillsPence += bill.amountPence
        } else {
          const cycle = frequency === 'monthly' ? i : `${dueDate.getFullYear()}-${dueDate.getMonth()}`
          const key = `${bill.potId}:${cycle}`
          const balance = potBalances.get(key) ?? allocation
          const covered = Math.min(balance, bill.amountPence)
          potBalances.set(key, balance - covered)
          potShortfallPence += bill.amountPence - covered
        }
      }
    }

    const disposableIncomePence = new Decimal(incomePence)
      .minus(potAllocationsPence)
      .minus(directBillsPence)
      .minus(potShortfallPence)

    cumulativeBalance = cumulativeBalance.plus(disposableIncomePence)

    results.push({
      periodStart: new Date(periodStart),
      periodEnd: new Date(nextStart),
      incomePence,
      billsDue,
      totalBillsPence: totalBillsPence.toNumber(),
      directBillsPence,
      potAllocationsPence,
      potShortfallPence,
      disposableIncomePence: disposableIncomePence.toNumber(),
      cumulativeBalancePence: cumulativeBalance.toNumber(),
    })

    periodStart = nextStart
  }

  return results
}

/**
 * Projects cash flow for N months starting from the given month in ForecastInput.
 *
 * For each month:
 * - Collects all bill occurrences using getBillOccurrences (actual counts, not annualised)
 * - Computes disposableIncomePence = income - potAllocations - totalBills
 * - Tracks cumulativeBalancePence as a running total from startingBalancePence
 *
 * All arithmetic uses Decimal to prevent float accumulation errors.
 * Result can include negative disposable income (over-allocated) — never clamped.
 */
export function forecastMonths(input: ForecastInput, n: number): ForecastMonth[] {
  const results: ForecastMonth[] = []
  let cumulativeBalance = new Decimal(input.startingBalancePence)
  let currentYear = input.startYear
  let currentMonth = input.startMonth

  for (let i = 0; i < n; i++) {
    const monthStart = new Date(currentYear, currentMonth - 1, 1)
    const monthEnd = endOfMonth(monthStart) // 23:59:59.999 — correct for <= comparison

    // Collect bill occurrences for this month
    const billsDue: BillOccurrence[] = []
    let totalBillsPence = new Decimal(0)

    for (const bill of input.bills) {
      const occurrenceDates = getBillOccurrences(bill, monthStart, monthEnd)
      for (const dueDate of occurrenceDates) {
        billsDue.push({
          billId: bill.id,
          name: bill.name,
          amountPence: bill.amountPence,
          dueDate,
          potId: bill.potId,
        })
        totalBillsPence = totalBillsPence.plus(bill.amountPence)
      }
    }

    // Sum pot allocations
    const potAllocationsPence = input.pots.reduce(
      (acc, p) => acc.plus(p.allocatedPence),
      new Decimal(0)
    )

    // Disposable income = income - pot allocations - bills
    const disposableIncomePence = new Decimal(input.monthlyIncomePence)
      .minus(potAllocationsPence)
      .minus(totalBillsPence)

    // Accumulate cumulative balance
    cumulativeBalance = cumulativeBalance.plus(disposableIncomePence)

    results.push({
      year: currentYear,
      month: currentMonth,
      incomePence: input.monthlyIncomePence,
      billsDue,
      totalBillsPence: totalBillsPence.toNumber(),
      potAllocationsPence: potAllocationsPence.toNumber(),
      disposableIncomePence: disposableIncomePence.toNumber(),
      cumulativeBalancePence: cumulativeBalance.toNumber(),
    })

    // Advance to next month (with year rollover)
    currentMonth++
    if (currentMonth > 12) {
      currentMonth = 1
      currentYear++
    }
  }

  return results
}
