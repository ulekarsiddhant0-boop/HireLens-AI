import { ArrowDown, ArrowRight, ArrowUp, Command, Search, X } from 'lucide-react'
import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { candidateLinks, settingsLink, studioLinks, type Workspace } from './navigation'
import { Button } from './ui'

const entries = [
  {
    ...candidateLinks[1],
    name: 'Start practicing',
    terms: 'interview new create session',
    group: 'Action',
  },
  {
    ...candidateLinks[0],
    to: '/overview?scope=demo',
    name: 'Explore synthetic demo',
    terms: 'sample data offline',
    group: 'Action',
  },
  ...candidateLinks.map((entry) => ({ ...entry, terms: 'candidate', group: 'Candidate' })),
  ...studioLinks.map((entry) => ({ ...entry, terms: 'studio product', group: 'Studio' })),
  { ...settingsLink, terms: 'privacy appearance token', group: 'Workspace' },
]

export function CommandPalette({ workspace }: { workspace: Workspace }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const previousFocus = useRef<HTMLElement | null>(null)
  const leaving = useRef(false)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const id = useId()
  const navigate = useNavigate()
  const tokens = query.trim().toLowerCase().split(/\s+/)
  const results = entries.filter((entry) =>
    tokens.every((token) => `${entry.name} ${entry.terms}`.toLowerCase().includes(token)),
  )
  const activeIndex = Math.min(active, results.length - 1)

  function open() {
    if (!dialog.current || dialog.current.open) return
    previousFocus.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null
    leaving.current = false
    dialog.current.showModal()
    input.current?.focus()
  }

  function close() {
    setQuery('')
    setActive(0)
    if (!leaving.current) previousFocus.current?.focus()
  }

  useEffect(() => {
    function shortcut(event: globalThis.KeyboardEvent) {
      if (
        !event.defaultPrevented &&
        (event.ctrlKey || event.metaKey) &&
        event.key.toLowerCase() === 'k'
      ) {
        event.preventDefault()
        if (dialog.current?.open) dialog.current.close()
        else if (!document.querySelector('dialog[open]')) open()
      }
    }
    document.addEventListener('keydown', shortcut)
    return () => document.removeEventListener('keydown', shortcut)
  }, [])

  function choose(index: number) {
    const selected = results[index]
    if (!selected) return
    leaving.current = true
    dialog.current?.close()
    navigate(selected.to, { state: selected.to === settingsLink.to ? { workspace } : undefined })
    requestAnimationFrame(() =>
      document.getElementById('main-content')?.focus({ preventScroll: true }),
    )
  }

  function handleKeys(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Enter' && results.length) {
      event.preventDefault()
      choose(activeIndex)
    }
    if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && results.length) {
      event.preventDefault()
      const next =
        (activeIndex + (event.key === 'ArrowDown' ? 1 : -1) + results.length) % results.length
      setActive(next)
      document.getElementById(`${id}-option-${next}`)?.scrollIntoView({ block: 'nearest' })
    }
  }

  return (
    <>
      <div className="command-control">
        <button
          type="button"
          className="command-trigger"
          aria-label="Find a page or action"
          aria-keyshortcuts="Control+K Meta+K"
          onClick={open}
        >
          <Search size={17} aria-hidden="true" />
          <span>Find a page or action</span>
        </button>
        <kbd className="command-shortcut" aria-hidden="true">
          {navigator.platform.startsWith('Mac') ? <Command size={11} aria-hidden="true" /> : 'Ctrl'}{' '}
          K
        </kbd>
      </div>
      <dialog
        ref={dialog}
        className="command-dialog"
        aria-labelledby={`${id}-title`}
        onClose={close}
        onClick={(event) => {
          if (event.target === event.currentTarget) dialog.current?.close()
        }}
      >
        <div className="command-body">
          <h2 className="sr-only" id={`${id}-title`}>
            Command palette
          </h2>
          <div className="command-input">
            <Search size={19} aria-hidden="true" />
            <input
              ref={input}
              type="text"
              role="combobox"
              aria-expanded="true"
              aria-controls={`${id}-results`}
              aria-activedescendant={results.length ? `${id}-option-${activeIndex}` : undefined}
              aria-autocomplete="list"
              aria-label="Search pages and actions"
              placeholder="Find a page or action…"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value)
                setActive(0)
              }}
              onKeyDown={handleKeys}
            />
            <Button
              variant="ghost"
              size="icon"
              aria-label="Close command palette"
              onClick={() => dialog.current?.close()}
            >
              <X size={18} aria-hidden="true" />
            </Button>
          </div>
          <div
            id={`${id}-results`}
            className="command-results"
            role="listbox"
            aria-label="Commands"
          >
            {results.map(({ name, group, icon: Icon, to }, index) => (
              <button
                type="button"
                key={`${name}-${to}`}
                tabIndex={-1}
                role="option"
                id={`${id}-option-${index}`}
                aria-selected={index === activeIndex}
                onMouseMove={() => setActive(index)}
                onClick={() => choose(index)}
              >
                <Icon size={17} aria-hidden="true" />
                <span>
                  {name}
                  <small>{group}</small>
                </span>
                <ArrowRight size={15} aria-hidden="true" />
              </button>
            ))}
          </div>
          {!results.length && (
            <p className="command-empty" role="status">
              No matching pages or actions.
            </p>
          )}
          <div className="command-footer" aria-hidden="true">
            <span>
              <ArrowUp size={13} />
              <ArrowDown size={13} /> Navigate
            </span>
            <span>
              <kbd>Enter</kbd> Open
            </span>
            <span>
              <kbd>Esc</kbd> Close
            </span>
          </div>
        </div>
      </dialog>
    </>
  )
}
