import {
  ChevronRight,
  FlaskConical,
  GraduationCap,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  X,
} from 'lucide-react'
import { Suspense, useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { useConfig } from '../api'
import { Brand, BrandSymbol, ThemeButton } from './brand'
import { CommandPalette } from './command-palette'
import { candidateLinks, settingsLink, studioLinks, type Workspace } from './navigation'
import { Button, Loading } from './ui'

const workspaceLinks = [
  {
    workspace: 'candidate',
    to: '/overview',
    name: 'Candidate workspace',
    label: 'Candidate',
    icon: GraduationCap,
  },
  {
    workspace: 'studio',
    to: '/prompts',
    name: 'Product Intelligence Studio',
    label: 'Studio',
    icon: FlaskConical,
  },
] as const

function Navigation({
  workspace,
  compact = false,
  close,
  dismiss,
}: {
  workspace: Workspace
  compact?: boolean
  close?: () => void
  dismiss?: () => void
}) {
  const links = workspace === 'studio' ? studioLinks : candidateLinks
  return (
    <>
      <div className="sidebar-top">
        <Brand compact={compact} />
        {dismiss && (
          <Button variant="ghost" size="icon" aria-label="Close navigation" onClick={dismiss}>
            <X size={19} aria-hidden="true" />
          </Button>
        )}
      </div>
      <nav className="workspace-switcher" aria-label="Switch workspace">
        {workspaceLinks.map(({ workspace: target, to, name, label, icon: Icon }) => {
          const active = workspace === target
          return (
            <Link
              key={to}
              to={to}
              aria-label={name}
              aria-current={active ? 'true' : undefined}
              title={name}
              className={active ? 'workspace-choice selected' : 'workspace-choice'}
              onClick={close}
            >
              <Icon size={17} aria-hidden="true" />
              {!compact && <span>{label}</span>}
            </Link>
          )
        })}
      </nav>
      <nav aria-label="Workspace navigation" className="nav-groups">
        <div className="nav-group">
          {!compact && (
            <p className="nav-label">{workspace === 'studio' ? 'Studio' : 'Your preparation'}</p>
          )}
          {links.map(({ to, name, icon: Icon }) => (
            <NavLink key={to} to={to} title={name} aria-label={name} onClick={close}>
              <Icon size={17} aria-hidden="true" />
              <span>{name}</span>
            </NavLink>
          ))}
        </div>
      </nav>
      <div className="sidebar-footer">
        <NavLink
          to={settingsLink.to}
          state={{ workspace }}
          title={settingsLink.name}
          aria-label={settingsLink.name}
          onClick={close}
        >
          <settingsLink.icon size={17} aria-hidden="true" />
          <span>{settingsLink.name}</span>
        </NavLink>
        {!compact && (
          <div className="workspace-profile">
            <BrandSymbol size={27} />
            <span>{workspace === 'studio' ? 'Product Intelligence' : 'Interview preparation'}</span>
          </div>
        )}
      </div>
    </>
  )
}

export function WorkspaceShell() {
  const [compact, setCompact] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const menu = useRef<HTMLDialogElement>(null)
  const navigationToggle = useRef<HTMLButtonElement>(null)
  const main = useRef<HTMLElement>(null)
  const navigating = useRef(false)
  const { pathname, state } = useLocation()
  const config = useConfig()
  const inStudio =
    studioLinks.some(({ to }) => pathname === to || pathname.startsWith(`${to}/`)) ||
    (pathname === '/settings' && state?.workspace === 'studio')
  const workspace: Workspace = inStudio ? 'studio' : 'candidate'
  const route = [...candidateLinks, ...studioLinks].find(
    ({ to }) => pathname === to || pathname.startsWith(`${to}/`),
  )

  useEffect(() => {
    const media = window.matchMedia?.('(min-width: 821px)')
    const closeWhenDesktop = () => {
      if (media?.matches) menu.current?.close()
    }
    media?.addEventListener('change', closeWhenDesktop)
    return () => media?.removeEventListener('change', closeWhenDesktop)
  }, [])

  function showNavigation() {
    navigating.current = false
    menu.current?.showModal()
    setMenuOpen(true)
  }

  function closeNavigation() {
    menu.current?.close()
  }

  function followNavigation() {
    navigating.current = true
    closeNavigation()
  }

  function restoreFocus() {
    setMenuOpen(false)
    const target = navigating.current ? main.current : navigationToggle.current
    target?.focus({ preventScroll: true })
  }

  return (
    <div className={`workspace workspace-${workspace} ${compact ? 'workspace-compact' : ''}`}>
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      <aside className="sidebar" aria-label="Workspace sidebar">
        <Navigation workspace={workspace} compact={compact} />
      </aside>
      <dialog
        ref={menu}
        id="mobile-workspace-navigation"
        className="workspace-menu"
        aria-label="Workspace menu"
        onClose={restoreFocus}
        onClick={(event) => {
          if (event.target === event.currentTarget) closeNavigation()
        }}
      >
        <div className="workspace-menu-inner">
          <Navigation workspace={workspace} close={followNavigation} dismiss={closeNavigation} />
        </div>
      </dialog>
      <div className="workspace-main">
        <header className="topbar">
          <div className="breadcrumbs">
            <Button
              className="desktop-only"
              size="icon"
              variant="ghost"
              onClick={() => setCompact((previous) => !previous)}
              aria-label={compact ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {compact ? (
                <PanelLeftOpen size={18} aria-hidden="true" />
              ) : (
                <PanelLeftClose size={18} aria-hidden="true" />
              )}
            </Button>
            <button
              ref={navigationToggle}
              type="button"
              className="button button-ghost button-icon mobile-only"
              onClick={showNavigation}
              aria-label="Open navigation"
              aria-expanded={menuOpen}
              aria-controls="mobile-workspace-navigation"
            >
              <Menu size={20} aria-hidden="true" />
            </button>
            <span>{inStudio ? 'Product Intelligence Studio' : 'Candidate workspace'}</span>
            <ChevronRight size={14} aria-hidden="true" />
            <strong>{route?.name || 'Settings'}</strong>
          </div>
          <div className="topbar-actions">
            {config.data?.demo_enabled && (
              <span className="workspace-mode">
                <i /> Demo access available
              </span>
            )}
            <CommandPalette workspace={workspace} />
            <ThemeButton />
          </div>
        </header>
        <main className="content" id="main-content" tabIndex={-1} ref={main}>
          <Suspense fallback={<Loading label="Loading page" />}>
            <Outlet />
          </Suspense>
        </main>
      </div>
    </div>
  )
}
