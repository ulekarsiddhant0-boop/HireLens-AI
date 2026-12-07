import {
  AudioLines,
  BarChart3,
  ChartNoAxesCombined,
  FileText,
  FlaskConical,
  FlaskRound,
  Gauge,
  Layers3,
  LayoutDashboard,
  MessageSquareText,
  Route,
  ScanLine,
  Settings2,
  Target,
  UsersRound,
} from 'lucide-react'

export const candidateLinks = [
  { to: '/overview', name: 'Overview', icon: LayoutDashboard },
  { to: '/practice', name: 'Practice Interview', icon: AudioLines },
  { to: '/evaluations', name: 'Answer Evaluation', icon: ScanLine },
  { to: '/skills', name: 'Skill Intelligence', icon: Target },
  { to: '/learning', name: 'Learning Roadmap', icon: Route },
  { to: '/progress', name: 'Progress Analytics', icon: ChartNoAxesCombined },
]

export const studioLinks = [
  { to: '/prompts', name: 'Prompt Lab', icon: FlaskConical },
  { to: '/benchmarks', name: 'AI Evaluation Center', icon: Gauge },
  { to: '/experiments', name: 'Experiments', icon: FlaskRound },
  { to: '/analytics', name: 'Product Analytics', icon: BarChart3 },
  { to: '/research', name: 'User Research', icon: UsersRound },
  { to: '/roadmap', name: 'Product Roadmap', icon: Layers3 },
  { to: '/feedback', name: 'Feedback Intelligence', icon: MessageSquareText },
  { to: '/reports', name: 'Product Reports', icon: FileText },
]

export const settingsLink = { to: '/settings', name: 'Settings', icon: Settings2 }
export type Workspace = 'candidate' | 'studio'
