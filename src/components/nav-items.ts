import {
  Banknote, ChartNoAxesColumn, CreditCard, History, House, Landmark, PiggyBank, Receipt, Target, Users,
  type LucideIcon,
} from 'lucide-react'

export interface NavItem { href: string; icon: LucideIcon; label: string }

export const NAV_GROUPS: { label: string; items: NavItem[] }[] = [
  { label: 'This month', items: [
    { href: '/', icon: House, label: 'Overview' },
    { href: '/bills', icon: Receipt, label: 'Bills' },
    { href: '/pots', icon: PiggyBank, label: 'Pots' },
    { href: '/history', icon: History, label: 'History' },
  ] },
  { label: 'Plan ahead', items: [
    { href: '/forecast', icon: ChartNoAxesColumn, label: 'Forecast' },
    { href: '/savings', icon: Target, label: 'Savings' },
    { href: '/debts', icon: CreditCard, label: 'Debts' },
  ] },
  { label: 'Set up', items: [
    { href: '/accounts', icon: Landmark, label: 'Accounts' },
    { href: '/pay', icon: Banknote, label: 'Income' },
    { href: '/household', icon: Users, label: 'Household' },
  ] },
]

export function isActivePath(pathname: string, href: string): boolean {
  return href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`)
}
