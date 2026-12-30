import { getPots } from '@/lib/dal/pots'
import { getAccountsWithShares } from '@/lib/dal/accounts'
import { getIncomes } from '@/lib/dal/incomes'
import { getActiveEntries } from '@/lib/dal/transfer-history'
import { getAddedTo, getSpentByPot } from '@/lib/engine/ledger'
import { getPotCycleStart } from '@/lib/engine/paycheck'
import { PotList } from '@/components/pots/pot-list'
import { PageTransition } from '@/components/page-transition'

export default async function PotsPage() {
  const [pots, accounts, incomes, entries] = await Promise.all([
    getPots(), getAccountsWithShares(), getIncomes(), getActiveEntries(),
  ])

  const potsWithActivity = pots.map((pot) => {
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

  return (
    <PageTransition>
      <div className="px-6 md:px-8 py-8">
        <PotList pots={potsWithActivity} accounts={accounts} />
      </div>
    </PageTransition>
  )
}
