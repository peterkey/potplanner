'use client'

import { useState } from 'react'
import { Pencil, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from '@/components/ui/alert-dialog'

/** Edit and delete buttons, with a confirmation that stays open if deleting fails. */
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
    <div className="ml-auto flex shrink-0 items-center text-muted-foreground">
      <Button variant="ghost" size="icon" aria-label={`Edit ${name}`} onClick={onEdit}><Pencil /></Button>
      <AlertDialog open={open} onOpenChange={(o) => { setOpen(o); setError(null) }}>
        <AlertDialogTrigger asChild>
          <Button variant="ghost" size="icon" aria-label={`Delete ${name}`} className="hover:text-destructive"><Trash2 /></Button>
        </AlertDialogTrigger>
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
