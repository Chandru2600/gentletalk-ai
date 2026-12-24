import { motion } from 'framer-motion'
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Mic,
  MicOff,
  ShieldCheck,
  AlertCircle,
  Loader2,
} from 'lucide-react'
import { GentleTalkLogo } from '../components/GentleTalkLogo'
import margaretPortrait from '../assets/margaret-portrait.jpg'
import type { HealthResponse, ModeType, ScenarioInfo } from '../types'
import type { MicCheckStatus } from '../hooks/useSpeechPipeline'

interface IntroScreenProps {
  health: HealthResponse | null
  healthError: string | null
  scenarios: ScenarioInfo[]
  selectedScenarioId: string
  onSelectScenario: (id: string) => void
  selectedMode: ModeType
  onSelectMode: (mode: ModeType) => void
  micCheck: MicCheckStatus
  onCheckMic: () => void
  sttSupported: boolean
  onStart: () => void
  isStarting: boolean
  startError: string | null
}

const LEARNING_OBJECTIVES = [
  'Build trust through communication.',
  'Understand personal preferences.',
  'Seek consent before providing care.',
  'Maintain dignity and independence.',
]

export function IntroScreen({
  health,
  healthError,
  scenarios,
  selectedScenarioId,
  onSelectScenario,
  selectedMode,
  onSelectMode,
  micCheck,
  onCheckMic,
  sttSupported,
  onStart,
  isStarting,
  startError,
}: IntroScreenProps) {
  const liveAvailable = Boolean(health?.live_ai_configured)

  return (
    <div className="min-h-screen bg-[#FAF8F4] flex flex-col">
      {/* Top Bar */}
      <header className="w-full max-w-6xl mx-auto px-5 sm:px-8 pt-6 pb-4 flex items-center justify-between gap-4">
        <GentleTalkLogo size="md" showTagline />
        <div className="flex items-center gap-2">
          {health && (
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium border whitespace-nowrap shrink-0 ${
                selectedMode === 'live' && liveAvailable
                  ? 'border-[#C4D5C8] bg-[#EAF0EB] text-[#223D31]'
                  : 'border-[#E2CCB9] bg-[#F6EDE6] text-[#7D4D2B]'
              }`}
              title={
                selectedMode === 'live' && liveAvailable
                  ? `Using live Gemini model: ${health.active_model}`
                  : 'Using clearly labelled local rule-based fallback (no live API key required)'
              }
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  selectedMode === 'live' && liveAvailable ? 'bg-[#426E50]' : 'bg-[#A86C43]'
                }`}
              />
              {selectedMode === 'live' && liveAvailable ? 'Live AI Mode' : 'Local Demo Mode'}
            </span>
          )}
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-5 sm:px-8 py-6 sm:py-10 lg:py-12 flex items-center">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Left Copy Column */}
          <motion.section
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: 'easeOut' }}
            className="lg:col-span-7 space-y-6 order-2 lg:order-1"
          >
            <div className="space-y-3">
              <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-[#4E6B57]">
                AI Communication Simulation
              </p>
              <h1 className="font-editorial text-[42px] sm:text-[54px] lg:text-[60px] font-medium tracking-[-0.025em] leading-[1.06] text-[#223D31]">
                Meet Margaret.
              </h1>
              <p className="text-[16px] sm:text-[17.5px] leading-[1.65] text-[#434B46] max-w-xl">
                Margaret is an 82-year-old resident who is feeling reluctant about having a
                shower this morning. Your role is to understand her concerns, respect her
                choices and help her feel comfortable.
              </p>
            </div>

            {/* Learning objectives */}
            <div className="rounded-2xl border border-[#DFD9CD] bg-[#FFFFFF] p-5 shadow-card">
              <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#565F59] mb-3">
                What you&apos;ll practise
              </p>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {LEARNING_OBJECTIVES.map((obj) => (
                  <li key={obj} className="flex items-start gap-2.5 text-sm text-[#2F3632]">
                    <CheckCircle2
                      className="h-4 w-4 shrink-0 mt-0.5 text-[#5C7C66]"
                      aria-hidden="true"
                    />
                    <span>{obj}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Controls Row: Mic check + optional reproducible variation */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-3">
              <button
                type="button"
                onClick={onCheckMic}
                disabled={micCheck === 'checking'}
                className={`inline-flex items-center justify-center gap-2 rounded-full border px-4 py-2.5 text-xs font-medium transition-colors ${
                  micCheck === 'ready'
                    ? 'border-[#B9CEC0] bg-[#EAF0EB] text-[#223D31]'
                    : micCheck === 'denied' || micCheck === 'unavailable'
                      ? 'border-[#E0C4B2] bg-[#F8EFEA] text-[#7D4D2B]'
                      : 'border-[#DFD9CD] bg-white text-[#2F3632] hover:bg-[#F1ECE3]'
                }`}
              >
                {micCheck === 'checking' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : micCheck === 'ready' ? (
                  <CheckCircle2 className="h-3.5 w-3.5 text-[#426E50]" aria-hidden="true" />
                ) : micCheck === 'denied' || micCheck === 'unavailable' ? (
                  <MicOff className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Mic className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {micCheck === 'checking'
                  ? 'Checking microphone…'
                  : micCheck === 'ready'
                    ? 'Microphone ready'
                    : micCheck === 'denied'
                      ? 'Mic blocked — text fallback available'
                      : micCheck === 'unavailable'
                        ? 'Speech input unavailable — use Chrome or text'
                        : 'Check microphone'}
              </button>

              {scenarios.length > 0 && (
                <div className="inline-flex items-center gap-2">
                  <label
                    htmlFor="scenario-select"
                    className="text-xs font-medium text-[#565F59] shrink-0"
                  >
                    Scenario:
                  </label>
                  <select
                    id="scenario-select"
                    value={selectedScenarioId}
                    onChange={(e) => onSelectScenario(e.target.value)}
                    className="rounded-full border border-[#DFD9CD] bg-white px-3.5 py-2 text-xs font-medium text-[#2F3632]"
                  >
                    {scenarios.map((sc) => (
                      <option key={sc.id} value={sc.id}>
                        {sc.label}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {liveAvailable && health?.demo_mode_allowed && (
                <button
                  type="button"
                  onClick={() => onSelectMode(selectedMode === 'live' ? 'demo' : 'live')}
                  className="text-xs font-medium text-[#565F59] underline underline-offset-4 hover:text-[#223D31] self-start sm:self-center"
                >
                  Switch to {selectedMode === 'live' ? 'Local Demo' : 'Live AI'}
                </button>
              )}
            </div>

            {/* Start CTA */}
            <div className="flex flex-wrap items-center gap-4 pt-1">
              <button
                type="button"
                onClick={onStart}
                disabled={isStarting}
                className="inline-flex items-center justify-center gap-2.5 rounded-full bg-[#223D31] px-7 py-3.5 text-[15px] font-medium text-[#FAF8F4] shadow-calm hover:bg-[#1A3026] transition-colors disabled:opacity-60"
              >
                {isStarting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    Preparing session…
                  </>
                ) : (
                  <>
                    Start Practice
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </>
                )}
              </button>

              <span className="inline-flex items-center gap-1.5 text-sm text-[#565F59]">
                <Clock className="h-4 w-4 text-[#5C7C66]" aria-hidden="true" />
                Approx. 3–5 minutes
              </span>
            </div>

            {/* Error states */}
            {(startError || healthError) && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-2xl border border-[#DFC0B0] bg-[#FDF6F2] p-3.5 text-xs text-[#7B3820]"
              >
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                <p className="leading-relaxed">{startError || healthError}</p>
              </div>
            )}

            {/* Privacy & Simulation Notice */}
            <div className="pt-2 space-y-2 border-t border-[#E6DFD3]">
              <p className="flex items-start gap-2 text-xs leading-relaxed text-[#565F59]">
                <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5 text-[#5C7C66]" aria-hidden="true" />
                <span>
                  This is a fictional training simulation. You may pause or end the session at
                  any time. Do not enter real student or resident information.
                </span>
              </p>
              <p className="pl-6 text-[11.5px] leading-relaxed text-[#6B746E]">
                <strong>Speech &amp; privacy note:</strong> When enabled in Chrome, browser speech
                recognition may send audio to your browser vendor&apos;s speech service. No audio
                recordings are saved by GentleTalk, and conversations exist only temporarily in
                memory for the active session.{' '}
                {selectedMode === 'live' && liveAvailable
                  ? 'In Live AI Mode, text transcripts are sent securely via the backend to the Google Gemini API to generate responses and feedback.'
                  : 'In Local Demo Mode, text stays on your local server using a rule-based fallback (configure GEMINI_API_KEY in backend/.env for Live AI Mode).'}
                {!sttSupported &&
                  ' Note: Your current browser does not expose Web Speech recognition — Chrome desktop is recommended, or you can use the typed fallback.'}
              </p>
            </div>
          </motion.section>

          {/* Right Portrait Column */}
          <motion.aside
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5, ease: 'easeOut', delay: 0.08 }}
            className="lg:col-span-5 flex justify-center order-1 lg:order-2"
          >
            <div className="w-full max-w-[360px] sm:max-w-[400px] rounded-[28px] bg-[#F1ECE3] p-4 sm:p-5 border border-[#E5DEC9]/80 shadow-calm">
              <div className="overflow-hidden rounded-[20px] bg-[#E6DFD3] aspect-square">
                <img
                  src={margaretPortrait}
                  alt="Original fictional portrait illustration of Margaret, an 82-year-old woman in a soft sage cardigan by morning window light."
                  className="h-full w-full object-cover object-center"
                />
              </div>
              <div className="pt-4 pb-1 px-1 flex items-center justify-between gap-2">
                <div>
                  <p className="font-editorial text-lg font-medium text-[#223D31] leading-tight">
                    Margaret
                  </p>
                  <p className="text-xs text-[#565F59]">Age 82 · Morning care scenario</p>
                </div>
                <span className="rounded-full bg-[#FAF8F4] border border-[#DFD9CD] px-2.5 py-1 text-[11px] font-medium text-[#565F59]">
                  Fictional
                </span>
              </div>
            </div>
          </motion.aside>
        </div>
      </main>
    </div>
  )
}
