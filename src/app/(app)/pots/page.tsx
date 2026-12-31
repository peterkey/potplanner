import { getPotsWithActivity } from '@/lib/dal/pot-activity'
import { getAccountsWithShares } from '@/lib/dal/accounts'
import { getIncomes } from '@/lib/dal/incomes'
import { PotList } from '@/components/pots/pot-list'
import { PageTransition } from '@/components/page-transition'

export default async function PotsPage() {
  const [pots, accounts, incomes] = await Promise.all([getPotsWithActivity(), getAccountsWithShares(), getIncomes()])
  return (
    <PageTransition>
      <PotList pots={pots} accounts={accounts} incomes={incomes} />
    </PageTransition>
  )
}
