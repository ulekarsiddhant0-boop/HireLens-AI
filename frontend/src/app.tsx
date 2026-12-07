import { useQueryClient } from '@tanstack/react-query'
import { CircleHelp } from 'lucide-react'
import { lazy, Suspense, useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, Navigate, Route as RouterRoute, Routes, useLocation } from 'react-router-dom'
import { credential, saveCredential, useConfig, useWrite } from './api'
import { ThemePreferenceField, ThemeSync } from './components/brand'
import {
  Badge,
  Button,
  ErrorState,
  Field,
  Loading,
  Notice,
  PageHeader,
  Panel,
} from './components/ui'
import { WorkspaceShell } from './components/workspace-shell'

const Landing = lazy(() => import('./marketing/Landing'))
const OverviewPage = lazy(() =>
  import('./candidate').then((page) => ({ default: page.OverviewPage })),
)
const Practice = lazy(() => import('./candidate').then((page) => ({ default: page.Practice })))
const Evaluations = lazy(() =>
  import('./candidate').then((page) => ({ default: page.Evaluations })),
)
const SkillsPage = lazy(() => import('./candidate').then((page) => ({ default: page.SkillsPage })))
const LearningRoadmap = lazy(() =>
  import('./candidate').then((page) => ({ default: page.LearningRoadmap })),
)
const ProgressPage = lazy(() =>
  import('./candidate').then((page) => ({ default: page.ProgressPage })),
)
const PromptLab = lazy(() => import('./quality').then((page) => ({ default: page.PromptLab })))
const Benchmarks = lazy(() => import('./quality').then((page) => ({ default: page.Benchmarks })))
const Analytics = lazy(() => import('./product').then((page) => ({ default: page.Analytics })))
const Reports = lazy(() => import('./product').then((page) => ({ default: page.Reports })))
const Experiments = lazy(() =>
  import('./product-experiments').then((page) => ({ default: page.Experiments })),
)
const ProductRoadmap = lazy(() =>
  import('./product-roadmap').then((page) => ({ default: page.ProductRoadmap })),
)
const Research = lazy(() =>
  import('./product-research').then((page) => ({ default: page.Research })),
)
const Feedback = lazy(() =>
  import('./product-research').then((page) => ({ default: page.Feedback })),
)

function ResetScroll() {
  const { pathname, hash } = useLocation()
  const previous = useRef(pathname)
  useEffect(() => {
    if (previous.current !== pathname && !hash) window.scrollTo({ top: 0, behavior: 'instant' })
    previous.current = pathname
  }, [pathname, hash])
  return null
}

