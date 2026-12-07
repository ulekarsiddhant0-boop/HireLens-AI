import {
  ArrowDown,
  ArrowRight,
  Braces,
  Check,
  ChevronDown,
  CircleHelp,
  FileText,
  Github,
  Menu,
  Quote,
  Route,
  ShieldCheck,
  X,
} from 'lucide-react'
import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Brand, BrandSymbol, ThemeButton, useRecordOnboarding } from '../components/brand'
import Demo from './Demo'
import { Lifecycle, Pipeline, Walkthrough } from './Story'
import { PromptShowcase, StudioShowcase } from './Showcase'
import './marketing.css'

const repository = 'https://github.com/ulekarsiddhant0-boop/HireLens-AI'
const links = [
  ['#product', 'Product'],
  ['#how-it-works', 'How it works'],
  ['#ai-evaluation', 'AI evaluation'],
  ['#studio', 'Product Intelligence'],
] as const

function Header() {
  const [menuOpen, setMenuOpen] = useState(false)
  const disclosure = useRef<HTMLButtonElement>(null)
  const recordOnboarding = useRecordOnboarding()
  const closeOnEscape = (event: KeyboardEvent) => {
    if (event.key === 'Escape' && menuOpen) {
      setMenuOpen(false)
      disclosure.current?.focus()
    }
  }

  return (
    <header className="marketing-header" onKeyDown={closeOnEscape}>
      <div className="marketing-width marketing-header-inner">
        <Brand className="marketing-brand" />
        <nav className="marketing-desktop-nav" aria-label="Product navigation">
          {links.map(([href, label]) => (
            <a key={href} href={href}>
              {label}
            </a>
          ))}
        </nav>
        <div className="marketing-header-actions">
          <ThemeButton />
          <a className="marketing-header-demo" href="#demo">
            Explore demo
          </a>
          <Link
            className="marketing-button marketing-button-primary"
            to="/practice"
            onClick={recordOnboarding}
          >
            Start practicing <ArrowRight size={16} aria-hidden="true" />
          </Link>
          <button
            className="marketing-menu-button"
            aria-controls="marketing-mobile-menu"
            aria-expanded={menuOpen}
            aria-label={menuOpen ? 'Close product navigation' : 'Open product navigation'}
            onClick={() => setMenuOpen(!menuOpen)}
            ref={disclosure}
            type="button"
          >
            {menuOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </div>
      <nav
        className="marketing-mobile-nav"
        aria-label="Mobile product navigation"
        id="marketing-mobile-menu"
        hidden={!menuOpen}
      >
        {links.map(([href, label]) => (
          <a key={href} href={href} onClick={() => setMenuOpen(false)}>
            {label}
          </a>
        ))}
        <a href="#demo" onClick={() => setMenuOpen(false)}>
          Explore demo
        </a>
        <Link
          to="/practice"
          onClick={() => {
            setMenuOpen(false)
            recordOnboarding()
          }}
        >
          Start practicing
        </Link>
      </nav>
    </header>
  )
}

const heroSteps = [
  {
    label: 'Answer',
    Icon: FileText,
    title: 'A practice answer',
    detail: '“I’d compare reach, impact, and engineering effort before choosing.”',
  },
  {
    label: 'Evidence',
    Icon: Quote,
    title: 'A supporting phrase',
    detail:
      '“Compare reach, impact, and engineering effort” supports the prioritization criterion.',
  },
  {
    label: 'Rubric',
    Icon: Braces,
    title: 'A missing detail',
    detail:
      'The answer names trade-offs. Explain which outcome would make the decision successful.',
  },
  {
    label: 'Next step',
    Icon: Route,
    title: 'A focused exercise',
    detail: 'Practice naming one primary outcome and one guardrail before comparing features.',
  },
] as const

function LensDiagram() {
  const id = useId()
  return (
    <svg className="marketing-lens" viewBox="0 0 480 435" aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id={`${id}-core`} cx=".58" cy=".42" r=".59">
          <stop offset="0" stopColor="#14305d" />
          <stop offset=".35" stopColor="#0b1733" />
          <stop offset=".66" stopColor="#224e90" />
          <stop offset=".84" stopColor="#0e2045" />
          <stop offset="1" stopColor="#5a82eb" />
        </radialGradient>
        <linearGradient id={`${id}-edge`} x1="0%" x2="100%" y1="85%" y2="8%">
          <stop offset="0" stopColor="#24c6e8" stopOpacity=".22" />
          <stop offset=".35" stopColor="#459afd" />
          <stop offset=".68" stopColor="#a59afe" stopOpacity=".24" />
          <stop offset="1" stopColor="#ab8cff" />
        </linearGradient>
        <linearGradient id={`${id}-ray`}>
          <stop offset="0" stopColor="#56cfee" stopOpacity=".08" />
          <stop offset=".52" stopColor="#77d9ff" stopOpacity=".8" />
          <stop offset="1" stopColor="#7e88fb" stopOpacity=".16" />
        </linearGradient>
      </defs>
      <path
        d="M 0 216 H 480 M 241 0 V 435"
        stroke="#6997ce"
        strokeOpacity=".24"
        strokeDasharray="2 6"
      />
      <g fill="none" stroke="#709bca" strokeOpacity=".3">
        <circle cx="241" cy="216" r="187" strokeDasharray="2 8" />
        <circle cx="241" cy="216" r="159" />
        <circle cx="241" cy="216" r="147" strokeDasharray="1 5" />
      </g>
      <circle
        cx="241"
        cy="216"
        r="126"
        fill={`url(#${id}-core)`}
        stroke={`url(#${id}-edge)`}
        strokeWidth="1.5"
      />
      <g fill="none" stroke={`url(#${id}-edge)`}>
        <circle cx="241" cy="216" r="107" strokeWidth=".8" />
        <circle cx="241" cy="216" r="90" strokeWidth=".8" />
        <circle cx="241" cy="216" r="69" strokeWidth=".8" />
        <circle cx="241" cy="216" r="40" strokeWidth=".8" />
      </g>
      <g fill="none" stroke={`url(#${id}-ray)`}>
        <path d="M 15 127 H 87 L 183 216 H 298 L 394 127 H 464" />
        <path d="M 15 169 H 90 L 183 216 H 298 L 392 169 H 464" />
        <path d="M 15 216 H 464" />
        <path d="M 15 263 H 90 L 183 216 H 298 L 392 263 H 464" />
        <path d="M 15 305 H 87 L 183 216 H 298 L 394 305 H 464" />
      </g>
      <path
        className="marketing-lens-sweep"
        d="M 241 56 A 160 160 0 0 1 401 216"
        fill="none"
        stroke={`url(#${id}-edge)`}
        strokeWidth="2"
        strokeLinecap="round"
      />
      <g fill="#8ddfff">
        <circle cx="241" cy="216" r="5" />
        <circle cx="87" cy="127" r="2.5" />
        <circle cx="394" cy="305" r="2.5" />
        <circle cx="392" cy="169" r="2.5" />
      </g>
      <path
        d="M 31 90 V 67 H 54 M 426 67 H 449 V 90 M 31 344 V 367 H 54 M 426 367 H 449 V 344"
        stroke="#7baccd"
        strokeOpacity=".55"
        fill="none"
      />
    </svg>
  )
}

function Hero() {
  const [activeStep, setActiveStep] = useState(1)
  const step = heroSteps[activeStep]
  const recordOnboarding = useRecordOnboarding()
  return (
    <section className="marketing-hero" id="product" aria-labelledby="marketing-hero-heading">
      <div className="marketing-width marketing-hero-layout">
        <div className="marketing-hero-copy">
          <p className="marketing-tag">
            <span />
            Interview preparation with evidence
          </p>
          <h1 id="marketing-hero-heading">
            Your next opportunity starts with <em>a better answer.</em>
          </h1>
          <p className="marketing-hero-intro">
            Practice interviews, see which parts of your answer support the feedback, and turn skill
            gaps into a focused plan.
          </p>
          <div className="marketing-actions">
            <Link
              className="marketing-button marketing-button-primary"
              to="/practice"
              onClick={recordOnboarding}
            >
              Start practicing <ArrowRight size={18} aria-hidden="true" />
            </Link>
            <a className="marketing-button marketing-button-secondary" href="#demo">
              Explore the demo <ArrowDown size={16} aria-hidden="true" />
            </a>
          </div>
        </div>
        <div className="marketing-hero-visual">
          <div className="marketing-focus-field">
            <LensDiagram />
            <span className="marketing-focus-label marketing-focus-input">Interview answer</span>
            <span className="marketing-focus-label marketing-focus-output">Grounded feedback</span>
          </div>
          <div className="marketing-hero-console">
            <div
              className="marketing-signal-controls"
              role="group"
              aria-label="Explore an example evaluation"
            >
              {heroSteps.map(({ label, Icon }, index) => (
                <button
                  key={label}
                  type="button"
                  aria-pressed={index === activeStep}
                  onClick={() => setActiveStep(index)}
                >
                  <Icon size={15} aria-hidden="true" /> {label}
                </button>
              ))}
            </div>
            <div className="marketing-signal" aria-live="polite">
              <div className="marketing-signal-title">
                <span />
                {step.title}
                <small>Illustrative example</small>
              </div>
              <p key={step.label}>{step.detail}</p>
            </div>
          </div>
        </div>
      </div>
      <div className="marketing-width marketing-hero-footer">
        <a href="#how-it-works">
          Follow the practice workflow <ArrowDown size={16} aria-hidden="true" />
        </a>
      </div>
    </section>
  )
}

const faqs = [
  [
    'How does HireLens AI evaluate answers?',
    'The practice workspace sends your response through a versioned rubric. It scores dimensions such as correctness, clarity and reasoning, verifies quoted evidence, and suggests a concrete next step.',
  ],
  [
    'Can I use it without an API key?',
    'Yes. The browser demo runs locally. The practice workspace can also use its deterministic mock provider without credentials when the server enables demo mode. A server-configured Gemini provider is optional.',
  ],
  [
    'Are AI scores definitive?',
    'A score applies to one practice question and rubric version. Use the evidence, uncertainty and missing concepts to decide what to work on. The product is intended for practice and makes no employment decisions.',
  ],
  [
    'What roles are supported?',
    'Practice includes software engineer, backend engineer, full-stack engineer, AI/ML engineer, data analyst, product manager, AI product manager and a custom role field.',
  ],
  [
    'How are prompts evaluated?',
    'The Studio can run selected prompt versions on the same benchmark cases and compare quality, latency and validation outcomes. The bundled labels are provisional. Offline and external-provider runs are visibly labeled.',
  ],
  [
    'Can I track my progress?',
    'Completed sessions feed your evaluation history, skill evidence and progress analytics. Generate learning tasks from saved results and mark tasks complete at your own pace.',
  ],
  [
    'How is my data handled?',
    'The landing example stays in this browser tab. Practice sessions are stored by your application server. An external Gemini request only runs after you explicitly allow the selected context to be sent. You can delete saved candidate data in Settings.',
  ],
] as const

function TrustAndFAQ() {
  return (
    <section
      className="marketing-section marketing-trust"
      id="trust"
      aria-labelledby="marketing-trust-heading"
    >
      <div className="marketing-width marketing-trust-layout">
        <div className="marketing-trust-intro">
          <div className="marketing-section-label">
            <ShieldCheck size={16} aria-hidden="true" /> Transparency
          </div>
          <h2 id="marketing-trust-heading">Know what the feedback can tell you.</h2>
          <ul className="marketing-trust-list">
            <li>
              <Check aria-hidden="true" size={18} />
              <span>
                <strong>Evidence is inspectable.</strong> Read the quoted answer text behind the
                rubric.
              </span>
            </li>
            <li>
              <Check aria-hidden="true" size={18} />
              <span>
                <strong>Data has context.</strong> Synthetic examples, provisional labels, and
                recorded activity are identified.
              </span>
            </li>
            <li>
              <Check aria-hidden="true" size={18} />
              <span>
                <strong>Feedback has a next step.</strong> After a practice session, rate whether
                the recommendations were actionable.
              </span>
            </li>
          </ul>
          <Link className="marketing-text-link" to="/settings">
            Read privacy settings <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </div>
        <div className="marketing-faq" id="faq">
          <h3>
            <CircleHelp size={20} aria-hidden="true" /> Common questions
          </h3>
          {faqs.map(([question, answer]) => (
            <details key={question}>
              <summary>
                {question}
                <ChevronDown size={18} aria-hidden="true" />
              </summary>
              <p>{answer}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  )
}

function Footer() {
  const recordOnboarding = useRecordOnboarding()
  return (
    <>
      <section className="marketing-close" aria-labelledby="marketing-close-heading">
        <div className="marketing-width marketing-close-inner">
          <BrandSymbol className="marketing-close-symbol" size={52} />
          <h2 id="marketing-close-heading">
            Prepare with clarity.
            <br />
            Improve with evidence.
          </h2>
          <Link
            className="marketing-button marketing-button-primary"
            to="/practice"
            onClick={recordOnboarding}
          >
            Start practicing <ArrowRight size={18} aria-hidden="true" />
          </Link>
        </div>
      </section>
      <footer className="marketing-footer">
        <div className="marketing-width marketing-footer-inner">
          <div>
            <Brand className="marketing-brand" />
          </div>
          <nav aria-label="Footer navigation">
            <a href="#product">Product</a>
            <Link to="/overview">Candidate workspace</Link>
            <Link to="/prompts">Product Intelligence</Link>
            <a href={`${repository}/tree/main/docs`}>Documentation</a>
            <a href={repository}>
              <Github size={15} aria-hidden="true" /> GitHub repository
            </a>
            <Link to="/settings">Privacy</Link>
            <a href={`${repository}/blob/main/README.md`}>Project information</a>
          </nav>
        </div>
      </footer>
    </>
  )
}

export default function Landing() {
  const { hash } = useLocation()
  useEffect(() => {
    if (!hash) return
    document.getElementById(hash.slice(1))?.scrollIntoView({ block: 'start' })
  }, [hash])

  return (
    <div className="marketing">
      <a className="skip-link" href="#marketing-main">
        Skip to content
      </a>
      <Header />
      <main id="marketing-main" tabIndex={-1}>
        <Hero />
        <Demo />
        <Walkthrough />
        <Pipeline />
        <PromptShowcase />
        <StudioShowcase />
        <Lifecycle />
        <TrustAndFAQ />
      </main>
      <Footer />
    </div>
  )
}
