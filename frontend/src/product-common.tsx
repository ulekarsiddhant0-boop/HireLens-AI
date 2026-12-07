import { useEffect } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { type Scope } from './api'
import { DemoNotice, ScopeSwitch, humanize } from './components/ui'
import './studio/studio.css'

export const product = '/product'
export const productKey = ['product']
export const productGroup = 'Product Intelligence Studio'
export const categories = [
  'clarity',
  'evaluation',
  'roadmap',
  'onboarding',
  'reliability',
  'accessibility',
  'other',
]
export const severities = ['low', 'medium', 'high']
export const feedbackStatuses = ['new', 'reviewed', 'planned', 'resolved']

export type Theme = { label: string; count: number; evidence_ids: string[] }
export type Evidence = {
  kind: 'research' | 'feedback' | 'benchmark' | 'analytics' | 'experiment'
  id: string
}

export function text(data: FormData, name: string) {
  return String(data.get(name) ?? '').trim()
}
export function bullets(data: FormData, name: string) {
  return text(data, name)
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
}
export function numberOrNull(data: FormData, name: string) {
  const value = text(data, name)
  return value ? Number(value) : null
}

export function Options({ items }: { items: string[] }) {
  return (
    <>
      {items.map((item) => (
        <option value={item} key={item}>
          {humanize(item)}
        </option>
      ))}
    </>
  )
}

export function useScope() {
  const [params, setParams] = useSearchParams()
  const scope: Scope = params.get('scope') === 'demo' ? 'demo' : 'live'
  const switchScope = (value: Scope) => {
    const next = new URLSearchParams(params)
    if (value === 'demo') next.set('scope', value)
    else next.delete('scope')
    setParams(next)
  }
  return { scope, switchScope, switcher: <ScopeSwitch scope={scope} onChange={switchScope} /> }
}

export function Synthetic({ scope }: { scope: Scope }) {
  return scope === 'demo' ? (
    <DemoNotice>Synthetic examples are labeled throughout this view.</DemoNotice>
  ) : null
}

export function useEvidenceAnchor(ready: boolean) {
  const { hash, key } = useLocation()
  useEffect(() => {
    if (!ready || !hash) return
    let id = hash.slice(1)
    try {
      id = decodeURIComponent(id)
    } catch {
      return
    }
    const target = document.getElementById(id)
    if (target instanceof HTMLDetailsElement) target.open = true
    target?.scrollIntoView?.({ block: 'center' })
  }, [ready, hash, key])
}

const evidenceRoutes: Record<string, string> = {
  research: '/research',
  feedback: '/feedback',
  benchmark: '/benchmarks',
  analytics: '/analytics',
  experiment: '/experiments',
  feature: '/roadmap',
}

export function ProductEvidence({
  type,
  id,
  scope,
  label,
  ariaLabel,
}: {
  type: string
  id: string
  scope: Scope
  label?: string
  ariaLabel?: string
}) {
  const path = evidenceRoutes[type]
  if (!path) return <small className="muted">{id}</small>
  const query = new URLSearchParams()
  if (scope === 'demo') query.set('scope', scope)
  if (type === 'benchmark') {
    const [run, caseId] = id.split(':', 2)
    query.set('run', run)
    if (caseId) query.set('case', caseId)
  }
  const hash = type !== 'benchmark' ? `#${encodeURIComponent(id)}` : ''
  return (
    <Link
      className="inline-link"
      to={`${path}${query.size ? '?' + query : ''}${hash}`}
      aria-label={ariaLabel}
    >
      {label || `${humanize(type)} evidence`}
    </Link>
  )
}

export function ThemeList({
  themes,
  type,
  scope,
}: {
  themes: Theme[]
  type: 'research' | 'feedback'
  scope: Scope
}) {
  if (!themes.length)
    return <p className="muted">Themes will appear when observations are recorded.</p>
  return (
    <div className="compact-stack">
      {themes.map((theme) => (
        <details className="disclosure" key={theme.label}>
          <summary>
            {humanize(theme.label)} · {theme.count} {theme.count === 1 ? 'item' : 'items'}
          </summary>
          <div className="row">
            {theme.evidence_ids.map((id, index) => (
              <ProductEvidence
                key={id}
                type={type}
                id={id}
                scope={scope}
                label={`Source ${index + 1}`}
              />
            ))}
          </div>
        </details>
      ))}
    </div>
  )
}
