import { createElement } from 'react'
import {
  Baby, Car, CreditCard, Dumbbell, GraduationCap, HeartPulse, House, Landmark, PawPrint, Receipt,
  Shield, ShoppingBasket, Smartphone, Tv, Wifi, Droplets, Zap, Gift, PartyPopper, PiggyBank, Plane, type LucideIcon,
} from 'lucide-react'

// First match wins, so "car insurance" is a car and "water rates" is water
const ICONS: [RegExp, LucideIcon][] = [
  [/council|tax|licen[cs]e/, Landmark],
  [/\b(car|petrol|fuel|parking|mot|train|bus)\b/, Car],
  [/holiday|travel|flight|trip/, Plane],
  [/rent|mortgage|\bhome\b|\bhouse\b/, House],
  [/water/, Droplets],
  [/energy|electric|\bgas\b|octopus|edf|e\.on|heating/, Zap],
  [/broadband|internet|wi-?fi|fibre/, Wifi],
  [/phone|mobile|\bsim\b|vodafone|\bo2\b|\bee\b/, Smartphone],
  [/grocer|food|tesco|sainsbury|asda|aldi|lidl|ocado/, ShoppingBasket],
  [/netflix|disney|spotify|prime|\btv\b|\bsky\b|music/, Tv],
  [/gym|fitness/, Dumbbell],
  [/nursery|child/, Baby],
  [/school|course|tuition/, GraduationCap],
  [/dentist|health|doctor|prescription/, HeartPulse],
  [/\b(pet|vet|dog|cat)\b/, PawPrint],
  [/\bfun\b|going out|leisure/, PartyPopper],
  [/gift|christmas|xmas|birthday/, Gift],
  [/saving|emergency|rainy/, PiggyBank],
  [/insurance/, Shield],
  [/card|loan|finance|klarna/, CreditCard],
]

/** Picked from the name on this device. Names are never sent anywhere. */
export function NameIcon({ name, fallback = Receipt, className }: { name: string; fallback?: LucideIcon; className?: string }) {
  const lower = name.toLowerCase()
  return createElement(ICONS.find(([pattern]) => pattern.test(lower))?.[1] ?? fallback, { className })
}

/** `color` is the pot that pays for it, so a bill and its pot match. */
export function BillIcon({ name, color = 'var(--pot-other)' }: { name: string; color?: string }) {
  return (
    <span
      aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-full"
      style={{
        background: `color-mix(in oklab, ${color} 22%, var(--card))`,
        color: `color-mix(in oklab, ${color} 55%, var(--foreground))`,
      }}
    >
      <NameIcon name={name} className="size-5" />
    </span>
  )
}
