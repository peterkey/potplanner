import { getActiveEntries, getTransferHistoryWithNames } from '@/lib/dal/transfer-history'
import { getSpentByPot } from '@/lib/engine/ledger'
import { potColorMap } from '@/lib/palette'
import { getPots } from '@/lib/dal/pots'
import { TransferHistoryList } from '@/components/history/transfer-history-list'
import { PageTransition } from '@/components/page-transition'
import { format, isSameMonth } from 'date-fns'

export default async function HistoryPage() {
  const now = new Date()
  const [entries, activeEntries, allPots] = await Promise.all([
    getTransferHistoryWithNames(),
    getActiveEntries(),
    getPots(),
  ])

  const spendingByPot = getSpentByPot(activeEntries.filter((e) => isSameMonth(e.createdAt, now)))

  const colors = potColorMap(allPots)
  const spending = allPots
    .map((p) => ({ potId: p.id, potName: p.name, amountPence: spendingByPot[p.id] ?? 0, color: colors.get(p.id)! }))
    .filter((p) => p.amountPence > 0)
    .sort((a, b) => b.amountPence - a.amountPence)

  const month = format(now, 'MMMM yyyy')

  return (
    <PageTransition>
      <TransferHistoryList
        entries={entries.map((e) => ({ ...e, color: e.sourceType === 'pot' && e.sourceId !== null ? colors.get(e.sourceId) : undefined }))}
        spending={spending} month={month}
      />
    </PageTransition>
  )
}
