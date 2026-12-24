import { motion } from 'framer-motion'
import type { VoiceState } from '../types'

interface VoiceWaveformProps {
  state: VoiceState
}

const BARS = [0.35, 0.72, 1.0, 0.62, 0.88, 0.45, 0.78, 0.52, 0.36]

export function VoiceWaveform({ state }: VoiceWaveformProps) {
  const isListening = state === 'LISTENING'
  const isSpeaking = state === 'SPEAKING'
  const isProcessing = state === 'PROCESSING'
  const isActive = isListening || isSpeaking || isProcessing

  const barColor = isListening
    ? 'bg-[#5C7C66]'
    : isSpeaking
      ? 'bg-[#223D31]'
      : isProcessing
        ? 'bg-[#A86C43]'
        : 'bg-[#CFC8BA]'

  return (
    <div
      className="flex items-center justify-center gap-1.5 h-8"
      aria-hidden="true"
    >
      {BARS.map((height, idx) => {
        const restHeight = isActive ? Math.max(8, Math.round(height * 26)) : 5
        return (
          <motion.span
            key={idx}
            className={`w-[3.5px] rounded-full transition-colors duration-300 ${barColor}`}
            animate={
              isListening || isSpeaking
                ? {
                    height: [6, restHeight, Math.max(7, Math.round(restHeight * 0.45)), restHeight * 0.8, 6],
                  }
                : isProcessing
                  ? {
                      height: [6, 14, 6],
                      opacity: [0.45, 1, 0.45],
                    }
                  : { height: 5, opacity: 0.7 }
            }
            transition={
              isListening || isSpeaking
                ? {
                    duration: isSpeaking ? 1.15 : 0.95,
                    repeat: Infinity,
                    ease: 'easeInOut',
                    delay: idx * 0.08,
                  }
                : isProcessing
                  ? {
                      duration: 1.2,
                      repeat: Infinity,
                      ease: 'easeInOut',
                      delay: idx * 0.1,
                    }
                  : { duration: 0.25 }
            }
          />
        )
      })}
    </div>
  )
}
