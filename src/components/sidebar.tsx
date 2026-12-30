'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { ThemeToggle } from '@/components/ui/theme-toggle'
import { useMember } from '@/lib/context/member-context'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { isActivePath, NAV_GROUPS } from '@/components/nav-items'
import { cn } from '@/lib/utils'

export function Logo() {
  return (
    <span className="flex items-center gap-2.5 font-display text-xl font-bold tracking-tight">
      <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden>
        <rect width="28" height="28" rx="9" fill="#ffc83a" />
        <circle cx="14" cy="7.5" r="2.5" fill="#10302a" />
        <path d="M6 12h16v5a5 5 0 0 1-5 5h-6a5 5 0 0 1-5-5z" fill="#10302a" />
        <path d="M8.5 15.5q2.75-1.8 5.5 0t5.5 0V17a2.5 2.5 0 0 1-2.5 2.5h-6A2.5 2.5 0 0 1 8.5 17z" fill="#ffc83a" />
      </svg>
      PotPlanner
    </span>
  )
}

export function Sidebar({ members }: { members: { id: number; name: string }[] }) {
  const pathname = usePathname()
  const { activeMemberId, setActiveMemberId } = useMember()

  return (
    <aside className="hidden w-60 shrink-0 flex-col bg-sidebar md:flex">
      <div className="px-5 pt-6 pb-5"><Link href="/"><Logo /></Link></div>

      {members.length > 0 && (
        <div className="px-3 pb-4">
          <Select
            value={activeMemberId?.toString() ?? 'all'}
            onValueChange={(v) => setActiveMemberId(v === 'all' ? null : Number(v))}
          >
            <SelectTrigger aria-label="Whose money to show" className="h-11 rounded-full border-transparent bg-card px-4 font-medium"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Everyone</SelectItem>
              {members.map((m) => <SelectItem key={m.id} value={m.id.toString()}>{m.name}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      )}

      <nav className="flex-1 space-y-5 overflow-y-auto px-3 pb-4">
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            <p className="mb-1 px-3 text-xs font-medium text-muted-foreground">{group.label}</p>
            {group.items.map(({ href, icon: Icon, label }) => {
              const active = isActivePath(pathname, href)
              return (
                <Link
                  key={href} href={href} aria-current={active ? 'page' : undefined}
                  className={cn(
                    'flex h-10 items-center gap-3 rounded-full px-3.5 text-[0.9375rem] transition-colors',
                    active ? 'bg-card font-semibold text-foreground' : 'text-foreground/75 hover:bg-secondary hover:text-foreground',
                  )}
                >
                  <Icon className="size-[18px]" />
                  {label}
                </Link>
              )
            })}
          </div>
        ))}
      </nav>

      <div className="p-3"><ThemeToggle /></div>
    </aside>
  )
}
