export type BillFrequency = 'weekly' | 'biweekly' | 'four_weekly' | 'monthly' | 'annual'
export type PayFrequency = 'weekly' | 'biweekly' | 'four_weekly' | 'monthly'

export interface Pot {
  id: number
  name: string
  allocatedPence: number
  rollover: boolean
}

export interface Bill {
  id: number
  name: string
  amountPence: number
  frequency: BillFrequency
  potId: number | null
  accountId?: number | null
  nextDueDate: Date
}

export interface BillOccurrence {
  billId: number
  name: string
  amountPence: number
  dueDate: Date
  potId: number | null
}

export interface ForecastInput {
  monthlyIncomePence: number
  pots: Pot[]
  bills: Bill[]
  startingBalancePence: number
  startYear: number
  startMonth: number // 1-12
}

export interface ForecastMonth {
  year: number
  month: number // 1-12
  incomePence: number
  billsDue: BillOccurrence[]
  totalBillsPence: number
  potAllocationsPence: number
  disposableIncomePence: number
  cumulativeBalancePence: number
}

export interface IncomeSource {
  amountPence: number
  frequency: PayFrequency
  nextPayDate: Date
}

export interface PayPeriodForecast {
  periodStart: Date
  periodEnd: Date
  incomePence: number
  billsDue: BillOccurrence[]
  totalBillsPence: number
  /** Bills not paid from a pot */
  directBillsPence: number
  potAllocationsPence: number
  /** Bills paid from pots that the pots could not cover */
  potShortfallPence: number
  disposableIncomePence: number
  cumulativeBalancePence: number
}

export interface IncomeValidation {
  valid: boolean
  value?: number
  error?: string
}
