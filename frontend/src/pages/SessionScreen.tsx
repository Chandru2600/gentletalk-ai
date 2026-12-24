import { FormEvent, useEffect, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  AlertCircle,
  LogOut,
  Mic,
  MicOff,
  PanelRightClose,
  PanelRightOpen,
  Pause,
  Play,
  RotateCcw,
  Send,
  Settings2,
  Volume2,
  VolumeX,
  RefreshCw,
} from 'lucide-react'
import { GentleTalkLogo } from '../components/GentleTalkLogo'
import { VoiceWaveform } from '../components/VoiceWaveform'
import { VoiceSettingsPopover } from '../components/VoiceSettingsPopover'
import { SafetySupportBanner } from '../components/SafetySupportBanner'
import margaretPortrait from '../assets/margaret-portrait.jpg'
import { formatDuration } from '../utils/format'
import type { ModeType, SafetyInfo, TranscriptEntry, VoiceState } from '../types'

interface SessionScreenProps {
  voiceState: VoiceState
  mode: ModeType
  elapsedSeconds: number
  transcript: TranscriptEntry[]
  interimTranscript: string
  muted: boolean
  onToggleMute: () => void
  onMicAction: () => void
  onRepeatLast: () => void
  onTogglePause: () => void
  onEndSession: () => void
  onSendText: (text: string) => void
  onRetryLastError: () => void
  onSwitchToDemo: () => void
  onResumeSafety: () => void
  safetyInfo: SafetyInfo | null
  errorMessage: string | null
  errorDemoAvailable: boolean
  isEnding: boolean
  canRepeat: boolean
  // Voice settings props
  voices: SpeechSynthesisVoice[]
  selectedVoiceURI: string
  onSelectVoice: (uri: string) => void
  speechRate: number
  onChangeRate: (rate: number) => void
  handsFree: boolean
  onToggleHandsFree: (val: boolean) => void
  onPreviewVoice: () => void
  sttSupported: boolean
  ttsSupported: boolean
}

const STATE_META: Record<VoiceState, { label: string; dot: string; bg: string; text: string }> = {
  IDLE: { label: 'Ready', dot: 'bg-[#5C7C66]', bg: 'bg-[#EAF0EB]', text: 'text-[#223D31]' },
  LISTENING: { label: 'Listening', dot: 'bg-[#426E50] animate-pulse', bg: 'bg-[#E2EDE5]', text: 'text-[#1F3A2C]' },
  PROCESSING: { label: 'Processing', dot: 'bg-[#A86C43] animate-pulse', bg: 'bg-[#F6EDE6]', text: 'text-[#7D4D2B]' },
  SPEAKING: { label: 'Margaret is speaking', dot: 'bg-[#223D31] animate-pulse', bg: 'bg-[#E3EBE5]', text: 'text-[#223D31]' },
  PAUSED: { label: 'Paused', dot: 'bg-[#868E88]', bg: 'bg-[#EFECE6]', text: 'text-[#4D554F]' },
  SAFETY_PAUSED: { label: 'Paused — Support', dot: 'bg-[#8F3F24]', bg: 'bg-[#F6EAE4]', text: 'text-[#7A351E]' },
  ENDED: { label: 'Session ended', dot: 'bg-[#6B746E]', bg: 'bg-[#EFECE6]', text: 'text-[#4D554F]' },
  ERROR: { label: 'Needs attention', dot: 'bg-[#A8482B]', bg: 'bg-[#FDF0EB]', text: 'text-[#7B3820]' },
}

