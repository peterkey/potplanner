import { getHouseholdMembers } from '@/lib/dal/household-members'
import { MemberList } from '@/components/household/member-list'
import { PageTransition } from '@/components/page-transition'

export default async function HouseholdPage() {
  const members = await getHouseholdMembers()

  return (
    <PageTransition>
        <MemberList members={members} />
    </PageTransition>
  )
}
