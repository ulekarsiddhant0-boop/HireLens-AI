import { Slot } from '@radix-ui/react-slot'
import { cva, type VariantProps } from 'class-variance-authority'
import { clsx, type ClassValue } from 'clsx'
import { Activity, AlertCircle, ChevronDown, Download, Hourglass, LoaderCircle } from 'lucide-react'
import {
  cloneElement,
  useId,
  useState,
  type ButtonHTMLAttributes,
  type ReactElement,
  type ReactNode,
} from 'react'
import { Link } from 'react-router-dom'
import { twMerge } from 'tailwind-merge'
import { download, type Scope } from '../api'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

const buttonStyles = cva('button', {
  variants: {
    variant: {
      primary: 'button-primary',
      secondary: 'button-secondary',
      ghost: 'button-ghost',
      danger: 'button-danger',
    },
    size: { default: '', small: 'button-small', icon: 'button-icon' },
  },
  defaultVariants: { variant: 'primary', size: 'default' },
})

export function Button({
  asChild,
  className,
  variant,
  size,
  type = 'button',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> &
  VariantProps<typeof buttonStyles> & { asChild?: boolean }) {
  const Component = asChild ? Slot : 'button'
  return (
    <Component
      className={cn(buttonStyles({ variant, size }), className)}
      type={asChild ? undefined : type}
      {...props}
    />
  )
}

export function Badge({
  children,
  tone = 'neutral',
}: {
  children: ReactNode
  tone?: 'neutral' | 'purple' | 'green' | 'orange'
}) {
  return <span className={`badge badge-${tone}`}>{children}</span>
}

export function PageHeader({
  group,
  title,
  description,
  actions,
}: {
  group: string
  title: string
  description: string
  actions?: ReactNode
}) {
  return (
    <header className="page-header">
      <div>
        <div className="eyebrow">{group}</div>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {actions && <div className="page-actions">{actions}</div>}
    </header>
  )
}

export function Panel({
  title,
  subtitle,
  action,
  children,
  className,
}: {
  title?: string
  subtitle?: string
  action?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <section className={cn('panel', className)}>
      {(title || action) && (
        <header className="panel-header">
          <div>
            {title && <h2>{title}</h2>}
            {subtitle && <p>{subtitle}</p>}
          </div>
          {action}
        </header>
      )}
      {children}
    </section>
  )
}

export function Loading({ label = 'Loading workspace' }: { label?: string }) {
  return (
    <div className="skeleton-grid" role="status" aria-label={label}>
      <span className="sr-only">{label}</span>
      <div className="skeleton" />
      <div className="skeleton" />
      <div className="skeleton" />
    </div>
  )
}

export function ErrorState({ error, retry }: { error: unknown; retry?: () => void }) {
  const message = error instanceof Error ? error.message : 'Something went wrong. Please try again.'
  return (
    <div className="notice notice-error" role="alert">
      <AlertCircle size={18} />
      <div>
        <strong>Couldn’t complete that request</strong>
        <p>{message}</p>
      </div>
      {retry && (
        <Button variant="secondary" size="small" onClick={retry}>
          Try again
        </Button>
      )}
    </div>
  )
}

export function Empty({
  title,
  description,
  action,
}: {
  title: string
  description: string
  action?: ReactNode
}) {
  return (
    <div className="empty-state">
      <span className="icon-tile">
        <Activity size={19} />
      </span>
      <h3>{title}</h3>
      <p>{description}</p>
      {action}
    </div>
  )
}

export function Notice({ children, title }: { children: ReactNode; title?: string }) {
  return (
    <div className="notice">
      <AlertCircle size={17} />
      <div>
        {title && <strong>{title}</strong>}
        <div>{children}</div>
      </div>
    </div>
  )
}

export function Field({
  label,
  hint,
  children,
}: {
  label: string
  hint?: string
  children: ReactElement<{ id?: string; 'aria-describedby'?: string }>
}) {
  const fieldId = useId()
  const id = children.props.id ?? fieldId
  const hintId = `${id}-hint`
  const describedBy = [children.props['aria-describedby'], hint ? hintId : null]
    .filter(Boolean)
    .join(' ')
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {cloneElement(children, { id, 'aria-describedby': describedBy || undefined })}
      {hint && <small id={hintId}>{hint}</small>}
    </div>
  )
}

export function Select({ children, ...props }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <span className="select-wrap">
      <select {...props}>{children}</select>
      <ChevronDown size={16} aria-hidden />
    </span>
  )
}

export function Submit({ pending, children }: { pending: boolean; children: ReactNode }) {
  return (
    <Button type="submit" disabled={pending}>
      {pending && <LoaderCircle className="spin" size={16} />}
      {children}
    </Button>
  )
}

export function ScopeSwitch({
  scope,
  onChange,
}: {
  scope: Scope
  onChange: (scope: Scope) => void
}) {
  return (
    <div className="segmented" aria-label="Data scope">
      <button type="button" aria-pressed={scope === 'live'} onClick={() => onChange('live')}>
        Recorded
      </button>
      <button type="button" aria-pressed={scope === 'demo'} onClick={() => onChange('demo')}>
        Synthetic demo
      </button>
    </div>
  )
}

export function DemoNotice({
  children = 'Synthetic records for exploring this workspace.',
}: {
  children?: ReactNode
}) {
  return (
    <div className="demo-notice" role="note">
      <Hourglass size={16} />
      <strong>Demonstration data</strong>
      <span>{children}</span>
    </div>
  )
}

export function DownloadButton({
  path,
  filename,
  children,
}: {
  path: string
  filename: string
  children: ReactNode
}) {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<unknown>(null)
  return (
    <div className="export-control">
      <Button
        size="small"
        variant="secondary"
        disabled={pending}
        onClick={async () => {
          setPending(true)
          setError(null)
          try {
            await download(path, filename)
          } catch (failure) {
            setError(failure)
          } finally {
            setPending(false)
          }
        }}
      >
        {pending ? <LoaderCircle className="spin" size={15} /> : <Download size={15} />}
        {children}
      </Button>
      {error !== null && <ErrorState error={error} />}
    </div>
  )
}

export function TextList({
  values,
  empty = 'None recorded',
}: {
  values: string[]
  empty?: string
}) {
  return values.length ? (
    <ul className="text-list">
      {values.map((value, index) => (
        <li key={`${index}-${value}`}>{value}</li>
      ))}
    </ul>
  ) : (
    <p className="muted">{empty}</p>
  )
}

export function Score({
  score,
  denominator = 100,
}: {
  score: number | null | undefined
  denominator?: number
}) {
  return (
    <span className="score">
      {score == null ? '—' : Math.round(score)}
      {score != null && <span> / {denominator}</span>}
    </span>
  )
}

export function Status({ value }: { value: string }) {
  return (
    <Badge
      tone={
        ['completed', 'shipped', 'resolved'].includes(value)
          ? 'green'
          : value === 'abandoned'
            ? 'orange'
            : 'purple'
      }
    >
      {humanize(value)}
    </Badge>
  )
}

export function humanize(value: string) {
  return value.replaceAll('_', ' ').replace(/^./, (letter) => letter.toUpperCase())
}

export function dateLabel(value: string) {
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? value
    : new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' }).format(date)
}

export function dateTime(value: string) {
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? value
    : new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(date)
}

export function EvidenceLink({
  session,
  question,
  children,
}: {
  session: string
  question?: string
  children: ReactNode
}) {
  return (
    <Link
      to={`/evaluations?session=${encodeURIComponent(session)}${question ? `#question-${encodeURIComponent(question)}` : ''}`}
    >
      {children}
    </Link>
  )
}
