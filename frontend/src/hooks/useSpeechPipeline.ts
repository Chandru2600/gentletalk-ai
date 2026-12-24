import { useCallback, useEffect, useRef, useState } from 'react'
import { selectBestMargaretVoice, selectSupportVoice } from '../utils/format'

// Minimal ambient typings for Web Speech API across browsers
interface SpeechRecognitionAlternativeLite {
  transcript: string
  confidence: number
}
interface SpeechRecognitionResultLite {
  isFinal: boolean
  length: number
  [index: number]: SpeechRecognitionAlternativeLite
}
interface SpeechRecognitionResultListLite {
  length: number
  [index: number]: SpeechRecognitionResultLite
}
interface SpeechRecognitionEventLite {
  resultIndex: number
  results: SpeechRecognitionResultListLite
}
interface SpeechRecognitionErrorEventLite {
  error: string
  message?: string
}
interface SpeechRecognitionInstance {
  continuous: boolean
  interimResults: boolean
  lang: string
  maxAlternatives: number
  onstart: (() => void) | null
  onresult: ((event: SpeechRecognitionEventLite) => void) | null
  onerror: ((event: SpeechRecognitionErrorEventLite) => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
  abort: () => void
}
type SpeechRecognitionCtor = new () => SpeechRecognitionInstance

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor
    webkitSpeechRecognition?: SpeechRecognitionCtor
  }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null
}

export type MicCheckStatus = 'idle' | 'checking' | 'ready' | 'denied' | 'unavailable'

interface UseSpeechPipelineOptions {
  onFinalTranscript: (transcript: string) => void
  onSpeakingChange: (speaking: boolean, role: 'margaret' | 'support_assistant') => void
  onListeningChange: (listening: boolean) => void
  onSpeechError: (message: string | null) => void
}

