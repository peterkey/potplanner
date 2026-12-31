'use client'

import { useState } from 'react'
import { Check, Undo2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { markBillPaidAction, undoEntryAction, type LedgerActionState } from '@/app/actions/ledger'

function LedgerButton({ label, icon, action }: {
  label: string
  icon: React.ReactNode
  action: () => Promise<LedgerActionState>
}) {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleClick() {
    setPending(true)
    setError(null)
    try {
      setError((await action()).error ?? null)
    } catch {
      setError('Could not reach the app. Please try again.')
    } finally {
      setPending(false)
    }
  }

  return (
    <div>
      <Button variant="outline" size="sm" className="h-7 px-2 text-xs" onClick={handleClick} disabled={pending}>
        {icon}
        {pending ? 'Saving…' : label}
      </Button>
      {error && <p role="alert" className="mt-1 text-xs text-destructive whitespace-normal">{error}</p>}
    </div>
  )
}

export function MarkPaidButton({ billId, dueDate }: { billId: number; dueDate: Date }) {
  return (
    <LedgerButton
      label="Mark as paid"
      icon={<Check className="h-3 w-3" />}
      action={() => markBillPaidAction(billId, new Date(dueDate).toISOString())}
    />
  )
}

export function UndoButton({ entryId }: { entryId: number }) {
  return (
    <LedgerButton label="Undo" icon={<Undo2 className="h-3 w-3" />} action={() => undoEntryAction(entryId)} />
  )
}
