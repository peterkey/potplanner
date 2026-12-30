import 'server-only'
import { db } from '@/lib/db'
import { savingsGoals, savingsGoalMembers, householdMembers } from '@/lib/db/schema'
import { eq } from 'drizzle-orm'
import { getActiveEntries } from '@/lib/dal/transfer-history'
import { getAddedTo } from '@/lib/engine/ledger'

export async function getSavingsGoals() {
  const allGoals = await db.select().from(savingsGoals).orderBy(savingsGoals.createdAt)
  const allMembers = await db
    .select({
      goalId: savingsGoalMembers.goalId,
      memberId: savingsGoalMembers.memberId,
      memberName: householdMembers.name,
      percentage: savingsGoalMembers.percentage,
    })
    .from(savingsGoalMembers)
    .leftJoin(householdMembers, eq(savingsGoalMembers.memberId, householdMembers.id))

  return allGoals.map((goal) => ({
    ...goal,
    members: allMembers
      .filter((m) => m.goalId === goal.id && m.memberId !== null)
      .map((m) => ({
        memberId: m.memberId!,
        memberName: m.memberName ?? '',
        percentage: m.percentage,
      })),
  }))
}

/** Money added to the goal itself, plus any added to its linked pot. Never resets. */
export async function getSavingsGoalProgress(goalId: number, potId: number | null) {
  const entries = await getActiveEntries()
  return getAddedTo(entries, 'goal', goalId) + (potId ? getAddedTo(entries, 'pot', potId) : 0)
}

export async function createSavingsGoal(
  name: string,
  targetPence: number,
  goalDate: Date | null,
  potId: number | null,
  contributors: Array<{ memberId: number; percentage: number }>
) {
  const [goal] = await db
    .insert(savingsGoals)
    .values({ name, targetPence, goalDate: goalDate ?? undefined, potId })
    .returning()
  if (contributors.length > 0) {
    await db.insert(savingsGoalMembers).values(
      contributors.map((c) => ({ goalId: goal.id, memberId: c.memberId, percentage: c.percentage }))
    )
  }
  return goal
}

export async function updateSavingsGoal(
  id: number,
  name: string,
  targetPence: number,
  goalDate: Date | null,
  potId: number | null,
  contributors: Array<{ memberId: number; percentage: number }>
) {
  const [goal] = await db
    .update(savingsGoals)
    .set({ name, targetPence, goalDate: goalDate ?? null, potId })
    .where(eq(savingsGoals.id, id))
    .returning()
  await db.delete(savingsGoalMembers).where(eq(savingsGoalMembers.goalId, id))
  if (contributors.length > 0) {
    await db.insert(savingsGoalMembers).values(
      contributors.map((c) => ({ goalId: id, memberId: c.memberId, percentage: c.percentage }))
    )
  }
  return goal
}

export async function deleteSavingsGoal(id: number) {
  await db.delete(savingsGoalMembers).where(eq(savingsGoalMembers.goalId, id))
  await db.delete(savingsGoals).where(eq(savingsGoals.id, id))
}
