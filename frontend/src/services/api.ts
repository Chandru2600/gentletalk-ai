import type {
  ApiErrorShape,
  FeedbackResponse,
  HealthResponse,
  ModeType,
  ScenarioInfo,
  StartSessionResponse,
  TurnResponse,
} from '../types'

const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') ?? ''

export class GentleTalkApiError extends Error {
  code: string
  status: number
  retryable: boolean
  demoAvailable: boolean

  constructor(status: number, detail: Partial<ApiErrorShape>) {
    super(detail.message || 'Unable to connect to the GentleTalk server.')
    this.name = 'GentleTalkApiError'
    this.status = status
    this.code = detail.error_code || 'network_error'
    this.retryable = detail.retryable ?? true
    this.demoAvailable = detail.demo_available ?? false
  }
}

async function requestJson<T>(
  path: string,
  options: RequestInit = {},
  timeoutMs = 20000,
): Promise<T> {
  const controller = new AbortController()
  const timer = window.setTimeout(() => controller.abort(), timeoutMs)

  try {
    const res = await fetch(`${API_BASE}${path}`, {
      ...options,
      signal: options.signal ?? controller.signal,
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {}),
      },
    })

    if (!res.ok) {
      let detail: Partial<ApiErrorShape> = {}
      try {
        const body = await res.json()
        detail = body.detail || body
      } catch {
        detail = { message: `Request failed (${res.status}).` }
      }
      throw new GentleTalkApiError(res.status, detail)
    }
    return (await res.json()) as T
  } catch (err) {
    if (err instanceof GentleTalkApiError) throw err
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new GentleTalkApiError(504, {
        error_code: 'client_timeout',
        message: 'The request timed out. Please check your connection and try again.',
        retryable: true,
        demo_available: true,
      })
    }
    throw new GentleTalkApiError(0, {
      error_code: 'network_error',
      message: 'Could not reach the GentleTalk backend. Make sure the FastAPI server is running on port 8000.',
      retryable: true,
      demo_available: false,
    })
  } finally {
    window.clearTimeout(timer)
  }
}

export const api = {
  health(): Promise<HealthResponse> {
    return requestJson<HealthResponse>('/api/health', { method: 'GET' }, 8000)
  },

  scenarios(): Promise<ScenarioInfo[]> {
    return requestJson<ScenarioInfo[]>('/api/scenarios', { method: 'GET' }, 8000)
  },

  startSession(scenarioId: string, mode?: ModeType): Promise<StartSessionResponse> {
    return requestJson<StartSessionResponse>(
      '/api/session/start',
      {
        method: 'POST',
        body: JSON.stringify({ scenario_id: scenarioId, mode }),
      },
      12000,
    )
  },

  sendTurn(
    sessionId: string,
    message: string,
    requestId: string,
    mode?: ModeType,
    signal?: AbortSignal,
  ): Promise<TurnResponse> {
    return requestJson<TurnResponse>(
      '/api/session/turn',
      {
        method: 'POST',
        signal,
        body: JSON.stringify({
          session_id: sessionId,
          message,
          request_id: requestId,
          mode,
        }),
      },
      22000,
    )
  },

  resumeAfterSafety(sessionId: string): Promise<{ session_id: string; state: string }> {
    return requestJson('/api/session/resume', {
      method: 'POST',
      body: JSON.stringify({ session_id: sessionId }),
    })
  },

  endSession(sessionId: string, durationSeconds: number): Promise<FeedbackResponse> {
    return requestJson<FeedbackResponse>(
      '/api/session/end',
      {
        method: 'POST',
        body: JSON.stringify({ session_id: sessionId, duration_seconds: durationSeconds }),
      },
      25000,
    )
  },

  resetSession(sessionId: string): Promise<{ cleared: boolean }> {
    return requestJson('/api/session/reset', {
      method: 'POST',
      body: JSON.stringify({ session_id: sessionId }),
    })
  },
}
