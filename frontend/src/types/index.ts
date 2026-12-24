export type ModeType = 'live' | 'demo'

export type VoiceState =
  | 'IDLE'
  | 'LISTENING'
  | 'PROCESSING'
  | 'SPEAKING'
  | 'PAUSED'
  | 'SAFETY_PAUSED'
  | 'ENDED'
  | 'ERROR'

export type ScreenName = 'intro' | 'session' | 'feedback'

export type RatingType =
  | 'Demonstrated well'
  | 'Developing'
  | 'Needs attention'
  | 'Insufficient evidence'

export interface HealthResponse {
  status: string
  app: string
  version: string
  live_ai_configured: boolean
  demo_mode_allowed: boolean
  active_model: string
  default_mode: ModeType
  active_sessions: number
}

export interface ScenarioInfo {
  id: string
  label: string
  description: string
}

export interface StartSessionResponse {
  session_id: string
  mode: ModeType
  model_name: string
  scenario_id: string
  opening_message: string
  voice_role: 'margaret' | 'support_assistant'
  timestamp: string
  disclaimer: string
}

export interface SafetyInfo {
  paused: boolean
  level: 'none' | 'ambiguous' | 'personal_distress' | 'immediate_danger'
  action: 'continue' | 'clarify' | 'pause_for_support' | 'urgent_support'
  support_heading?: string | null
  guidance?: string | null
  urgent: boolean
  trainer_note?: string | null
}

export interface TokenUsage {
  input_tokens: number
  output_tokens: number
  thinking_tokens: number
  total_tokens: number
}

export interface TurnResponse {
  session_id: string
  request_id?: string | null
  mode: ModeType
  reply: string
  voice_role: 'margaret' | 'support_assistant'
  state: 'active' | 'clarifying' | 'safety_paused' | 'urgent_support' | 'ended'
  turn_count: number
  safety: SafetyInfo
  latency_ms: number
  timestamp: string
  usage?: TokenUsage | null
}

export interface FeedbackCriterion {
  category: 'Communication' | 'Consent' | 'Dignity'
  rating: RatingType
  feedback: string
  evidence_quote?: string | null
}

export interface FeedbackResponse {
  session_id: string
  mode: ModeType
  outcome_type: 'evaluated' | 'insufficient_evidence' | 'safety_paused_support'
  duration_seconds: number
  student_turns: number
  overall_summary: string
  criteria: FeedbackCriterion[]
  strength: string
  improvement: string
  suggested_phrase: string
  respectful_refusal_note?: string | null
  usage?: TokenUsage | null
  session_usage_totals: TokenUsage
}

export interface TranscriptEntry {
  id: string
  role: 'margaret' | 'student' | 'support'
  text: string
  timestamp: string
}

export interface ApiErrorShape {
  error_code: string
  message: string
  retryable: boolean
  demo_available: boolean
}
