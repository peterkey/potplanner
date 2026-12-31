import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import type { ComponentProps } from 'react'

let activeMemberId: number | null = null
vi.mock('@/lib/context/member-context', () => ({
  useMember: () => ({ activeMemberId, setActiveMemberId: () => {} }),
}))

// Server actions reach the database; in the browser Next swaps them for a request
vi.mock('@/app/actions/ledger', () => ({ markBillPaidAction: vi.fn(), undoEntryAction: vi.fn() }))

import { DashboardView } from './dashboard-view'

const iso = (y: number, m: number, d: number) => new Date(y, m - 1, d).toISOString()
const props: ComponentProps<typeof DashboardView> = {
  billsWithSplits: [{
    id: 1, name: 'Rent', amountPence: 50000, frequency: 'monthly', potId: null, accountId: null,
    nextDueDate: iso(2027, 1, 28), splits: [],
  }],
  pots: [], accounts: [], debts: [], savingsGoals: [],
  incomes: [
    { id: 1, name: 'Salary', amountPence: 200000, frequency: 'monthly', nextPayDate: iso(2027, 1, 28), memberId: 1 },
    { id: 2, name: 'Side job', amountPence: 10000, frequency: 'weekly', nextPayDate: iso(2027, 1, 15), memberId: 1 },
  ],
}

describe('DashboardView', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2027, 0, 30, 12))
  })
  afterEach(() => { cleanup(); vi.useRealTimers() })

  it('shows a message instead of crashing for a member with no income', () => {
    activeMemberId = 2
    render(<DashboardView {...props} />)
    expect(screen.getByText('No income for this member')).toBeInTheDocument()
  })

  it('counts a payday bill once and each income on its own schedule', () => {
    activeMemberId = 1 // 28 Jan - 27 Feb: one salary, weekly pay on 29 Jan, 5, 12, 19, 26 Feb
    render(<DashboardView {...props} />)
    expect(screen.getAllByText('£2,500.00').length).toBeGreaterThan(0)
    expect(screen.getAllByText('£500.00').length).toBeGreaterThan(0)
    expect(screen.queryByText('£1,000.00')).toBeNull()
    expect(screen.getByText(/28 Jan → 27 Feb 2027/)).toBeInTheDocument()
  })

  it('uses the calendar month for all members', () => {
    activeMemberId = null // January: one salary, weekly pay on 1, 8, 15, 22, 29
    render(<DashboardView {...props} />)
    expect(screen.getAllByText('£2,500.00').length).toBeGreaterThan(0)
  })
})
