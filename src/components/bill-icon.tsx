import {
  Baby, Car, CreditCard, Dumbbell, GraduationCap, HeartPulse, House, Landmark, PawPrint, Receipt,
  Shield, ShoppingBasket, Smartphone, Tv, Wifi, Droplets, Zap, type LucideIcon,
} from 'lucide-react'

// First match wins, so "car insurance" is a car and "water rates" is water
const ICONS: [RegExp, LucideIcon][] = [
  [/council|tax|licen[cs]e/, Landmark],
  [/\b(car|petrol|fuel|parking|mot|train|bus)\b/, Car],
  [/rent|mortgage/, House],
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
  [/insurance/, Shield],
  [/card|loan|finance|klarna/, CreditCard],
]

/** Picked from the name on this device. Bill names are never sent anywhere. */
export function BillIcon({ name }: { name: string }) {
  const lower = name.toLowerCase()
  const Icon = ICONS.find(([pattern]) => pattern.test(lower))?.[1] ?? Receipt
  return (
    <span aria-hidden className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-accent text-accent-foreground">
      <Icon className="size-[18px]" />
    </span>
  )
}
