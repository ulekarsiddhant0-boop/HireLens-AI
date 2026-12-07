import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { type ReactNode } from 'react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Evaluations, LearningRoadmap, OverviewPage, Practice } from '../candidate'
import { PromptLab } from '../quality'
import type { Evaluation, Session } from '../types'

function json(value: unknown, status = 200) {
  return new Response(JSON.stringify(value), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function show(path: string, component: ReactNode, practice = component) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/practice" element={practice} />
          <Route path="/practice/:sessionId" element={practice} />
          <Route path="*" element={component} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

function mockRequest(handler: (path: string, init?: RequestInit) => Response | Promise<Response>) {
  const mock = vi.fn((path: string, init?: RequestInit) => Promise.resolve(handler(path, init)))
  vi.stubGlobal('fetch', mock)
  return mock
}

const config = {
  demo_enabled: true,
  gemini_available: false,
  gemini_model: 'gemini-example',
}
const options = {
  roles: ['Software Engineer', 'Custom Role'],
  categories: ['Technical knowledge'],
  difficulties: ['Beginner', 'Intermediate'],
}
const overview = {
  sessions_completed: 0,
  average_score: null,
  skill_coverage: 0,
  skills: [],
  trend: [],
  recent_sessions: [],
  roadmap: { completed: 0, total: 0 },
  recommendation: null,
}
const evaluation: Evaluation = {
  overall_score: 62,
  dimensions: {
    reasoning: {
      score: 3,
      explanation: 'Explains how the key is used.',
      evidence: ['Use an idempotency key.'],
    },
  },
  evidence: ['Use an idempotency key.'],
  correct_concepts: ['idempotency key'],
  missing_concepts: ['stored result'],
  factual_mistakes: [],
  uncertainties: [],
  improvements: ['Describe how the result is stored.'],
  reference_answer: 'Record the key and the result together.',
  learning_topics: ['stored result'],
  injection_detected: false,
  prompt_version: 'v3',
  model_version: 'offline',
  rubric_version: 'rubric-1',
  provider: 'mock',
  latency_ms: 1,
  input_tokens: null,
  output_tokens: null,
  estimated_cost_usd: null,
}
const active: Session = {
  id: 's1',
  role: 'Software Engineer',
  category: 'Technical knowledge',
  difficulty: 'beginner',
  status: 'in_progress',
  provider: 'mock',
  score: null,
  length: 1,
  created_at: '2026-12-01',
  completed_at: null,
  questions: [
    {
      id: 'q1',
      position: 1,
      text: 'How would you make retries safe?',
      skills: ['API Reliability'],
      answer: null,
    },
  ],
}
const completed: Session = {
  ...active,
  status: 'completed',
  score: 62,
  completed_at: '2026-12-01',
  questions: [{ ...active.questions[0], answer: { text: 'Use an idempotency key.', evaluation } }],
}

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('candidate workspace', () => {
  it('shows a dashboard skeleton, then changes to explicitly labeled demo activity', async () => {
    mockRequest((path) =>
      json(
        path.includes('scope=demo')
          ? { ...overview, scope: 'demo', sessions_completed: 3, average_score: 72 }
          : { ...overview, scope: 'live' },
      ),
    )
    show('/overview', <OverviewPage />)
    expect(screen.getByRole('status', { name: 'Loading candidate dashboard' })).toBeInTheDocument()
    expect(await screen.findByText('No interview activity yet')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Synthetic demo' }))
    expect(await screen.findByText('Demonstration data')).toBeInTheDocument()
    expect(await screen.findByText('72 / 100')).toBeInTheDocument()
  })

  it('recovers from a dashboard error using the provided retry action', async () => {
    let attempts = 0
    mockRequest(() =>
      ++attempts === 1 ? json({ detail: 'Try again shortly.' }, 503) : json(overview),
    )
    show('/overview', <OverviewPage />)
    expect(
      await screen.findByText('No interview activity yet', {}, { timeout: 3_000 }),
    ).toBeInTheDocument()
    expect(attempts).toBe(2)
  })

  it('shows a safe request error and retries after user action', async () => {
    let attempts = 0
    mockRequest(() =>
      ++attempts === 1 ? json({ detail: 'Workspace temporarily locked.' }, 403) : json(overview),
    )
    show('/overview', <OverviewPage />)
    expect(await screen.findByRole('alert')).toHaveTextContent('Workspace temporarily locked.')
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByText('No interview activity yet')).toBeInTheDocument()
  })

  it('validates a custom role before creating a session', async () => {
    const request = mockRequest((path) =>
      json(path.endsWith('/options') ? options : path.endsWith('/config') ? config : []),
    )
    show('/practice', <Practice />)
    await userEvent.selectOptions(await screen.findByLabelText('Target role'), 'Custom Role')
    await userEvent.click(screen.getByRole('button', { name: 'Start interview' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Enter a custom role')
    expect(request.mock.calls.find(([, init]) => init?.method === 'POST')).toBeUndefined()
  })

  it('starts an interview, rejects an empty answer, and shows completed evaluation state', async () => {
    let session = active
    const request = mockRequest((path, init) => {
      if (path.endsWith('/options')) return json(options)
      if (path.endsWith('/config')) return json(config)
      if (path.endsWith('/answers')) {
        session = completed
        return json(completed)
      }
      if (path.endsWith('/sessions/s1')) return json(session)
      if (path.endsWith('/sessions') && init?.method === 'POST') return json(active, 201)
      return json([])
    })
    show('/practice', <Practice />)
    await userEvent.selectOptions(await screen.findByLabelText('Question count'), '1')
    await userEvent.click(screen.getByRole('button', { name: 'Start interview' }))
    expect(await screen.findByText(active.questions[0].text)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Evaluate answer' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Write an answer')
    await userEvent.type(screen.getByLabelText(/Your answer/), 'Use an idempotency key.')
    await userEvent.click(screen.getByRole('button', { name: 'Evaluate answer' }))
    expect(await screen.findByRole('heading', { name: 'Session complete' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Review evaluations' })).toHaveAttribute(
      'href',
      '/evaluations?session=s1',
    )
    const answer = request.mock.calls.find(([path]) => path.endsWith('/answers'))?.[1]?.body
    expect(JSON.parse(String(answer))).toEqual({
      question_id: 'q1',
      answer: 'Use an idempotency key.',
    })
  })

  it('displays evidence, rubric scores, and missing concepts from the evaluation', async () => {
    mockRequest((path) =>
      path.endsWith('/view') ? new Response(null, { status: 204 }) : json([completed]),
    )
    show('/evaluations?session=s1', <Evaluations />)
    expect(await screen.findByRole('heading', { name: 'Quoted evidence' })).toBeInTheDocument()
    expect(screen.getAllByText('stored result', { selector: 'li' })).toHaveLength(2)
    await userEvent.click(screen.getByText('Reasoning', { selector: 'summary span' }))
    expect(screen.getByText('Explains how the key is used.')).toBeVisible()
  })

  it('prefills the previous custom role when practicing an evaluated topic again', async () => {
    const role = 'Developer Advocate'
    const next = { ...active, id: 'next', role }
    const request = mockRequest((path, init) => {
      if (path.endsWith('/view')) return new Response(null, { status: 204 })
      if (path.endsWith('/options')) return json(options)
      if (path.endsWith('/config')) return json(config)
      if (path.endsWith('/sessions/next')) return json(next)
      if (init?.method === 'POST') return json(next, 201)
      return json([{ ...completed, role }])
    })

    show('/evaluations?session=s1', <Evaluations />, <Practice />)
    await userEvent.click(await screen.findByRole('link', { name: 'Practice this topic again' }))
    expect(await screen.findByLabelText('Target role')).toHaveValue('Custom Role')
    expect(screen.getByLabelText('Custom role')).toHaveValue(role)
    expect(screen.getByLabelText('Difficulty')).toHaveValue('Beginner')
    await userEvent.click(screen.getByRole('button', { name: 'Start interview' }))

    expect(await screen.findByText(next.questions[0].text)).toBeInTheDocument()
    const body = request.mock.calls.find(
      ([path, init]) => path.endsWith('/sessions') && init?.method === 'POST',
    )?.[1]?.body
    expect(JSON.parse(String(body))).toMatchObject({
      role,
      category: next.category,
      difficulty: 'Beginner',
    })
  })

  it('generates tasks and marks a learning task complete', async () => {
    const task = {
      id: 't1',
      title: 'Practice idempotency',
      topic: 'Reliability',
      activity: 'Design retries.',
      minutes: 20,
      checkpoint: 'Review tomorrow.',
      assessment: 'Retry the session.',
      source_session_id: 's1',
      source_question_id: 'q1',
      completed: false,
    }
    let tasks: (typeof task)[] = []
    const request = mockRequest((_, init) => {
      if (init?.method === 'POST') tasks = [task]
      if (init?.method === 'PATCH') tasks = [{ ...task, completed: true }]
      return json(tasks)
    })
    show('/learning', <LearningRoadmap />)
    await userEvent.click(screen.getByRole('button', { name: 'Generate roadmap' }))
    expect(await screen.findByRole('heading', { name: 'Practice idempotency' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('checkbox', { name: 'Task complete' }))
    expect(
      await screen.findByRole('checkbox', { name: 'Task complete', checked: true }),
    ).toBeInTheDocument()
    expect(
      request.mock.calls.some(([path, init]) => path.endsWith('/t1') && init?.method === 'PATCH'),
    ).toBe(true)
  })
})

describe('prompt lab', () => {
  it('sends identical ad hoc input to the selected versions and presents returned metrics', async () => {
    const prompts = [
      {
        id: 'v1',
        name: 'Baseline',
        instructions: 'Use a rubric to score this answer.',
        parent_id: null,
        created_at: null,
      },
      {
        id: 'v3',
        name: 'Evidence grounded',
        instructions: 'Score the answer and quote evidence.',
        parent_id: 'v1',
        created_at: null,
      },
    ]
    const run = {
      id: 'r1',
      provider: 'mock',
      model: 'offline',
      notes: '',
      created_at: '2026-12-01',
      config: {
        split: null,
        label_status: 'unlabeled',
        repeats: 1,
        attempts: 2,
        case_ids: [],
        prompts,
      },
      findings: ['Both versions returned a structured evaluation.'],
      metric_definitions: { average_latency_ms: 'Average request time.' },
      comparisons: prompts.map((prompt) => ({
        prompt_id: prompt.id,
        metrics: { average_latency_ms: 1 },
        categories: {},
        rows: [],
      })),
    }
    let saved = false
    const request = mockRequest((path) => {
      if (path.endsWith('/prompts'))
        return json({
          active_id: 'v3',
          prompts,
          gemini_configured: false,
          gemini_default_model: '',
          rubric_version: 'r1',
        })
      if (path.includes('/cases?')) return json({ cases: [] })
      if (path.endsWith('/compare')) {
        saved = true
        return json(run)
      }
      if (path.endsWith('/runs')) return json({ runs: saved ? [run] : [] })
      return json(run)
    })
    show('/prompts', <PromptLab />)
    await userEvent.type(
      await screen.findByLabelText('Interview question'),
      'How would you test retries?',
    )
    await userEvent.type(screen.getByLabelText('Candidate answer'), 'Use an idempotency key.')
    await userEvent.click(screen.getByRole('button', { name: 'Run comparison' }))
    await waitFor(() => expect(saved).toBe(true), { timeout: 3_000 })
    const input = request.mock.calls.find(([path]) => path.endsWith('/compare'))?.[1]?.body
    expect(JSON.parse(String(input))).toMatchObject({
      prompt_ids: ['v1', 'v3'],
      question: 'How would you test retries?',
      answer: 'Use an idempotency key.',
    })
    expect(
      await screen.findByRole('heading', { name: 'Run results' }, { timeout: 3_000 }),
    ).toBeInTheDocument()
    expect(
      within(screen.getByRole('table')).getByRole('columnheader', { name: 'Baseline' }),
    ).toBeInTheDocument()
  }, 12_000)
})
