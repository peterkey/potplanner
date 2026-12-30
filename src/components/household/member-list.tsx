'use client'

import { useState } from 'react'
import { Plus, Users } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { EmptyState, PageHeader, Panel, Row, Rows } from '@/components/ui/page'
import { ItemActions } from '@/components/ui/item-actions'
import { MemberForm } from '@/components/household/member-form'
import { deleteMemberAction } from '@/app/actions/household-members'

interface Member { id: number; name: string; createdAt: Date }

export function MemberList({ members }: { members: Member[] }) {
  const [createOpen, setCreateOpen] = useState(false)
  const [editing, setEditing] = useState<Member | null>(null)
  const addButton = <Button onClick={() => setCreateOpen(true)}><Plus /> Add person</Button>

  return (
    <>
      <PageHeader title="Household" description="The people who share this budget" action={members.length > 0 && addButton} />

      {members.length === 0 ? (
        <EmptyState icon={Users} title="No one here yet" action={addButton}>
          Add everyone who shares the bills, then split each bill between them.
        </EmptyState>
      ) : (
        <Panel>
          <Rows>
            {members.map((member) => (
              <Row
                key={member.id}
                icon={<span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-full bg-accent text-sm font-semibold text-accent-foreground">{member.name[0].toUpperCase()}</span>}
                title={member.name}
                inlineActions
                actions={
                  <ItemActions
                    name={member.name}
                    warning="Someone with accounts, income, debts or bill splits cannot be deleted until those are moved or removed."
                    onEdit={() => setEditing(member)}
                    onDelete={() => deleteMemberAction(member.id)}
                  />
                }
              />
            ))}
          </Rows>
        </Panel>
      )}

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <MemberForm key={`new-${createOpen}`} onClose={() => setCreateOpen(false)} />
      </Dialog>
      <Dialog open={editing !== null} onOpenChange={(o) => !o && setEditing(null)}>
        <MemberForm key={editing?.id ?? 'none'} member={editing} onClose={() => setEditing(null)} />
      </Dialog>
    </>
  )
}
