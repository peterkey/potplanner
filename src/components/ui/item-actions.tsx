'use client'

import { useState } from 'react'
import { DropdownMenu } from 'radix-ui'
import { Ellipsis, Pencil, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog'

const ITEM = 'flex h-11 cursor-pointer items-center gap-3 rounded-xl px-3 text-base outline-none select-none data-highlighted:bg-muted sm:h-10 sm:text-sm'

/** A menu to edit or delete, with a confirmation that stays open if deleting fails. */
export function ItemActions({ name, warning, onEdit, onDelete }: {
  name: string
  warning?: string
  onEdit: () => void
  onDelete: () => Promise<{ error?: string }>
}) {
  const [open, setOpen] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleDelete(e: React.MouseEvent) {
    e.preventDefault()
    setPending(true)
    setError(null)
    try {
      const result = await onDelete()
      if (result.error) setError(result.error)
      else setOpen(false)
    } catch {
      setError('Could not reach the app. Please try again.')
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="ml-auto shrink-0">
      <DropdownMenu.Root>
        <DropdownMenu.Trigger asChild>
          <Button variant="ghost" size="icon" aria-label={`Options for ${name}`} className="text-muted-foreground"><Ellipsis /></Button>
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content align="end" sideOffset={4} className="z-50 min-w-40 rounded-2xl bg-popover p-1.5 text-popover-foreground shadow-xl ring-1 ring-foreground/10">
            <DropdownMenu.Item className={ITEM} onSelect={onEdit}><Pencil className="size-4" /> Edit</DropdownMenu.Item>
            <DropdownMenu.Item className={`${ITEM} text-destructive`} onSelect={() => setOpen(true)}><Trash2 className="size-4" /> Delete</DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
      <AlertDialog open={open} onOpenChange={(o) => { setOpen(o); setError(null) }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {name}?</AlertDialogTitle>
            <AlertDialogDescription>{warning ?? 'You cannot undo this.'}</AlertDialogDescription>
          </AlertDialogHeader>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <AlertDialogFooter>
            <AlertDialogCancel>Keep</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={handleDelete} disabled={pending}>
              {pending ? 'Deleting…' : 'Delete'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
