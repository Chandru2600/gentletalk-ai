import { useCallback, useEffect, useRef, useState } from 'react'
import { MotionConfig } from 'framer-motion'
import { IntroScreen } from './pages/IntroScreen'
import { SessionScreen } from './pages/SessionScreen'
import { FeedbackScreen } from './pages/FeedbackScreen'
import { api, GentleTalkApiError } from './services/api'
import { useSpeechPipeline } from './hooks/useSpeechPipeline'
import { makeId } from './utils/format'
import type {
  FeedbackResponse,
  HealthResponse,
  ModeType,
  SafetyInfo,
  ScenarioInfo,
  ScreenName,
  TranscriptEntry,
  VoiceState,
} from './types'

export default function App() {
  const [screen, setScreen] = useState<ScreenName>('intro')
  const [health, setHealth] = useState<HealthResponse | null>(null)
  const [healthError, setHealthError] = useState<string | null>(null)
  const [scenarios, setScenarios] = useState<ScenarioInfo[]>([])
  const [selectedScenarioId, setSelectedScenarioId] = useState<string>('variation_a')
  const [selectedMode, setSelectedMode] = useState<ModeType>('demo')

  const [sessionId, setSessionId] = useState<string | null>(null)
  const [activeMode, setActiveMode] = useState<ModeType>('demo')
  const [voiceState, setVoiceState] = useState<VoiceState>('IDLE')
  const [transcript, setTranscript] = useState<TranscriptEntry[]>([])
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0)
  const [safetyInfo, setSafetyInfo] = useState<SafetyInfo | null>(null)
  const [feedback, setFeedback] = useState<FeedbackResponse | null>(null)

  const [isStarting, setIsStarting] = useState(false)
  const [isEnding, setIsEnding] = useState(false)
  const [startError, setStartError] = useState<string | null>(null)
  const [sessionError, setSessionError] = useState<string | null>(null)
  const [errorDemoAvailable, setErrorDemoAvailable] = useState(false)
  const [lastFailedMessage, setLastFailedMessage] = useState<string | null>(null)
  const [lastMargaretReply, setLastMargaretReply] = useState<string>('')

  const activeRequestRef = useRef<AbortController | null>(null)
  const requestSeqRef = useRef<number>(0)
  const sessionIdRef = useRef<string | null>(null)
  const activeModeRef = useRef<ModeType>('demo')
  const voiceStateRef = useRef<VoiceState>('IDLE')
  const handsFreeRef = useRef<boolean>(false)

  sessionIdRef.current = sessionId
  activeModeRef.current = activeMode
  voiceStateRef.current = voiceState

  const sendStudentMessageRef = useRef<(text: string, overrideMode?: ModeType) => void>(() => {})

  const speech = useSpeechPipeline({
    onFinalTranscript: (text) => {
      if (voiceStateRef.current === 'PAUSED' || voiceStateRef.current === 'SAFETY_PAUSED' || voiceStateRef.current === 'ENDED') {
        return
      }
      sendStudentMessageRef.current(text)
    },
    onSpeakingChange: (speaking) => {
      if (voiceStateRef.current === 'SAFETY_PAUSED' || voiceStateRef.current === 'ENDED' || voiceStateRef.current === 'PAUSED') {
        return
      }
      setVoiceState(speaking ? 'SPEAKING' : 'IDLE')
    },
    onListeningChange: (listening) => {
      if (voiceStateRef.current === 'SAFETY_PAUSED' || voiceStateRef.current === 'ENDED' || voiceStateRef.current === 'PAUSED') {
        return
      }
      if (listening) {
        setVoiceState('LISTENING')
      } else if (voiceStateRef.current === 'LISTENING') {
        setVoiceState('IDLE')
      }
    },
    onSpeechError: (msg) => {
      if (msg) setSessionError(msg)
    },
  })

  handsFreeRef.current = speech.handsFree

  // Initial health + scenario fetch
  useEffect(() => {
    let cancelled = false
    Promise.all([api.health(), api.scenarios()])
      .then(([h, sc]) => {
        if (cancelled) return
        setHealth(h)
        setSelectedMode(h.default_mode)
        setScenarios(sc)
        if (sc.length > 0) setSelectedScenarioId(sc[0].id)
      })
      .catch((err) => {
        if (cancelled) return
        setHealthError(
          err instanceof Error
            ? err.message
            : 'Unable to reach backend. Ensure FastAPI is running on port 8000.',
        )
      })
    return () => {
      cancelled = true
    }
  }, [])

  // Session duration timer (pauses cleanly when paused / safety_paused / ended)
  useEffect(() => {
    if (screen !== 'session') return
    if (voiceState === 'PAUSED' || voiceState === 'SAFETY_PAUSED' || voiceState === 'ENDED') return
    const id = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1)
    }, 1000)
    return () => window.clearInterval(id)
  }, [screen, voiceState])

  const sendStudentMessage = useCallback(
    async (rawText: string, overrideMode?: ModeType) => {
      const sid = sessionIdRef.current
      const text = rawText.trim()
      if (!sid || !text) return
      if (voiceStateRef.current === 'SAFETY_PAUSED' || voiceStateRef.current === 'ENDED') return

      // Cancel any in-flight turn so stale responses are never spoken
      activeRequestRef.current?.abort()
      const controller = new AbortController()
      activeRequestRef.current = controller
      const seq = ++requestSeqRef.current
      const requestId = `req-${seq}`

      speech.stopListening(false)
      speech.cancelSpeech()
      setSessionError(null)
      setErrorDemoAvailable(false)
      setLastFailedMessage(null)

      const modeToUse = overrideMode ?? activeModeRef.current
      setVoiceState('PROCESSING')
      setTranscript((prev) => [
        ...prev,
        { id: makeId('student'), role: 'student', text, timestamp: new Date().toISOString() },
      ])

      try {
        const res = await api.sendTurn(sid, text, requestId, modeToUse, controller.signal)
        // Drop stale out-of-order response
        if (seq !== requestSeqRef.current || sessionIdRef.current !== sid) return

        setActiveMode(res.mode)
        setSafetyInfo(res.safety)

        if (res.state === 'safety_paused' || res.state === 'urgent_support') {
          speech.stopListening(false)
          speech.cancelSpeech()
          voiceStateRef.current = 'SAFETY_PAUSED'
          setVoiceState('SAFETY_PAUSED')
          setTranscript((prev) => [
            ...prev,
            {
              id: makeId('support'),
              role: 'support',
              text: res.reply,
              timestamp: res.timestamp,
            },
          ])
          // Distinct calm neutral training-assistant voice (never resumes mic automatically!)
          speech.speak(res.reply, 'support_assistant')
          return
        }

        if (res.state === 'clarifying') {
          setTranscript((prev) => [
            ...prev,
            {
              id: makeId('support'),
              role: 'support',
              text: res.reply,
              timestamp: res.timestamp,
            },
          ])
          voiceStateRef.current = 'IDLE'
          setVoiceState('IDLE')
          speech.speak(res.reply, 'support_assistant')
          return
        }

        // Normal Margaret turn (clear PROCESSING before speak so muted / no-TTS browsers return to IDLE)
        setLastMargaretReply(res.reply)
        voiceStateRef.current = 'IDLE'
        setVoiceState('IDLE')
        setTranscript((prev) => [
          ...prev,
          {
            id: makeId('margaret'),
            role: 'margaret',
            text: res.reply,
            timestamp: res.timestamp,
          },
        ])
        speech.speak(res.reply, 'margaret', () => {
          if (
            handsFreeRef.current &&
            voiceStateRef.current !== 'PAUSED' &&
            voiceStateRef.current !== 'SAFETY_PAUSED' &&
            voiceStateRef.current !== 'ENDED'
          ) {
            speech.startListening()
          }
        })
      } catch (err) {
        if (controller.signal.aborted || seq !== requestSeqRef.current) return
        const apiErr = err instanceof GentleTalkApiError ? err : null
        setLastFailedMessage(text)
        setErrorDemoAvailable(Boolean(apiErr?.demoAvailable))
        setSessionError(
          apiErr?.message || 'Unable to process your turn right now. Please try again.',
        )
        setVoiceState('ERROR')
      }
    },
    [speech],
  )

  sendStudentMessageRef.current = sendStudentMessage

  const startNewSession = useCallback(
    async (scenarioId: string, modeChoice: ModeType) => {
      setIsStarting(true)
      setStartError(null)
      speech.cleanupAll()
      activeRequestRef.current?.abort()
      requestSeqRef.current += 1

      // Clear previous backend session if present
      if (sessionIdRef.current) {
        api.resetSession(sessionIdRef.current).catch(() => {})
      }

      try {
        const res = await api.startSession(scenarioId, modeChoice)
        setSessionId(res.session_id)
        setActiveMode(res.mode)
        setSelectedScenarioId(res.scenario_id)
        setElapsedSeconds(0)
        setSafetyInfo(null)
        setFeedback(null)
        setSessionError(null)
        setErrorDemoAvailable(false)
        setLastFailedMessage(null)
        setLastMargaretReply(res.opening_message)
        setTranscript([
          {
            id: makeId('margaret'),
            role: 'margaret',
            text: res.opening_message,
            timestamp: res.timestamp,
          },
        ])
        setVoiceState('IDLE')
        setScreen('session')

        // Speak Margaret's opening greeting automatically after entering the session
        window.setTimeout(() => {
          speech.speak(res.opening_message, 'margaret', () => {
            if (handsFreeRef.current && voiceStateRef.current === 'IDLE') {
              speech.startListening()
            }
          })
        }, 250)
      } catch (err) {
        setStartError(
          err instanceof Error
            ? err.message
            : 'Could not start the practice session. Please verify the backend is running.',
        )
      } finally {
        setIsStarting(false)
      }
    },
    [speech],
  )

  const handleMicAction = useCallback(() => {
    if (voiceState === 'LISTENING') {
      speech.stopListening(true)
      return
    }
    if (voiceState === 'SPEAKING') {
      speech.cancelSpeech()
      speech.startListening()
      return
    }
    if (voiceState === 'IDLE' || voiceState === 'ERROR') {
      setSessionError(null)
      speech.startListening()
    }
  }, [speech, voiceState])

  const handleTogglePause = useCallback(() => {
    if (voiceState === 'SAFETY_PAUSED' || voiceState === 'ENDED') return
    if (voiceState === 'PAUSED') {
      setVoiceState('IDLE')
      return
    }
    activeRequestRef.current?.abort()
    requestSeqRef.current += 1
    speech.cleanupAll()
    setVoiceState('PAUSED')
  }, [speech, voiceState])

  const handleRepeatLast = useCallback(() => {
    if (!lastMargaretReply || voiceState === 'SAFETY_PAUSED' || voiceState === 'ENDED') return
    speech.speak(lastMargaretReply, 'margaret')
  }, [lastMargaretReply, speech, voiceState])

  const handleToggleMute = useCallback(() => {
    speech.setMuted((prev) => {
      const next = !prev
      if (next) speech.cancelSpeech()
      return next
    })
  }, [speech])

  const handleResumeAfterSafety = useCallback(async () => {
    if (!sessionId) return
    try {
      await api.resumeAfterSafety(sessionId)
      setSafetyInfo(null)
      setSessionError(null)
      setVoiceState('IDLE')
    } catch (err) {
      setSessionError(err instanceof Error ? err.message : 'Could not resume session.')
    }
  }, [sessionId])

  const handleEndSession = useCallback(async () => {
    const sid = sessionIdRef.current
    speech.cleanupAll()
    activeRequestRef.current?.abort()
    requestSeqRef.current += 1
    if (!sid) {
      setScreen('intro')
      return
    }
    setIsEnding(true)
    setVoiceState('ENDED')
    try {
      const fb = await api.endSession(sid, elapsedSeconds)
      setFeedback(fb)
      setScreen('feedback')
    } catch (err) {
      setSessionError(
        err instanceof Error
          ? err.message
          : 'Could not generate session feedback. Please try ending again.',
      )
      setVoiceState('ERROR')
    } finally {
      setIsEnding(false)
    }
  }, [elapsedSeconds, speech])

  const handleRetryError = useCallback(() => {
    if (lastFailedMessage) {
      sendStudentMessage(lastFailedMessage)
    } else {
      setSessionError(null)
      setVoiceState('IDLE')
    }
  }, [lastFailedMessage, sendStudentMessage])

  const handleSwitchToDemo = useCallback(() => {
    setActiveMode('demo')
    setSessionError(null)
    setErrorDemoAvailable(false)
    if (lastFailedMessage) {
      sendStudentMessage(lastFailedMessage, 'demo')
    } else {
      setVoiceState('IDLE')
    }
  }, [lastFailedMessage, sendStudentMessage])

  const handlePreviewVoice = useCallback(() => {
    speech.speak("Good morning, dear. It's nice when someone takes the time to talk with me.", 'margaret')
  }, [speech])

  const handleStartNewFromFeedback = useCallback(() => {
    speech.cleanupAll()
    if (sessionIdRef.current) {
      api.resetSession(sessionIdRef.current).catch(() => {})
    }
    setSessionId(null)
    setFeedback(null)
    setSafetyInfo(null)
    setTranscript([])
    setVoiceState('IDLE')
    setScreen('intro')
  }, [speech])

  return (
    <MotionConfig reducedMotion="user">
      {screen === 'intro' && (
        <IntroScreen
          health={health}
          healthError={healthError}
          scenarios={scenarios}
          selectedScenarioId={selectedScenarioId}
          onSelectScenario={setSelectedScenarioId}
          selectedMode={selectedMode}
          onSelectMode={setSelectedMode}
          micCheck={speech.micCheck}
          onCheckMic={speech.checkMicrophoneReadiness}
          sttSupported={speech.sttSupported}
          onStart={() => startNewSession(selectedScenarioId, selectedMode)}
          isStarting={isStarting}
          startError={startError}
        />
      )}

      {screen === 'session' && (
        <SessionScreen
          voiceState={voiceState}
          mode={activeMode}
          elapsedSeconds={elapsedSeconds}
          transcript={transcript}
          interimTranscript={speech.interimTranscript}
          muted={speech.muted}
          onToggleMute={handleToggleMute}
          onMicAction={handleMicAction}
          onRepeatLast={handleRepeatLast}
          onTogglePause={handleTogglePause}
          onEndSession={handleEndSession}
          onSendText={(t) => sendStudentMessage(t)}
          onRetryLastError={handleRetryError}
          onSwitchToDemo={handleSwitchToDemo}
          onResumeSafety={handleResumeAfterSafety}
          safetyInfo={safetyInfo}
          errorMessage={sessionError}
          errorDemoAvailable={errorDemoAvailable}
          isEnding={isEnding}
          canRepeat={Boolean(lastMargaretReply)}
          voices={speech.voices}
          selectedVoiceURI={speech.selectedVoiceURI}
          onSelectVoice={speech.setSelectedVoiceURI}
          speechRate={speech.speechRate}
          onChangeRate={speech.setSpeechRate}
          handsFree={speech.handsFree}
          onToggleHandsFree={speech.setHandsFree}
          onPreviewVoice={handlePreviewVoice}
          sttSupported={speech.sttSupported}
          ttsSupported={speech.ttsSupported}
        />
      )}

      {screen === 'feedback' && feedback && (
        <FeedbackScreen
          feedback={feedback}
          onTryAgain={() => startNewSession(selectedScenarioId, activeMode)}
          onStartNew={handleStartNewFromFeedback}
        />
      )}
    </MotionConfig>
  )
}
