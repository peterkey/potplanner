'use server'

import { revalidatePath } from 'next/cache'
import { addMoney, LedgerError, markBillPaid, undoEntry } from '@/lib/dal/ledger'

export type LedgerActionState = { error?: string; success?: boolean }

const MAX_PENCE = 1_000_000_000 // £10m, safely inside the integer column

async function run(change: () => Promise<void>): Promise<LedgerActionState> {
  try {
    await change()
  } catch (error) {
    if (error instanceof LedgerError) return { error: error.message }
    console.error(error)
    return { error: 'Something went wrong. Please try again.' }
  }
  revalidatePath('/', 'layout') // these totals appear on most pages
  return { success: true }
}

export async function markBillPaidAction(id: number, dueDate: string): Promise<LedgerActionState> {
  const expected = new Date(dueDate)
  if (!Number.isInteger(id) || isNaN(expected.getTime())) return { error: 'Invalid bill' }
  return run(() => markBillPaid(id, expected))
}

export async function addMoneyAction(
  _prevState: LedgerActionState,
  formData: FormData
): Promise<LedgerActionState> {
  const type = formData.get('type')
  const id = Number(formData.get('id'))
  const amountPence = Math.round(Number(formData.get('amountPounds') || NaN) * 100)

  if ((type !== 'pot' && type !== 'goal') || !Number.isInteger(id) || id <= 0) return { error: 'Invalid pot or goal' }
  if (!(amountPence > 0 && amountPence <= MAX_PENCE)) return { error: 'Enter a valid amount' }
  return run(() => addMoney(type, id, amountPence))
}

export async function undoEntryAction(id: number): Promise<LedgerActionState> {
  if (!Number.isInteger(id)) return { error: 'Invalid entry' }
  return run(() => undoEntry(id))
}
