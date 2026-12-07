import { useId } from 'react'
import {
  Area,
  AreaChart,
  CartesianGrid,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { dateLabel } from '../components/ui'
import type { Overview, Skill } from '../types'

const tooltipStyle = {
  background: 'var(--panel)',
  border: '1px solid var(--border)',
  borderRadius: 8,
  color: 'var(--text)',
}
const tick = { fill: 'var(--muted)', fontSize: 11 }

export function TrendGraphic({ trend }: { trend: Overview['trend'] }) {
  const fillId = useId()
  return (
    <figure className="candidate-chart">
      <div className="chart" aria-hidden="true">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart
            data={trend}
            margin={{ left: -14, right: 12, top: 12, bottom: 4 }}
            accessibilityLayer={false}
          >
            <defs>
              <linearGradient id={fillId} x1="0" x2="0" y1="0" y2="1">
                <stop offset="0%" stopColor="var(--accent)" stopOpacity={0.2} />
                <stop offset="100%" stopColor="var(--accent)" stopOpacity={0.01} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="var(--border)" vertical={false} strokeDasharray="3 3" />
            <XAxis
              dataKey="date"
              tickFormatter={dateLabel}
              tickLine={false}
              axisLine={false}
              tick={tick}
              minTickGap={24}
            />
            <YAxis
              domain={[0, 100]}
              ticks={[0, 25, 50, 75, 100]}
              tickLine={false}
              axisLine={false}
              tick={tick}
            />
            <Tooltip
              labelFormatter={(value) => dateLabel(String(value))}
              contentStyle={tooltipStyle}
            />
            <Area
              type="monotone"
              name="Practice score"
              dataKey="score"
              stroke="var(--accent)"
              strokeWidth={2.5}
              fill={`url(#${fillId})`}
              dot={{ r: 3, fill: 'var(--accent)', strokeWidth: 0 }}
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
      <figcaption className="chart-note">
        {trend.length === 1
          ? `One scored session · ${trend[0].score}/100 on ${dateLabel(trend[0].date)}`
          : `First ${trend[0].score}/100 · Latest ${trend.at(-1)?.score}/100 · ${trend.length} scored sessions`}
      </figcaption>
      <details className="candidate-chart-values">
        <summary>View individual scores</summary>
        <ol>
          {trend.map((point, index) => (
            <li key={`${point.date}-${index}`}>
              {dateLabel(point.date)} · {point.score}/100
            </li>
          ))}
        </ol>
      </details>
    </figure>
  )
}

export function RadarGraphic({ observed }: { observed: Skill[] }) {
  return (
    <figure className="candidate-chart">
      <div
        className="chart"
        role="img"
        aria-label={observed.map((skill) => `${skill.name} ${skill.score} of 100`).join(', ')}
      >
        <ResponsiveContainer width="100%" height="100%">
          <RadarChart data={observed} outerRadius="56%" accessibilityLayer={false}>
            <PolarGrid stroke="var(--border)" />
            <PolarAngleAxis
              dataKey="name"
              tick={{ fill: 'var(--muted)', fontSize: 10 }}
              tickFormatter={(name) =>
                String(name).length > 20 ? `${String(name).slice(0, 18)}…` : String(name)
              }
            />
            <PolarRadiusAxis domain={[0, 100]} tick={false} axisLine={false} />
            <Tooltip contentStyle={tooltipStyle} />
            <Radar
              name="Practice score"
              dataKey="score"
              fill="var(--accent)"
              fillOpacity={0.2}
              stroke="var(--accent)"
              strokeWidth={2}
              isAnimationActive={false}
            />
          </RadarChart>
        </ResponsiveContainer>
      </div>
    </figure>
  )
}
