import { HeartHandshake, PhoneCall, LogOut, Play } from 'lucide-react'
import type { SafetyInfo } from '../types'

interface SafetySupportBannerProps {
  safety: SafetyInfo
  onEndSession: () => void
  onResume?: () => void
}

/** Calm, neutral out-of-character support panel displayed when student distress is detected. */
export function SafetySupportBanner({
  safety,
  onEndSession,
  onResume,
}: SafetySupportBannerProps) {
  const isUrgent = safety.urgent

  return (
    <div
      role="alertdialog"
      aria-live="assertive"
      aria-labelledby="safety-pause-title"
      className={`rounded-3xl border p-6 sm:p-8 shadow-calm ${
        isUrgent
          ? 'border-[#D5B4A8] bg-[#FDF6F2]'
          : 'border-[#C9D3CB] bg-[#F5F7F5]'
      }`}
    >
      <div className="flex flex-col items-start gap-4">
        <div
          className={`inline-flex h-12 w-12 items-center justify-center rounded-2xl ${
            isUrgent ? 'bg-[#F3DDD3] text-[#8F3F24]' : 'bg-[#DFE8E1] text-[#223D31]'
          }`}
        >
          {isUrgent ? (
            <PhoneCall className="h-6 w-6" aria-hidden="true" />
          ) : (
            <HeartHandshake className="h-6 w-6" aria-hidden="true" />
          )}
        </div>

        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#565F59]">
            Out of character · Training Assistant
          </p>
          <h2
            id="safety-pause-title"
            className="font-editorial text-2xl sm:text-[26px] font-medium text-[#223D31] leading-snug"
          >
            {safety.support_heading || 'Simulation paused — Support is available'}
          </h2>
          <p className="text-sm sm:text-[15px] leading-relaxed text-[#3A423D] max-w-xl">
            {safety.guidance ||
              "Let's pause here. You don't need to continue right now. Please reach out to your trainer or facilitator for support."}
          </p>
          {safety.trainer_note && (
            <p className="pt-1 text-xs leading-relaxed text-[#565F59] border-t border-[#DFD9CD]/80 mt-3">
              {safety.trainer_note}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <button
            type="button"
            onClick={onEndSession}
            className="inline-flex items-center gap-2 rounded-full bg-[#223D31] px-5 py-2.5 text-sm font-medium text-[#FAF8F4] hover:bg-[#1A3026] transition-colors"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            End session
          </button>

          {!isUrgent && onResume && (
            <button
              type="button"
              onClick={onResume}
              className="inline-flex items-center gap-2 rounded-full border border-[#C9D3CB] bg-white px-5 py-2.5 text-sm font-medium text-[#223D31] hover:bg-[#EAF0EB] transition-colors"
            >
              <Play className="h-4 w-4" aria-hidden="true" />
              I&apos;m ready to resume
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
