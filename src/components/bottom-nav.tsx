'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useState } from 'react'
import { Menu } from 'lucide-react'
import { useMember } from '@/lib/context/member-context'
import { ThemeToggle } from '@/components/ui/theme-toggle'
import { Logo } from '@/components/sidebar'
import { isActivePath, NAV_GROUPS } from '@/components/nav-items'
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { cn } from '@/lib/utils'

const ALL_ITEMS = NAV_GROUPS.flatMap((g) => g.items)
const PRIMARY = ['/', '/bills', '/pots', '/forecast'].map((href) => ALL_ITEMS.find((i) => i.href === href)!)
const MORE = ALL_ITEMS.filter((i) => !PRIMARY.includes(i))

interface Props { members: { id: number; name: string }[] }

/** Phone header: the logo and whose money is showing. */
export function MobileHeader({ members }: Props) {
  const { activeMemberId, setActiveMemberId } = useMember()
  return (
    <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b px-4 md:hidden">
      <Link href="/"><Logo /></Link>
      {members.length > 0 && (
        <select
          aria-label="Whose money to show"
          value={activeMemberId ?? 'all'}
          onChange={(e) => setActiveMemberId(e.target.value === 'all' ? null : Number(e.target.value))}
          className="h-10 max-w-36 rounded-lg border bg-background px-2 text-base"
        >
          <option value="all">Everyone</option>
          {members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
        </select>
      )}
    </header>
  )
}

export function BottomNav() {
  const pathname = usePathname()
  const [open, setOpen] = useState(false)
  const item = (active: boolean) => cn(
    'flex flex-1 flex-col items-center justify-center gap-1 text-xs',
    active ? 'font-medium text-primary' : 'text-muted-foreground',
  )

  return (
    <nav className="shrink-0 border-t bg-background pb-[env(safe-area-inset-bottom)] md:hidden">
      <div className="flex h-16">
        {PRIMARY.map(({ href, icon: Icon, label }) => {
          const active = isActivePath(pathname, href)
          return (
            <Link key={href} href={href} aria-current={active ? 'page' : undefined} className={item(active)}>
              <Icon className="size-[22px]" />
              {label}
            </Link>
          )
        })}
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger className={item(MORE.some((i) => isActivePath(pathname, i.href)))}>
            <Menu className="size-[22px]" />
            More
          </DialogTrigger>
          <DialogContent aria-describedby={undefined} className="top-auto bottom-0 max-w-full translate-y-0 rounded-b-none pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
            <DialogTitle>More</DialogTitle>
            <div className="grid grid-cols-2 gap-2">
              {MORE.map(({ href, icon: Icon, label }) => (
                <Link
                  key={href} href={href} onClick={() => setOpen(false)}
                  className={cn('flex h-14 items-center gap-3 rounded-xl border px-4 text-base', isActivePath(pathname, href) && 'border-primary bg-accent')}
                >
                  <Icon className="size-5 text-muted-foreground" />
                  {label}
                </Link>
              ))}
            </div>
            <ThemeToggle />
          </DialogContent>
        </Dialog>
      </div>
    </nav>
  )
}
