import { money } from '@/lib/format'

/** A headline amount, with the pence smaller so the pounds read first. */
export function Money({ pence }: { pence: number }) {
  const [pounds, rest] = money(pence).split('.')
  return <>{pounds}<span className="text-[0.55em]">.{rest}</span></>
}