export function SessionScreen({
  voiceState,
  mode,
  elapsedSeconds,
  transcript,
  interimTranscript,
  muted,
  onToggleMute,
  onMicAction,
  onRepeatLast,
  onTogglePause,
  onEndSession,
  onSendText,
  onRetryLastError,
  onSwitchToDemo,
  onResumeSafety,
  safetyInfo,
  errorMessage,
  errorDemoAvailable,
  isEnding,
  canRepeat,
  voices,
  selectedVoiceURI,
  onSelectVoice,
  speechRate,
  onChangeRate,
  handsFree,
  onToggleHandsFree,
  onPreviewVoice,
  sttSupported,
  ttsSupported,
}: SessionScreenProps) {
  const [transcriptOpen, setTranscriptOpen] = useState(true)
  const [largeText, setLargeText] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [typedText, setTypedText] = useState('')
  const scrollEndRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [transcript.length, interimTranscript])

  const isSafetyPaused = voiceState === 'SAFETY_PAUSED'
  const isPaused = voiceState === 'PAUSED'
  const isListening = voiceState === 'LISTENING'
  const isProcessing = voiceState === 'PROCESSING'
  const isSpeaking = voiceState === 'SPEAKING'
  const controlsDisabled = isSafetyPaused || isEnding || voiceState === 'ENDED'

  const meta = STATE_META[voiceState]

  const handleTextSubmit = (e: FormEvent) => {
    e.preventDefault()
    const clean = typedText.trim()
    if (!clean || isProcessing || controlsDisabled) return
    setTypedText('')
    onSendText(clean)
  }

  return (
    <div className="min-h-screen bg-[#FAF8F4] flex flex-col">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-[#E7E1D6] bg-[#FAF8F4]/95 backdrop-blur-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <GentleTalkLogo size="sm" />
            <span className="hidden sm:inline-block h-4 w-px bg-[#DFD9CD]" aria-hidden="true" />
            <span className="hidden sm:inline text-xs font-medium text-[#565F59] truncate">
              Practice session
            </span>
            <span
              className={`hidden md:inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium border ${
                mode === 'live'
                  ? 'border-[#C4D5C8] bg-[#EAF0EB] text-[#223D31]'
                  : 'border-[#E2CCB9] bg-[#F6EDE6] text-[#7D4D2B]'
              }`}
            >
              {mode === 'live' ? 'Live AI' : 'Local Demo'}
            </span>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <span
              aria-label={`Session duration ${formatDuration(elapsedSeconds)}`}
              className="rounded-full bg-[#F1ECE3] px-3 py-1 text-xs font-semibold tabular-nums text-[#223D31]"
            >
              {formatDuration(elapsedSeconds)}
            </span>

            <div className="relative">
              <button
                type="button"
                onClick={() => setSettingsOpen((v) => !v)}
                aria-label="Open voice settings"
                aria-expanded={settingsOpen}
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#DFD9CD] bg-white text-[#2F3632] hover:bg-[#F1ECE3] transition-colors"
              >
                <Settings2 className="h-4 w-4" aria-hidden="true" />
              </button>
              <VoiceSettingsPopover
                open={settingsOpen}
                onClose={() => setSettingsOpen(false)}
                voices={voices}
                selectedVoiceURI={selectedVoiceURI}
                onSelectVoice={onSelectVoice}
                speechRate={speechRate}
                onChangeRate={onChangeRate}
                handsFree={handsFree}
                onToggleHandsFree={onToggleHandsFree}
                onPreviewVoice={onPreviewVoice}
                sttSupported={sttSupported}
                ttsSupported={ttsSupported}
              />
            </div>

            <button
              type="button"
              onClick={onEndSession}
              disabled={isEnding}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#223D31]/25 bg-white px-3.5 py-1.5 text-xs font-semibold text-[#223D31] hover:bg-[#223D31] hover:text-[#FAF8F4] transition-colors disabled:opacity-50"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isEnding ? 'Finishing…' : 'End Session'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-8">
        {/* Mobile mode badge */}
        <div className="mb-4 flex items-center justify-between md:hidden">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium border ${
              mode === 'live'
                ? 'border-[#C4D5C8] bg-[#EAF0EB] text-[#223D31]'
                : 'border-[#E2CCB9] bg-[#F6EDE6] text-[#7D4D2B]'
            }`}
          >
            {mode === 'live' ? 'Live AI Mode' : 'Local Demo Mode'}
          </span>
          <button
            type="button"
            onClick={() => setTranscriptOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#4E6B57]"
          >
            {transcriptOpen ? (
              <>
                <PanelRightClose className="h-3.5 w-3.5" /> Hide transcript
              </>
            ) : (
              <>
                <PanelRightOpen className="h-3.5 w-3.5" /> Show transcript
              </>
            )}
          </button>
        </div>

        <div
          className={`grid grid-cols-1 gap-6 items-stretch ${
            transcriptOpen ? 'lg:grid-cols-12' : 'lg:grid-cols-1 max-w-2xl mx-auto'
          }`}
        >
          {/* Voice Stage (Center / Left) */}
          <section
            aria-label="Voice conversation stage"
            className={`${
              transcriptOpen ? 'lg:col-span-7' : 'lg:col-span-1'
            } flex flex-col justify-center`}
          >
            <AnimatePresence mode="wait">
              {isSafetyPaused && safetyInfo ? (
                <motion.div
                  key="safety-panel"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.25 }}
                >
                  <SafetySupportBanner
                    safety={safetyInfo}
                    onEndSession={onEndSession}
                    onResume={safetyInfo.urgent ? undefined : onResumeSafety}
                  />
                </motion.div>
              ) : (
                <motion.div
                  key="margaret-stage"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="rounded-[30px] border border-[#E5DEC9] bg-white px-6 py-8 sm:px-10 sm:py-10 shadow-calm flex flex-col items-center text-center"
                >
                  {/* Status Pill */}
                  <div
                    role="status"
                    aria-live="polite"
                    className={`inline-flex items-center gap-2 rounded-full px-3.5 py-1 text-xs font-medium mb-6 ${meta.bg} ${meta.text}`}
                  >
                    <span className={`h-2 w-2 rounded-full ${meta.dot}`} aria-hidden="true" />
                    {isSpeaking && safetyInfo?.action === 'clarify' ? 'Training Assistant' : meta.label}
                  </div>

                  {/* Portrait with subtle organic speaking/listening ring */}
                  <div className="relative flex items-center justify-center mb-5">
                    {(isListening || isSpeaking) && (
                      <span
                        aria-hidden="true"
                        className={`absolute inset-[-12px] rounded-full animate-gentle-pulse ${
                          isSpeaking ? 'bg-[#223D31]/18' : 'bg-[#5C7C66]/24'
                        }`}
                      />
                    )}
                    <div
                      className={`relative h-44 w-44 sm:h-52 sm:w-52 rounded-full p-2 transition-colors duration-300 ${
                        isSpeaking
                          ? 'bg-[#D7E4DA] ring-2 ring-[#223D31]/45'
                          : isListening
                            ? 'bg-[#DCE8DF] ring-2 ring-[#5C7C66]/55'
                            : 'bg-[#F1ECE3] ring-1 ring-[#DFD9CD]'
                      }`}
                    >
                      <img
                        src={margaretPortrait}
                        alt="Margaret, age 82"
                        className={`h-full w-full rounded-full object-cover transition-opacity duration-300 ${
                          isPaused ? 'opacity-65 grayscale-[20%]' : 'opacity-100'
                        }`}
                      />
                    </div>
                  </div>

                  <h1 className="font-editorial text-3xl font-medium text-[#223D31] leading-tight">
                    Margaret
                  </h1>
                  <p className="mt-0.5 text-sm text-[#565F59]">Age 82 · Fictional resident</p>

                  {/* Animated Waveform */}
                  <div className="my-5">
                    <VoiceWaveform state={voiceState} />
                  </div>

                  {/* Primary Mic Action */}
                  <div className="flex flex-col items-center gap-3 w-full">
                    <button
                      type="button"
                      onClick={onMicAction}
                      disabled={isProcessing || isPaused || isEnding || !sttSupported}
                      aria-label={isListening ? 'Stop listening and send' : 'Start speaking to Margaret'}
                      aria-pressed={isListening}
                      className={`relative inline-flex h-[74px] w-[74px] items-center justify-center rounded-full shadow-calm transition-all duration-200 disabled:opacity-45 disabled:cursor-not-allowed ${
                        isListening
                          ? 'bg-[#A86C43] text-white scale-[1.03] hover:bg-[#915B36]'
                          : 'bg-[#223D31] text-[#FAF8F4] hover:bg-[#1A3026] hover:scale-[1.02]'
                      }`}
                    >
                      {isListening ? (
                        <MicOff className="h-7 w-7" aria-hidden="true" />
                      ) : (
                        <Mic className="h-7 w-7" aria-hidden="true" />
                      )}
                    </button>

                    <p className="text-xs font-medium text-[#565F59] min-h-[18px]">
                      {!sttSupported
                        ? 'Voice input unavailable in this browser — use the text box.'
                        : isListening
                          ? 'Listening… click to stop & send'
                          : isSpeaking
                            ? 'Tap mic to interrupt or wait for Margaret to finish'
                            : isProcessing
                              ? 'Margaret is thinking…'
                              : isPaused
                                ? 'Session paused — click Resume below'
                                : handsFree
                                  ? 'Hands-free active — tap mic to speak now'
                                  : 'Tap the microphone to speak with Margaret'}
                    </p>
                  </div>

                  {/* Interim speech caption */}
                  {interimTranscript && (
                    <div className="mt-4 w-full max-w-md rounded-2xl bg-[#F5F2EC] border border-[#E4DDD0] px-4 py-2.5 text-sm italic text-[#3F4742]">
                      &ldquo;{interimTranscript}&rdquo;
                    </div>
                  )}

                  {/* Clarifying gentle note when ambiguous */}
                  {safetyInfo?.action === 'clarify' && !isSafetyPaused && (
                    <div className="mt-4 w-full max-w-md rounded-2xl bg-[#F5F7F5] border border-[#CBD6CD] px-4 py-3 text-xs text-[#2E3C34] leading-relaxed">
                      {safetyInfo.guidance}
                    </div>
                  )}

                  {/* Inline Error Banner with Recovery */}
                  {errorMessage && (
                    <div
                      role="alert"
                      className="mt-5 w-full max-w-lg rounded-2xl border border-[#DFC0B0] bg-[#FDF6F2] p-3.5 text-left text-xs text-[#7B3820] space-y-2.5"
                    >
                      <div className="flex items-start gap-2">
                        <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                        <p className="leading-relaxed">{errorMessage}</p>
                      </div>
                      <div className="flex flex-wrap gap-2 pl-6">
                        <button
                          type="button"
                          onClick={onRetryLastError}
                          className="inline-flex items-center gap-1 rounded-full border border-[#D4B09D] bg-white px-3 py-1 font-medium text-[#7B3820] hover:bg-[#F7E9E1]"
                        >
                          <RefreshCw className="h-3 w-3" /> Retry
                        </button>
                        {errorDemoAvailable && mode === 'live' && (
                          <button
                            type="button"
                            onClick={onSwitchToDemo}
                            className="inline-flex items-center gap-1 rounded-full bg-[#223D31] px-3 py-1 font-medium text-[#FAF8F4] hover:bg-[#1A3026]"
                          >
                            Switch to Local Demo Mode
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Collapse/Expand Transcript button on desktop when collapsed */}
                  {!transcriptOpen && (
                    <button
                      type="button"
                      onClick={() => setTranscriptOpen(true)}
                      className="mt-5 hidden lg:inline-flex items-center gap-1.5 text-xs font-medium text-[#4E6B57] hover:text-[#223D31]"
                    >
                      <PanelRightOpen className="h-3.5 w-3.5" /> Show transcript
                    </button>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </section>

          {/* Transcript Panel (Right) */}
          {transcriptOpen && (
            <aside
              aria-label="Live conversation transcript"
              className="lg:col-span-5 rounded-[28px] border border-[#E5DEC9] bg-white shadow-card flex flex-col max-h-[540px] lg:max-h-[calc(100vh-12rem)] min-h-[360px]"
            >
              <div className="px-5 py-3.5 border-b border-[#ECE6DB] flex items-center justify-between gap-2 shrink-0">
                <div>
                  <h2 className="text-sm font-semibold text-[#223D31]">Transcript</h2>
                  <p className="text-[11px] text-[#6B746E]">Temporary session view · not stored</p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setLargeText((v) => !v)}
                    aria-label={largeText ? 'Use standard text size' : 'Use larger text size'}
                    aria-pressed={largeText}
                    className={`rounded-lg border px-2 py-1 text-xs font-semibold transition-colors ${
                      largeText
                        ? 'border-[#223D31] bg-[#223D31] text-white'
                        : 'border-[#DFD9CD] bg-[#FAF8F4] text-[#2F3632] hover:bg-[#F1ECE3]'
                    }`}
                  >
                    A+
                  </button>
                  <button
                    type="button"
                    onClick={() => setTranscriptOpen(false)}
                    aria-label="Collapse transcript"
                    className="rounded-lg p-1.5 text-[#565F59] hover:bg-[#F1ECE3] hover:text-[#223D31]"
                  >
                    <PanelRightClose className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3.5 transcript-scroll">
                {transcript.map((entry) => {
                  const isStudent = entry.role === 'student'
                  const isSupport = entry.role === 'support'
                  return (
                    <div
                      key={entry.id}
                      className={`flex flex-col ${isStudent ? 'items-end' : 'items-start'}`}
                    >
                      <span className="mb-1 text-[11px] font-medium text-[#6B746E] px-1">
                        {isStudent ? 'You' : isSupport ? 'Training Assistant' : 'Margaret'}
                      </span>
                      <div
                        className={`max-w-[90%] rounded-2xl px-4 py-2.5 leading-relaxed ${
                          largeText ? 'text-[15.5px]' : 'text-[14px]'
                        } ${
                          isStudent
                            ? 'bg-[#223D31] text-[#FAF8F4] rounded-br-md'
                            : isSupport
                              ? 'bg-[#F3EFE8] text-[#2A332E] border border-[#CBD5CD] rounded-bl-md'
                              : 'bg-[#F3EFE8] text-[#242825] rounded-bl-md'
                        }`}
                      >
                        {entry.text}
                      </div>
                    </div>
                  )
                })}

                {isProcessing && (
                  <div className="flex flex-col items-start">
                    <span className="mb-1 text-[11px] font-medium text-[#6B746E] px-1">
                      Margaret
                    </span>
                    <div className="rounded-2xl rounded-bl-md bg-[#F3EFE8] px-4 py-3 flex items-center gap-1.5">
                      <span className="h-1.5 w-1.5 rounded-full bg-[#6B746E] animate-pulse" />
                      <span className="h-1.5 w-1.5 rounded-full bg-[#6B746E] animate-pulse delay-100" />
                      <span className="h-1.5 w-1.5 rounded-full bg-[#6B746E] animate-pulse delay-200" />
                    </div>
                  </div>
                )}
                <div ref={scrollEndRef} />
              </div>

              {/* Optional Text Fallback (accessibility & testing) */}
              <form
                onSubmit={handleTextSubmit}
                className="p-3 border-t border-[#ECE6DB] bg-[#FAF8F4]/70 rounded-b-[28px] shrink-0"
              >
                <label htmlFor="text-fallback-input" className="sr-only">
                  Optional typed message to Margaret
                </label>
                <div className="flex items-center gap-2">
                  <input
                    id="text-fallback-input"
                    type="text"
                    value={typedText}
                    disabled={controlsDisabled || isPaused}
                    onChange={(e) => setTypedText(e.target.value)}
                    placeholder={
                      isSafetyPaused
                        ? 'Simulation paused for support'
                        : 'Optional: type a response instead…'
                    }
                    className="flex-1 min-w-0 rounded-full border border-[#DFD9CD] bg-white px-4 py-2 text-xs sm:text-sm text-[#242825] placeholder:text-[#7A827C] disabled:opacity-55"
                  />
                  <button
                    type="submit"
                    disabled={controlsDisabled || isPaused || isProcessing || !typedText.trim()}
                    aria-label="Send typed message"
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#5C7C66] text-white hover:bg-[#496652] disabled:opacity-40 transition-colors"
                  >
                    <Send className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </form>
            </aside>
          )}
        </div>
      </main>

      {/* Bottom Controls Dock */}
      <footer className="sticky bottom-0 z-30 border-t border-[#E5DEC9] bg-[#FAF8F4]/95 backdrop-blur-sm">
        <div className="max-w-3xl mx-auto px-4 py-3 flex items-center justify-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={onMicAction}
            disabled={isProcessing || isPaused || controlsDisabled || !sttSupported}
            aria-label={isListening ? 'Stop microphone' : 'Start microphone'}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-medium transition-colors disabled:opacity-40 ${
              isListening
                ? 'bg-[#A86C43] text-white'
                : 'bg-[#223D31] text-[#FAF8F4] hover:bg-[#1A3026]'
            }`}
          >
            {isListening ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
            <span className="hidden sm:inline">{isListening ? 'Stop mic' : 'Speak'}</span>
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute voice output' : 'Mute voice output'}
            aria-pressed={muted}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-medium transition-colors ${
              muted
                ? 'border-[#DFC0B0] bg-[#FDF6F2] text-[#7B3820]'
                : 'border-[#DFD9CD] bg-white text-[#2F3632] hover:bg-[#F1ECE3]'
            }`}
          >
            {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
            <span className="hidden sm:inline">{muted ? 'Muted' : 'Voice on'}</span>
          </button>

          <button
            type="button"
            onClick={onRepeatLast}
            disabled={!canRepeat || isSafetyPaused || muted}
            aria-label="Repeat Margaret's last response"
            className="inline-flex items-center gap-1.5 rounded-full border border-[#DFD9CD] bg-white px-3.5 py-2 text-xs font-medium text-[#2F3632] hover:bg-[#F1ECE3] disabled:opacity-40 transition-colors"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Repeat</span>
          </button>

          <button
            type="button"
            onClick={onTogglePause}
            disabled={isSafetyPaused || isEnding}
            aria-label={isPaused ? 'Resume session' : 'Pause session'}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#DFD9CD] bg-white px-3.5 py-2 text-xs font-medium text-[#2F3632] hover:bg-[#F1ECE3] disabled:opacity-40 transition-colors"
          >
            {isPaused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
            <span className="hidden sm:inline">{isPaused ? 'Resume' : 'Pause'}</span>
          </button>

          <button
            type="button"
            onClick={onEndSession}
            disabled={isEnding}
            aria-label="End session and view feedback"
            className="inline-flex items-center gap-1.5 rounded-full border border-[#DFD9CD] bg-white px-3.5 py-2 text-xs font-medium text-[#223D31] hover:bg-[#EAF0EB] disabled:opacity-40 transition-colors"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">End</span>
          </button>
        </div>
      </footer>
    </div>
  )
}
