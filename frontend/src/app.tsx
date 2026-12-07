import { useQueryClient } from '@tanstack/react-query'
import {
  Activity,
  ArrowDownRight,
  ArrowRight,
  AudioLines,
  BarChart3,
  BookOpen,
  ChartNoAxesCombined,
  ChevronRight,
  CircleHelp,
  ClipboardList,
  FileText,
  FlaskConical,
  FlaskRound,
  Gauge,
  Layers3,
  LayoutDashboard,
  Menu,
  MessageSquareText,
  Moon,
  PanelLeftClose,
  Route,
  ScanLine,
  Settings2,
  ShieldCheck,
  Sun,
  Target,
  UsersRound,
  X,
} from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import {
  Link,
  NavLink,
  Navigate,
  Outlet,
  Route as RouterRoute,
  Routes,
  useLocation,
} from 'react-router-dom'
import { api, credential, saveCredential, useConfig, useWrite } from './api'
import { Badge, Button, ErrorState, Field, Notice, PageHeader, Panel } from './components/ui'
import {
  Evaluations,
  LearningRoadmap,
  OverviewPage,
  Practice,
  ProgressPage,
  SkillsPage,
} from './candidate'
import { Benchmarks, PromptLab } from './quality'
import { Analytics, Experiments, Feedback, ProductRoadmap, Reports, Research } from './product'

const candidateLinks = [
  { to: '/overview', name: 'Overview', icon: LayoutDashboard },
  { to: '/practice', name: 'Practice Interview', icon: AudioLines },
  { to: '/evaluations', name: 'Answer Evaluation', icon: ScanLine },
  { to: '/skills', name: 'Skill Intelligence', icon: Target },
  { to: '/learning', name: 'Learning Roadmap', icon: Route },
  { to: '/progress', name: 'Progress Analytics', icon: ChartNoAxesCombined },
]
const productLinks = [
  { to: '/prompts', name: 'Prompt Lab', icon: FlaskConical },
  { to: '/benchmarks', name: 'AI Evaluation Center', icon: Gauge },
  { to: '/experiments', name: 'Experiments', icon: FlaskRound },
  { to: '/analytics', name: 'Product Analytics', icon: BarChart3 },
  { to: '/research', name: 'User Research', icon: UsersRound },
  { to: '/roadmap', name: 'Product Roadmap', icon: Layers3 },
  { to: '/feedback', name: 'Feedback Intelligence', icon: MessageSquareText },
  { to: '/reports', name: 'Product Reports', icon: FileText },
]

function Brand() {
  return (
    <Link to="/" className="brand">
      <span className="brand-mark">
        <ScanLine size={22} strokeWidth={2.4} />
      </span>
      <span>
        HireLens <em>AI</em>
        <small>Interview & Product Intelligence</small>
      </span>
    </Link>
  )
}