export function useSpeechPipeline({
  onFinalTranscript,
  onSpeakingChange,
  onListeningChange,
  onSpeechError,
}: UseSpeechPipelineOptions) {
  const sttSupported = Boolean(getSpeechRecognitionCtor())
  const ttsSupported = typeof window !== 'undefined' && 'speechSynthesis' in window

  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([])
  const [selectedVoiceURI, setSelectedVoiceURI] = useState<string>('')
  const [speechRate, setSpeechRate] = useState<number>(0.89)
  const [muted, setMuted] = useState<boolean>(false)
  const [handsFree, setHandsFree] = useState<boolean>(false)
  const [interimTranscript, setInterimTranscript] = useState<string>('')
  const [micCheck, setMicCheck] = useState<MicCheckStatus>(sttSupported ? 'idle' : 'unavailable')

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null)
  const listeningRef = useRef<boolean>(false)
  const speakingRef = useRef<boolean>(false)
  const finalBufferRef = useRef<string>('')
  const silenceTimerRef = useRef<number | null>(null)
  const resumeCooldownRef = useRef<number | null>(null)
  const lastSubmittedRef = useRef<{ text: string; at: number }>({ text: '', at: 0 })
  const onFinalRef = useRef(onFinalTranscript)
  const onSpeakingRef = useRef(onSpeakingChange)
  const onListeningRef = useRef(onListeningChange)
  const onErrorRef = useRef(onSpeechError)
  const mutedRef = useRef(muted)
  const rateRef = useRef(speechRate)
  const voiceURIRef = useRef(selectedVoiceURI)
  const voicesRef = useRef(voices)

  onFinalRef.current = onFinalTranscript
  onSpeakingRef.current = onSpeakingChange
  onListeningRef.current = onListeningChange
  onErrorRef.current = onSpeechError
  mutedRef.current = muted
  rateRef.current = speechRate
  voiceURIRef.current = selectedVoiceURI
  voicesRef.current = voices

  // Load available browser TTS voices
  useEffect(() => {
    if (!ttsSupported) return
    const loadVoices = () => {
      const list = window.speechSynthesis.getVoices()
      if (!list.length) return
      setVoices(list)
      setSelectedVoiceURI((prev) => {
        if (prev && list.some((v) => v.voiceURI === prev)) return prev
        return selectBestMargaretVoice(list)?.voiceURI ?? ''
      })
    }
    loadVoices()
    window.speechSynthesis.addEventListener?.('voiceschanged', loadVoices)
    return () => {
      window.speechSynthesis.removeEventListener?.('voiceschanged', loadVoices)
    }
  }, [ttsSupported])

  const clearTimers = useCallback(() => {
    if (silenceTimerRef.current !== null) {
      window.clearTimeout(silenceTimerRef.current)
      silenceTimerRef.current = null
    }
    if (resumeCooldownRef.current !== null) {
      window.clearTimeout(resumeCooldownRef.current)
      resumeCooldownRef.current = null
    }
  }, [])

  const flushTranscript = useCallback(() => {
    clearTimers()
    const combined = finalBufferRef.current.trim()
    finalBufferRef.current = ''
    setInterimTranscript('')
    if (!combined) return

    const now = Date.now()
    const norm = combined.toLowerCase().replace(/\s+/g, ' ')
    // Prevent duplicate final emissions within 1.8s
    if (lastSubmittedRef.current.text === norm && now - lastSubmittedRef.current.at < 1800) {
      return
    }
    lastSubmittedRef.current = { text: norm, at: now }
    onFinalRef.current(combined)
  }, [clearTimers])

  const stopListening = useCallback((submitPending = false) => {
    listeningRef.current = false
    clearTimers()
    const rec = recognitionRef.current
    recognitionRef.current = null
    if (rec) {
      rec.onresult = null
      rec.onerror = null
      rec.onend = null
      try {
        rec.stop()
      } catch {
        try {
          rec.abort()
        } catch {
          // ignore
        }
      }
    }
    onListeningRef.current(false)
    if (submitPending) {
      flushTranscript()
    } else {
      finalBufferRef.current = ''
      setInterimTranscript('')
    }
  }, [clearTimers, flushTranscript])

  const cancelSpeech = useCallback(() => {
    if (resumeCooldownRef.current !== null) {
      window.clearTimeout(resumeCooldownRef.current)
      resumeCooldownRef.current = null
    }
    if (ttsSupported) {
      try {
        window.speechSynthesis.cancel()
      } catch {
        // ignore
      }
    }
    if (speakingRef.current) {
      speakingRef.current = false
      onSpeakingRef.current(false, 'margaret')
    }
  }, [ttsSupported])

  const startListening = useCallback(() => {
    const Ctor = getSpeechRecognitionCtor()
    if (!Ctor) {
      onErrorRef.current(
        'Speech recognition is unavailable in this browser. Please use Chrome desktop or the text input below.',
      )
      return false
    }
    // Never listen while TTS is playing (prevents echo / Margaret hearing herself)
    cancelSpeech()
    if (listeningRef.current) return true

    onErrorRef.current(null)
    finalBufferRef.current = ''
    setInterimTranscript('')

    const rec = new Ctor()
    rec.lang = 'en-GB'
    rec.continuous = true
    rec.interimResults = true
    rec.maxAlternatives = 1

    rec.onstart = () => {
      listeningRef.current = true
      onListeningRef.current(true)
    }

    rec.onresult = (event: SpeechRecognitionEventLite) => {
      // Extra guard against echo if TTS somehow started
      if (speakingRef.current) return
      let interim = ''
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const result = event.results[i]
        const text = result[0]?.transcript ?? ''
        if (result.isFinal) {
          finalBufferRef.current = `${finalBufferRef.current} ${text}`.trim()
        } else {
          interim += text
        }
      }
      setInterimTranscript([finalBufferRef.current, interim.trim()].filter(Boolean).join(' '))

      // Silence detection: auto-send after 1.6s of quiet once final speech is captured
      if (silenceTimerRef.current !== null) window.clearTimeout(silenceTimerRef.current)
      if (finalBufferRef.current.trim()) {
        silenceTimerRef.current = window.setTimeout(() => {
          stopListening(true)
        }, 1600)
      }
    }

    rec.onerror = (event: SpeechRecognitionErrorEventLite) => {
      if (event.error === 'no-speech' || event.error === 'aborted') {
        return
      }
      let friendly = 'Microphone listening interrupted. Please try speaking again.'
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        setMicCheck('denied')
        friendly = 'Microphone access was blocked. Allow mic permission in your browser or use the text input below.'
      } else if (event.error === 'audio-capture') {
        friendly = 'No microphone was detected. Connect a microphone or type your response below.'
      } else if (event.error === 'network') {
        friendly = 'Browser speech recognition hit a network issue. Retry or type your response below.'
      }
      onErrorRef.current(friendly)
      stopListening(false)
    }

    rec.onend = () => {
      const hadPending = Boolean(finalBufferRef.current.trim())
      listeningRef.current = false
      recognitionRef.current = null
      onListeningRef.current(false)
      if (hadPending) {
        flushTranscript()
      } else {
        setInterimTranscript('')
      }
    }

    recognitionRef.current = rec
    try {
      rec.start()
      return true
    } catch {
      recognitionRef.current = null
      listeningRef.current = false
      onListeningRef.current(false)
      onErrorRef.current('Could not start the microphone. Please try again.')
      return false
    }
  }, [cancelSpeech, flushTranscript, stopListening])

  const speak = useCallback(
    (
      text: string,
      role: 'margaret' | 'support_assistant' = 'margaret',
      onAfterEnd?: () => void,
    ) => {
      // Stop microphone before speaking so Margaret never hears her own output
      stopListening(false)
      cancelSpeech()

      if (!text.trim() || mutedRef.current || !ttsSupported) {
        onSpeakingRef.current(false, role)
        if (onAfterEnd) {
          resumeCooldownRef.current = window.setTimeout(onAfterEnd, 200)
        }
        return
      }

      const utterance = new SpeechSynthesisUtterance(text)
      const list = voicesRef.current
      const chosenMargaret =
        list.find((v) => v.voiceURI === voiceURIRef.current) ?? selectBestMargaretVoice(list)

      if (role === 'support_assistant') {
        const supportVoice = selectSupportVoice(list, chosenMargaret)
        if (supportVoice) utterance.voice = supportVoice
        utterance.lang = supportVoice?.lang || 'en-GB'
        utterance.rate = 0.96
        utterance.pitch = 1.0
      } else {
        if (chosenMargaret) utterance.voice = chosenMargaret
        utterance.lang = chosenMargaret?.lang || 'en-GB'
        utterance.rate = rateRef.current
        utterance.pitch = 0.96
      }

      speakingRef.current = true
      onSpeakingRef.current(true, role)

      utterance.onend = () => {
        speakingRef.current = false
        onSpeakingRef.current(false, role)
        if (onAfterEnd) {
          // 350ms acoustic cooldown prevents tail echo from re-triggering recognition
          resumeCooldownRef.current = window.setTimeout(onAfterEnd, 350)
        }
      }
      utterance.onerror = () => {
        speakingRef.current = false
        onSpeakingRef.current(false, role)
      }

      try {
        window.speechSynthesis.speak(utterance)
      } catch {
        speakingRef.current = false
        onSpeakingRef.current(false, role)
      }
    },
    [cancelSpeech, stopListening, ttsSupported],
  )

  const checkMicrophoneReadiness = useCallback(async () => {
    if (!sttSupported) {
      setMicCheck('unavailable')
      return
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setMicCheck('ready')
      return
    }
    setMicCheck('checking')
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      // Immediately release hardware tracks so mic never stays active before practice
      stream.getTracks().forEach((track) => track.stop())
      setMicCheck('ready')
    } catch {
      setMicCheck('denied')
    }
  }, [sttSupported])

  const cleanupAll = useCallback(() => {
    stopListening(false)
    cancelSpeech()
    clearTimers()
  }, [cancelSpeech, clearTimers, stopListening])

  useEffect(() => cleanupAll, [cleanupAll])

  return {
    sttSupported,
    ttsSupported,
    voices,
    selectedVoiceURI,
    setSelectedVoiceURI,
    speechRate,
    setSpeechRate,
    muted,
    setMuted,
    handsFree,
    setHandsFree,
    interimTranscript,
    micCheck,
    checkMicrophoneReadiness,
    startListening,
    stopListening,
    speak,
    cancelSpeech,
    cleanupAll,
  }
}
