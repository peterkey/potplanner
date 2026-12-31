import { getHouseholdMembers } from '@/lib/dal/household-members'
import { Sidebar } from '@/components/sidebar'
import { BottomNav, MobileHeader } from '@/components/bottom-nav'
import { MemberProvider } from '@/lib/context/member-context'

// Every page reads live data from the database, so never prerender at build time.
export const dynamic = 'force-dynamic'

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const members = await getHouseholdMembers()

  return (
    <MemberProvider>
      <div className="flex h-dvh overflow-hidden">
        <Sidebar members={members} />
        <div className="flex min-w-0 flex-1 flex-col">
          <MobileHeader members={members} />
          <main className="flex-1 overflow-y-auto">{children}</main>
          <BottomNav />
        </div>
      </div>
    </MemberProvider>
  )
}