function ThemeButton() {
  const [theme, setTheme] = useState(() => localStorage.getItem('hirelens-theme') || 'dark')
  useEffect(() => {
    document.documentElement.dataset.theme = theme
    localStorage.setItem('hirelens-theme', theme)
  }, [theme])
  return (
    <Button
      title="Switch color theme"
      aria-label={theme === 'dark' ? 'Use light theme' : 'Use dark theme'}
      variant="secondary"
      size="icon"
      onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
    >
      {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
    </Button>
  )
}

function Shell() {
  const [menu, setMenu] = useState(false)
  const [compact, setCompact] = useState(false)
  const { pathname } = useLocation()
  const config = useConfig()
  const route = [...candidateLinks, ...productLinks].find(({ to }) => pathname.startsWith(to))
  const group = productLinks.some(({ to }) => route?.to === to)
    ? 'Product workspace'
    : 'Candidate workspace'
  return (
    <div className={`workspace ${compact ? 'workspace-compact' : ''}`}>
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      {menu && (
        <button
          className="mobile-overlay"
          type="button"
          aria-label="Close navigation"
          onClick={() => setMenu(false)}
        />
      )}
      <aside className={`sidebar ${menu ? 'sidebar-open' : ''}`} id="workspace-navigation">
        <div className="sidebar-top">
          <Brand />
          <Button
            className="mobile-only"
            variant="ghost"
            size="icon"
            aria-label="Close navigation"
            onClick={() => setMenu(false)}
          >
            <X size={18} />
          </Button>
        </div>
        <nav aria-label="Workspace navigation" className="nav-groups">
          {[
            ['Candidate workspace', candidateLinks],
            ['Product intelligence', productLinks],
          ].map(([title, links]) => (
            <div className="nav-group" key={title as string}>
              <p className="nav-label">{title as string}</p>
              {(links as typeof candidateLinks).map(({ to, name, icon: Icon }) => (
                <NavLink key={to} to={to} title={name} onClick={() => setMenu(false)}>
                  <Icon size={17} />
                  <span>{name}</span>
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
        <div className="sidebar-footer">
          <NavLink to="/settings" title="Settings" onClick={() => setMenu(false)}>
            <Settings2 size={17} />
            <span>Settings</span>
          </NavLink>
          <div className="workspace-profile">
            <span className="profile-avatar">HL</span>
            <span>
              <strong>Local workspace</strong>
              <small>
                {config.data?.demo_enabled === false ? 'Protected mode' : 'Offline demo available'}
              </small>
            </span>
          </div>
        </div>
      </aside>
      <div className="workspace-main">
        <div className="topbar">
          <div className="breadcrumbs">
            <Button
              className="desktop-only"
              size="icon"
              variant="ghost"
              onClick={() => setCompact(!compact)}
              aria-label={compact ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              <PanelLeftClose size={17} />
            </Button>
            <Button
              className="mobile-only"
              size="icon"
              variant="ghost"
              onClick={() => setMenu(!menu)}
              aria-label="Open navigation"
              aria-expanded={menu}
              aria-controls="workspace-navigation"
            >
              <Menu size={19} />
            </Button>
            <span>{pathname === '/settings' ? 'Workspace' : group}</span>
            <ChevronRight size={14} />
            <strong>{route?.name || 'Settings'}</strong>
          </div>
          <div className="topbar-actions">
            {config.data?.demo_enabled && (
              <Badge tone="purple">
                <span className="status-dot" />
                Demo enabled
              </Badge>
            )}
            <ThemeButton />
          </div>
        </div>
        <main className="content" id="main-content">
          <Outlet />
        </main>
      </div>
    </div>
  )
}

function Landing() {
  const client = useQueryClient()
  const onboard = () => {
    void api('/candidate/onboarding', 'POST')
      .then(() => client.invalidateQueries({ queryKey: ['product'] }))
      .catch(() => {})
  }
  return (
    <div className="landing">
      <a className="skip-link" href="#landing-main">
        Skip to content
      </a>
      <header className="landing-nav">
        <Brand />
        <div className="row">
          <ThemeButton />
          <Button asChild variant="secondary">
            <Link to="/overview" onClick={onboard}>
              Open workspace <ArrowRight size={16} />
            </Link>
          </Button>
        </div>
      </header>
      <main id="landing-main">
        <section className="landing-hero">
          <div className="landing-hero-copy">
            <div className="eyebrow">
              <span className="status-dot" /> Evidence-driven interview preparation
            </div>
            <h1>
              Practice. Evaluate.
              <br />
              <span>Improve. Prove.</span>
            </h1>
            <p>
              Practice for your next interview, see the evidence behind every assessment, and turn
              the gaps you discover into a focused learning plan.
            </p>
            <div className="row">
              <Button asChild>
                <Link to="/practice" onClick={onboard}>
                  Start practicing <ArrowRight size={17} />
                </Link>
              </Button>
              <Button asChild variant="secondary">
                <Link to="/overview?scope=demo">Explore the demo</Link>
              </Button>
            </div>
          </div>
          <div className="landing-preview" aria-label="Illustrative evaluation preview">
            <div className="preview-bar">
              <div>
                <i />
                <i />
                <i />
              </div>
              <span>
                <ScanLine size={14} /> Evaluation preview
              </span>
              <small>Illustration</small>
            </div>
            <div className="preview-content">
              <div>
                <div className="eyebrow">Answer evaluation</div>
                <h2>How would you measure activation?</h2>
              </div>
              <div className="preview-quote">
                <span className="icon-tile">
                  <MessageSquareText size={17} />
                </span>
                <div>
                  <strong>Evidence from the answer</strong>
                  <p>“I’d define activation around the first meaningful outcome.”</p>
                </div>
              </div>
              {['Relevance', 'Reasoning', 'Practical understanding'].map((label, i) => (
                <div className="preview-dimension" key={label}>
                  <span>{label}</span>
                  <div className="progress-track">
                    <span style={{ width: [94, 74, 56][i] + '%' }} />
                  </div>
                </div>
              ))}
              <div className="preview-next">
                <ArrowDownRight size={17} />
                <span>Next step</span>
                <strong>Define an activation window and a denominator.</strong>
              </div>
            </div>
          </div>
        </section>
        <section className="landing-features" aria-label="How HireLens works">
          <div className="landing-section-title">
            <div className="eyebrow">From one answer to the next</div>
            <h2>A practice loop you can measure</h2>
          </div>
          <div className="landing-grid">
            {[
              {
                icon: ClipboardList,
                title: 'Practice for your role',
                text: 'Choose a role, category, and difficulty. Work through written questions at your own pace.',
              },
              {
                icon: ShieldCheck,
                title: 'Read the rubric',
                text: 'See how each score was derived, review cited excerpts, and check which concepts were missing.',
              },
              {
                icon: BookOpen,
                title: 'Turn gaps into a plan',
                text: 'Use evidence from completed sessions to build learning tasks and recheck your understanding.',
              },
              {
                icon: FlaskConical,
                title: 'Measure feedback quality',
                text: 'Compare prompt versions on identical inputs and inspect benchmark failures with recorded run settings.',
              },
              {
                icon: UsersRound,
                title: 'Connect research to decisions',
                text: 'Link consent-aware research and feedback to feature proposals, specifications, and prioritization.',
              },
              {
                icon: Activity,
                title: 'Track what happens next',
                text: 'Follow completion, helpfulness, and repeat practice with a dashboard based on application events.',
              },
            ].map(({ icon: Icon, title, text }) => (
              <article key={title}>
                <span className="icon-tile">
                  <Icon size={19} />
                </span>
                <h3>{title}</h3>
                <p>{text}</p>
              </article>
            ))}
          </div>
        </section>
      </main>
      <footer className="landing-footer">
        <Brand />
        <p>Practice scores are for learning and interview preparation.</p>
        <Link to="/settings">Privacy & settings</Link>
      </footer>
    </div>
  )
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
    <Routes>
      <RouterRoute path="/" element={<Landing />} />
      <RouterRoute element={<Shell />}>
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
  )
}
