'use client'

import { useTheme } from 'next-themes'
import { Sun, Monitor, Moon } from 'lucide-react'
import { useSyncExternalStore } from 'react'

const OPTIONS = [
  { value: 'light', icon: Sun, label: 'Light' },
  { value: 'system', icon: Monitor, label: 'System' },
  { value: 'dark', icon: Moon, label: 'Dark' },
] as const

export function ThemeToggle() {
  const { theme, setTheme } = useTheme()
  const mounted = useSyncExternalStore(() => () => {}, () => true, () => false)

  if (!mounted) return <div className="h-9 w-full rounded-lg bg-muted animate-pulse" />

  return (
    <div className="flex items-center gap-0.5 rounded-lg bg-secondary p-0.5" role="group" aria-label="Theme">
      {OPTIONS.map(({ value, icon: Icon, label }) => (
        <button
          key={value}
          onClick={() => setTheme(value)}
          title={label}
          aria-label={label}
          aria-pressed={theme === value}
          className={`flex items-center justify-center h-8 flex-1 rounded-md transition-all duration-150 ${
            theme === value
              ? 'bg-card text-foreground shadow-sm'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <Icon className="size-4" />
        </button>
      ))}
    </div>
  )
}
