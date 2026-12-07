import { useQueryClient } from '@tanstack/react-query'
import { Moon, Sun } from 'lucide-react'
import { useCallback, useLayoutEffect, useSyncExternalStore } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api'
import { Button, Select } from './ui'

const themeKey = 'hirelens-theme'
const themeEvent = 'hirelens-theme-change'
const systemTheme = '(prefers-color-scheme: dark)'
type Theme = 'light' | 'dark'
type ThemePreference = Theme | 'system'
let inMemoryPreference: ThemePreference | undefined

function preference(): ThemePreference {
  if (inMemoryPreference) return inMemoryPreference
  try {
    const value = localStorage.getItem(themeKey)
    return value === 'light' || value === 'dark' ? value : 'system'
  } catch {
    return 'system'
  }
}

function currentTheme(): Theme {
  const selected = preference()
  return selected === 'system'
    ? window.matchMedia?.(systemTheme).matches
      ? 'dark'
      : 'light'
    : selected
}

function subscribe(notify: () => void) {
  const media = window.matchMedia?.(systemTheme)
  media?.addEventListener('change', notify)
  window.addEventListener('storage', notify)
  window.addEventListener(themeEvent, notify)
  return () => {
    media?.removeEventListener('change', notify)
    window.removeEventListener('storage', notify)
    window.removeEventListener(themeEvent, notify)
  }
}

function updateTheme(value: ThemePreference) {
  try {
    if (value === 'system') localStorage.removeItem(themeKey)
    else localStorage.setItem(themeKey, value)
    inMemoryPreference = undefined
  } catch {
    inMemoryPreference = value
  }
  window.dispatchEvent(new Event(themeEvent))
}

export function BrandSymbol({ size = 36, className = '' }: { size?: number; className?: string }) {
  return (
    <img
      className={`hirelens-symbol ${className}`}
      src="/brand/hirelens-symbol.webp"
      alt=""
      width={size}
      height={size}
      decoding="async"
    />
  )
}

export function Brand({
  compact = false,
  className = '',
}: {
  compact?: boolean
  className?: string
}) {
  return (
    <Link to="/" className={`hirelens-brand ${className}`} aria-label="HireLens AI home">
      <BrandSymbol size={34} />
      {!compact && (
        <span>
          hirelens <b>AI</b>
        </span>
      )}
    </Link>
  )
}

export function ThemeButton() {
  const theme = useSyncExternalStore(subscribe, currentTheme)
  const next = theme === 'dark' ? 'light' : 'dark'
  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label={`Use ${next} theme`}
      onClick={() => updateTheme(next)}
    >
      {theme === 'dark' ? (
        <Sun size={18} aria-hidden="true" />
      ) : (
        <Moon size={17} aria-hidden="true" />
      )}
    </Button>
  )
}

export function ThemePreferenceField() {
  const selected = useSyncExternalStore(subscribe, preference)
  return (
    <Select
      aria-label="Color theme"
      value={selected}
      onChange={(event) => updateTheme(event.target.value as ThemePreference)}
    >
      <option value="system">Use device setting</option>
      <option value="light">Light</option>
      <option value="dark">Dark</option>
    </Select>
  )
}

export function ThemeSync() {
  const theme = useSyncExternalStore(subscribe, currentTheme)
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', theme === 'dark' ? '#101826' : '#f7f9fc')
  }, [theme])
  return null
}

export function useRecordOnboarding() {
  const client = useQueryClient()
  return useCallback(() => {
    void api('/candidate/onboarding', 'POST')
      .then(() => client.invalidateQueries({ queryKey: ['product'] }))
      .catch(() => {})
  }, [client])
}
