import type { Provider, Scope } from './api'

export type Dimension = { score: number; explanation: string; evidence: string[] }
export type Evaluation = {
  overall_score: number
  dimensions: Record<string, Dimension>
  evidence: string[]
  correct_concepts: string[]
  missing_concepts: string[]
  factual_mistakes: string[]
  uncertainties: string[]
  improvements: string[]
  reference_answer: string
  learning_topics: string[]
  injection_detected: boolean
  prompt_version: string
  model_version: string
  rubric_version: string
  provider: Provider
  latency_ms: number
  input_tokens: number | null
  output_tokens: number | null
  estimated_cost_usd: number | null
}
export type Question = {
  id: string
  text: string
  skills: string[]
  position: number
  answer: { text: string; evaluation: Evaluation | null } | null
}
export type Session = {
  id: string
  role: string
  category: string
  difficulty: string
  status: 'active' | 'in_progress' | 'completed' | 'abandoned'
  provider: Provider
  length: number
  created_at: string
  completed_at: string | null
  questions: Question[]
  score: number | null
}
export type Skill = {
  name: string
  score: number | null
  observations: number
  evidence: { session_id: string; question_id: string; quote: string }[]
  history: { date: string; score: number }[]
}
export type Overview = {
  scope?: Scope
  sessions_completed: number
  average_score: number | null
  skill_coverage: number
  skills: Skill[]
  trend: { date: string; score: number }[]
  recent_sessions: Session[]
  roadmap: { completed: number; total: number }
  recommendation: { role: string; category: string; difficulty: string; skill: string } | null
}
export type Task = {
  id: string
  title: string
  topic: string
  activity: string
  minutes: number
  checkpoint: string
  assessment: string
  source_session_id: string
  source_question_id: string
  completed: boolean
}
export type Options = { roles: string[]; categories: string[]; difficulties: string[] }
