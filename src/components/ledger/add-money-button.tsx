'use client'

import { useActionState, useState } from 'react'
import { Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { addMoneyAction, type LedgerActionState } from '@/app/actions/ledger'

interface Props {
  type: 'pot' | 'goal'
  id: number
  name: string
}

export function AddMoneyButton(props: Props) {
  const [open, setOpen] = useState(false)
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="h-7 px-2 text-xs">
          <Plus className="h-3 w-3" />
          Add money
        </Button>
      </DialogTrigger>
      <DialogContent>
        <AddMoneyForm {...props} onDone={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  )
}

function AddMoneyForm({ type, id, name, onDone }: Props & { onDone: () => void }) {
  const [state, formAction, pending] = useActionState<LedgerActionState, FormData>(
    async (prev, formData) => {
      const result = await addMoneyAction(prev, formData)
      if (result.success) onDone()
      return result
    },
    {},
  )

  return (
    <form action={formAction} autoComplete="off" className="space-y-4">
      <DialogHeader>
        <DialogTitle>Add money to {name}</DialogTitle>
        <DialogDescription>
          Record money you have already moved. PotPlanner does not move any money itself.
        </DialogDescription>
      </DialogHeader>
      <input type="hidden" name="type" value={type} />
      <input type="hidden" name="id" value={id} />
      <div className="space-y-1">
        <Label htmlFor="add-money-amount">Amount (£)</Label>
        <Input id="add-money-amount" name="amountPounds" type="number" step="0.01" min="0.01" required placeholder="0.00" />
      </div>
      {state.error && <p role="alert" className="text-sm text-destructive">{state.error}</p>}
      <DialogFooter>
        <Button type="submit" disabled={pending}>{pending ? 'Saving…' : 'Add money'}</Button>
      </DialogFooter>
    </form>
  )
}
