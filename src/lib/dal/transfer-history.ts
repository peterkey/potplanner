import 'server-only'
import { OUTSIDE } from '@/lib/format'
import { db } from '@/lib/db'
import { transferHistory, pots, accounts, debts, savingsGoals } from '@/lib/db/schema'
import { desc, isNotNull } from 'drizzle-orm'
import { recordPassedDebtPayments } from '@/lib/dal/ledger'
import { withoutUndone } from '@/lib/engine/ledger'

async function getUndoneIds(): Promise<Set<number>> {
  const rows = await db
    .select({ id: transferHistory.reversesId })
    .from(transferHistory)
    .where(isNotNull(transferHistory.reversesId))
  return new Set(rows.map((r) => r.id!))
}

/** Every entry that still counts, for working out totals. */
export async function getActiveEntries() {
  await recordPassedDebtPayments()
  const [entries, undoneIds] = await Promise.all([db.select().from(transferHistory), getUndoneIds()])
  return withoutUndone(entries, undoneIds)
}

export async function getTransferHistoryWithNames() {
  await recordPassedDebtPayments()
  const [entries, undoneIds, allPots, allAccounts, allDebts, allGoals] = await Promise.all([
    db.select().from(transferHistory).orderBy(desc(transferHistory.createdAt), desc(transferHistory.id)),
    getUndoneIds(),
    db.select({ id: pots.id, name: pots.name }).from(pots),
    db.select({ id: accounts.id, name: accounts.name }).from(accounts),
    db.select({ id: debts.id, name: debts.name }).from(debts),
    db.select({ id: savingsGoals.id, name: savingsGoals.name }).from(savingsGoals),
  ])

  const sources: Record<string, { label: string; rows: { id: number; name: string }[] }> = {
    pot: { label: 'Pot', rows: allPots },
    account: { label: 'Account', rows: allAccounts },
    debt: { label: 'Debt', rows: allDebts },
    goal: { label: 'Savings goal', rows: allGoals },
  }

  function getName(type: string, id: number | null): string {
    const source = sources[type]
    if (id === null || !source) return OUTSIDE
    return source.rows.find((r) => r.id === id)?.name ?? source.label
  }

  return entries.map((entry) => ({
    ...entry,
    sourceName: getName(entry.sourceType, entry.sourceId),
    destinationName: getName(entry.destinationType, entry.destinationId),
    undone: undoneIds.has(entry.id),
  }))
}
