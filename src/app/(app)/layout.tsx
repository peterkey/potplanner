import { getHouseholdMembers } from '@/lib/dal/household-members'
import { Sidebar } from '@/components/sidebar'
import { BottomNav } from '@/components/bottom-nav'
import { MemberProvider } from '@/lib/context/member-context'

// Every page reads live data from the database, so never prerender at build time.
export const dynamic = 'force-dynamic'

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const members = await getHouseholdMembers()

  return (
    <MemberProvider>
      <div className="flex h-[100dvh] overflow-hidden">
        <Sidebar members={members} />
        <main className="flex-1 overflow-y-auto bg-background pb-16 md:pb-0">
          {children}
        </main>
      </div>
      <BottomNav members={members} />
    </MemberProvider>
  )
}
