import 'server-only'

import { getPots } from '@/lib/dal/pots'
import { getAccountsWithShares } from '@/lib/dal/accounts'
import { getIncomes } from '@/lib/dal/incomes'
import { getActiveEntries } from '@/lib/dal/transfer-history'
import { getAddedTo, getSpentByPot } from '@/lib/engine/ledger'
import { getPotCycleStart } from '@/lib/engine/paycheck'

/** Every pot with what went in and out since it last started afresh. */
export async function getPotsWithActivity() {
  const [pots, accounts, incomes, entries] = await Promise.all([
    getPots(), getAccountsWithShares(), getIncomes(), getActiveEntries(),
  ])
  return pots.map((pot) => {
    const ownerId = accounts.find((a) => a.id === pot.accountId)?.ownerId ?? null
    const cycleStart = getPotCycleStart(ownerId, incomes)
    const cycleEntries = entries.filter((e) => e.createdAt >= cycleStart)
    return {
      ...pot,
      cycleStart,
      addedPence: getAddedTo(cycleEntries, 'pot', pot.id),
      paidPence: getSpentByPot(cycleEntries)[pot.id] ?? 0,
    }
  })
}
