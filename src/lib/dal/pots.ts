import 'server-only'
import { db } from '@/lib/db'
import { pots } from '@/lib/db/schema'
import { eq } from 'drizzle-orm'

export async function getPots() {
  return db.select().from(pots).orderBy(pots.createdAt)
}

export async function createPot(name: string, allocatedPence: number, rollover: boolean, accountId: number | null) {
  const [pot] = await db.insert(pots).values({ name, allocatedPence, rollover, accountId }).returning()
  return pot
}

export async function updatePot(id: number, name: string, allocatedPence: number, rollover: boolean, accountId: number | null) {
  const [pot] = await db.update(pots)
    .set({ name, allocatedPence, rollover, accountId })
    .where(eq(pots.id, id))
    .returning()
  return pot
}

export async function updatePotAllocation(id: number, allocatedPence: number) {
  const [pot] = await db.update(pots)
    .set({ allocatedPence })
    .where(eq(pots.id, id))
    .returning()
  return pot
}

export async function deletePot(id: number) {
  await db.delete(pots).where(eq(pots.id, id))
}

export async function resetAllPotAllocations() {
  await db.update(pots).set({ allocatedPence: 0 })
}