function Settings() {
  const config = useConfig()
  const client = useQueryClient()
  const [token, setToken] = useState(credential)
  const [saved, setSaved] = useState(false)
  const [confirmed, setConfirmed] = useState(false)
  const remove = useWrite<unknown, undefined>('/candidate/data', 'DELETE', [
    ['candidate'],
    ['product'],
  ])
  function store(event: FormEvent) {
    event.preventDefault()
    saveCredential(token)
    void client.invalidateQueries()
    setSaved(true)
  }
  return (
    <div className="stack">
      <PageHeader
        group="Workspace"
        title="Settings"
        description="Manage local access, provider preferences, and your interview data."
      />
      <div className="card-grid two">
        <Panel
          title="Appearance"
          subtitle="Choose a light or dark theme or use your device setting."
        >
          <ThemePreferenceField />
        </Panel>
        <Panel
          title="Provider modes"
          subtitle="Select the provider when starting a session or running a prompt test."
        >
          <div className="detail-list">
            <div>
              <span>Offline mock</span>
              <Badge tone={config.data?.demo_enabled ? 'green' : 'neutral'}>
                {config.data?.demo_enabled ? 'Available' : 'Server controlled'}
              </Badge>
            </div>
            <div>
              <span>Live Gemini</span>
              <Badge tone={config.data?.gemini_available ? 'green' : 'neutral'}>
                {config.data?.gemini_available ? 'Configured' : 'Not configured'}
              </Badge>
            </div>
            {config.data?.gemini_model && (
              <div>
                <span>Default model</span>
                <strong>{config.data.gemini_model}</strong>
              </div>
            )}
          </div>
          <Notice>
            Gemini requests send the selected answer and context to Google. The offline mock
            processes data on the application server.
          </Notice>
        </Panel>
        <Panel
          title="Workspace access"
          subtitle="Supply a server-issued access token when access is restricted."
        >
          <form className="form-grid" onSubmit={store}>
            <Field
              label="Access token"
              hint="Stored for this browser tab. An empty value clears access."
            >
              <input
                type="password"
                value={token}
                onChange={(e) => {
                  setToken(e.target.value)
                  setSaved(false)
                }}
                autoComplete="off"
              />
            </Field>
            <div className="row">
              <Button type="submit">Save access</Button>
              {saved && (
                <span className="success-text" role="status">
                  Access updated
                </span>
              )}
            </div>
          </form>
        </Panel>
      </div>
      <Panel
        title="Delete candidate data"
        subtitle="Remove your stored sessions, answers, evaluations, learning tasks, and related candidate events."
      >
        <div className="form-grid">
          <label className="checkbox-line">
            <input
              type="checkbox"
              checked={confirmed}
              onChange={(e) => setConfirmed(e.target.checked)}
            />
            Confirm deletion of my candidate data
          </label>
          <div>
            <Button
              variant="danger"
              disabled={!confirmed || remove.isPending}
              onClick={() =>
                remove.mutate(undefined, {
                  onSuccess: () => {
                    for (const key of Object.keys(sessionStorage))
                      if (key.startsWith('hirelens-draft-')) sessionStorage.removeItem(key)
                    setConfirmed(false)
                  },
                })
              }
            >
              {remove.isPending ? 'Deleting…' : 'Delete my data'}
            </Button>
          </div>
          {remove.error && <ErrorState error={remove.error} />}
          {remove.isSuccess && (
            <span role="status" className="success-text">
              Your candidate data was deleted.
            </span>
          )}
        </div>
      </Panel>
    </div>
  )
}

function NotFound() {
  return (
    <div className="simple-page">
      <CircleHelp size={32} />
      <h1>Page not found</h1>
      <Button asChild>
        <Link to="/overview">Back to overview</Link>
      </Button>
    </div>
  )
}

export function App() {
  return (
    <>
      <ThemeSync />
      <ResetScroll />
      <Suspense fallback={<Loading label="Loading page" />}>
        <Routes>
          <RouterRoute path="/" element={<Landing />} />
          <RouterRoute element={<WorkspaceShell />}>
            <RouterRoute path="/overview" element={<OverviewPage />} />
            <RouterRoute path="/practice" element={<Practice />} />
            <RouterRoute path="/practice/:sessionId" element={<Practice />} />
            <RouterRoute path="/evaluations" element={<Evaluations />} />
            <RouterRoute path="/skills" element={<SkillsPage />} />
            <RouterRoute path="/learning" element={<LearningRoadmap />} />
            <RouterRoute path="/progress" element={<ProgressPage />} />
            <RouterRoute path="/prompts" element={<PromptLab />} />
            <RouterRoute path="/benchmarks" element={<Benchmarks />} />
            <RouterRoute path="/experiments" element={<Experiments />} />
            <RouterRoute path="/analytics" element={<Analytics />} />
            <RouterRoute path="/research" element={<Research />} />
            <RouterRoute path="/roadmap" element={<ProductRoadmap />} />
            <RouterRoute path="/feedback" element={<Feedback />} />
            <RouterRoute path="/reports" element={<Reports />} />
            <RouterRoute path="/settings" element={<Settings />} />
            <RouterRoute path="/dashboard" element={<Navigate to="/overview" replace />} />
          </RouterRoute>
          <RouterRoute path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
    </>
  )
}
