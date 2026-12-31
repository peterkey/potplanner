'use client'

import { useState } from 'react'
import { addMonths, format } from 'date-fns'
import { Badge } from '@/components/ui/badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Panel, Stat } from '@/components/ui/page'
import { calculateAvalanche, calculateSnowball, type DebtInput, type DebtPayoffPlan } from '@/lib/engine/debt'
import { money } from '@/lib/format'
import { cn } from '@/lib/utils'

const W = 800
const H = 240
const MAX_ROWS = 240
const PLANS = {
  avalanche: { label: 'Highest interest first', run: calculateAvalanche },
  snowball: { label: 'Smallest debt first', run: calculateSnowball },
}

/** What is owed in total at the end of each month, starting from today. */
function balances(plan: DebtPayoffPlan, startPence: number): number[] {
  const totals = Array.from({ length: plan.totalMonths + 1 }, () => 0)
  totals[0] = startPence
  for (const row of plan.timeline) totals[row.month] += row.remainingBalancePence
  return totals
}

export function PayoffPlanner({ debts }: { debts: DebtInput[] }) {
  const [strategy, setStrategy] = useState<keyof typeof PLANS>('avalanche')
  const [extraPounds, setExtraPounds] = useState(0)
  const [hover, setHover] = useState<number | null>(null)

  const owed = debts.reduce((sum, d) => sum + d.balancePence, 0)
  const base = PLANS[strategy].run(debts)
  const plan = PLANS[strategy].run(debts, extraPounds * 100)
  const clears = (p: DebtPayoffPlan) => p.payoffOrder.length === new Set(debts.map((d) => d.name)).size
  const baseClears = clears(base)
  const planClears = clears(plan)

  const line = balances(plan, owed)
  const baseLine = balances(base, owed)
  const months = Math.max(baseClears ? base.totalMonths : 0, planClears ? plan.totalMonths : 0, 1)
  const x = (m: number) => (m / months) * W
  const y = (pence: number) => H - (pence / owed) * (H - 8)
  const path = (points: number[]) => points.map((v, m) => `${m === 0 ? 'M' : 'L'}${x(m).toFixed(1)} ${y(v).toFixed(1)}`).join('')
  const dateAt = (m: number) => addMonths(new Date(), m)
  const shownMonth = hover === null ? null : Math.min(hover, months)
  const ticks = [0, 0.5, 1].map((f) => Math.round(months * f))

  return (
    <Panel
      title="Pay it off"
      meta="When one debt clears, its payment moves on to the next"
      className="mt-6"
      action={debts.length > 1 && (
        <div role="group" aria-label="Which debt to clear first" className="flex rounded-full bg-secondary p-1">
          {(Object.keys(PLANS) as (keyof typeof PLANS)[]).map((key) => (
            <button
              key={key} type="button" aria-pressed={strategy === key} onClick={() => setStrategy(key)}
              className={cn('h-9 rounded-full px-3 text-sm font-medium', strategy === key ? 'bg-card shadow-sm' : 'text-muted-foreground')}
            >
              {PLANS[key].label}
            </button>
          ))}
        </div>
      )}
    >
      <div className="grid gap-8 px-5 pt-2 pb-6 sm:px-6 lg:grid-cols-[17rem_minmax(0,1fr)]">
        <div className="space-y-6">
          <div>
            <label htmlFor="extra" className="flex items-baseline justify-between gap-3">
              <span className="text-sm text-muted-foreground">Extra each month</span>
              <span className="font-display text-2xl font-semibold">£{extraPounds}</span>
            </label>
            <input
              id="extra" type="range" min={0} max={500} step={10} value={extraPounds}
              onChange={(e) => setExtraPounds(Number(e.target.value))}
              className="mt-2 h-8 w-full accent-primary"
            />
          </div>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-1">
            <Stat label="Debt free" value={planClears ? format(dateAt(plan.totalMonths), 'MMM yyyy') : 'Never'} />
            <Stat label="Interest to pay" value={planClears ? money(plan.totalInterestPence) : 'Keeps growing'} />
          </div>
          <p className="text-sm" aria-live="polite">
            {!planClears && <span className="text-destructive">The payments do not cover the interest. Try adding extra.</span>}
            {planClears && !baseClears && 'Without the extra, this would never clear.'}
            {planClears && baseClears && extraPounds > 0 && (
              <strong className="font-semibold text-success">
                {money(base.totalInterestPence - plan.totalInterestPence)} less interest, done {base.totalMonths - plan.totalMonths} months sooner
              </strong>
            )}
            {planClears && plan.payoffOrder.length > 1 && (
              <span className="mt-1 block text-muted-foreground">Clears {plan.payoffOrder.join(', then ')}</span>
            )}
          </p>
        </div>

        {planClears && (
          <div className="min-w-0">
            <p className="mb-2 h-5 text-sm text-muted-foreground">
              {shownMonth === null
                ? `${money(owed)} owed today`
                : `${format(dateAt(shownMonth), 'MMM yyyy')}: ${money(line[shownMonth] ?? 0)} owed`}
            </p>
            <div className="relative">
              <svg
                viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="h-52 w-full touch-pan-y sm:h-64" role="img"
                aria-label={`What you owe falls from ${money(owed)} to nothing by ${format(dateAt(plan.totalMonths), 'MMMM yyyy')}`}
                onPointerMove={(e) => {
                  const box = e.currentTarget.getBoundingClientRect()
                  setHover(Math.max(0, Math.round(((e.clientX - box.left) / box.width) * months)))
                }}
                onPointerLeave={() => setHover(null)}
              >
                <line x1="0" x2={W} y1={H - 0.5} y2={H - 0.5} stroke="var(--border)" vectorEffect="non-scaling-stroke" />
                <path d={`${path(line)}L${x(plan.totalMonths)} ${H}L0 ${H}Z`} fill="var(--hero)" fillOpacity="0.35" />
                {baseClears && extraPounds > 0 && (
                  <path d={path(baseLine)} fill="none" stroke="var(--muted-foreground)" strokeWidth="2" strokeDasharray="5 5" vectorEffect="non-scaling-stroke" />
                )}
                <path d={path(line)} fill="none" stroke="var(--foreground)" strokeWidth="2.5" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
                {shownMonth !== null && <line x1={x(shownMonth)} x2={x(shownMonth)} y1="0" y2={H} stroke="var(--foreground)" strokeOpacity="0.4" vectorEffect="non-scaling-stroke" />}
              </svg>
              {shownMonth !== null && (
                <span
                  aria-hidden className="pointer-events-none absolute size-3 -translate-1/2 rounded-full bg-foreground ring-2 ring-card"
                  style={{ left: `${(shownMonth / months) * 100}%`, top: `${(y(line[shownMonth] ?? 0) / H) * 100}%` }}
                />
              )}
            </div>
            <div className="mt-2 flex justify-between text-xs text-muted-foreground" aria-hidden>
              {ticks.map((m, i) => <span key={i}>{format(dateAt(m), 'MMM yyyy')}</span>)}
            </div>
            {baseClears && extraPounds > 0 && (
              <ul className="mt-3 flex flex-wrap gap-x-5 text-sm text-muted-foreground">
                <li className="flex items-center gap-2"><span className="w-5 border-t-2 border-foreground" /> With £{extraPounds} extra</li>
                <li className="flex items-center gap-2"><span className="w-5 border-t-2 border-dashed border-muted-foreground" /> Minimum payments</li>
              </ul>
            )}
          </div>
        )}
      </div>

      {planClears && (
        <details className="border-t">
          <summary className="cursor-pointer px-5 py-4 text-sm font-semibold sm:px-6">Month by month</summary>
          <div className="max-h-80 overflow-y-auto px-3 pb-3 sm:px-4">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Month</TableHead><TableHead>Debt</TableHead>
                  <TableHead className="text-right">Payment</TableHead><TableHead className="text-right">Left</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {plan.timeline.slice(0, MAX_ROWS).map((row) => (
                  <TableRow key={`${row.month}-${row.debtId}`}>
                    <TableCell>{format(dateAt(row.month), 'MMM yyyy')}</TableCell>
                    <TableCell>{row.debtName}</TableCell>
                    <TableCell className="text-right">{money(row.paymentPence)}</TableCell>
                    <TableCell className="text-right">
                      {row.remainingBalancePence === 0 ? <Badge variant="success">Paid off</Badge> : money(row.remainingBalancePence)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            {plan.timeline.length > MAX_ROWS && <p className="p-3 text-sm text-muted-foreground">Showing the first {MAX_ROWS} payments.</p>}
          </div>
        </details>
      )}
    </Panel>
  )
}
