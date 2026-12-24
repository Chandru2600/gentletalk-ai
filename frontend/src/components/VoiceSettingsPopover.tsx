import { Volume2, X } from 'lucide-react'

interface VoiceSettingsPopoverProps {
  open: boolean
  onClose: () => void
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

export function VoiceSettingsPopover({
  open,
  onClose,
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
}: VoiceSettingsPopoverProps) {
  if (!open) return null

  const englishVoices = voices.filter((v) => v.lang.toLowerCase().startsWith('en'))
  const displayVoices = englishVoices.length ? englishVoices : voices

  return (
    <div
      role="dialog"
      aria-label="Voice and interaction settings"
      className="fixed inset-x-4 top-[72px] sm:absolute sm:inset-x-auto sm:right-0 sm:top-12 z-40 w-auto sm:w-80 rounded-2xl border border-[#DFD9CD] bg-white p-5 shadow-calm"
    >
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-semibold text-[#223D31]">Voice settings</h3>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close voice settings"
          className="rounded-lg p-1 text-[#565F59] hover:bg-[#F1ECE3] hover:text-[#242825]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="space-y-4">
        {/* Input Mode */}
        <div>
          <span className="block text-xs font-medium text-[#565F59] mb-2">
            Microphone mode
          </span>
          <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-[#F1ECE3] p-1">
            <button
              type="button"
              onClick={() => onToggleHandsFree(false)}
              className={`rounded-lg py-1.5 px-2.5 text-xs font-medium transition-colors ${
                !handsFree
                  ? 'bg-white text-[#223D31] shadow-sm'
                  : 'text-[#565F59] hover:text-[#242825]'
              }`}
            >
              Push-to-talk
            </button>
            <button
              type="button"
              disabled={!sttSupported}
              onClick={() => onToggleHandsFree(true)}
              className={`rounded-lg py-1.5 px-2.5 text-xs font-medium transition-colors disabled:opacity-45 ${
                handsFree
                  ? 'bg-white text-[#223D31] shadow-sm'
                  : 'text-[#565F59] hover:text-[#242825]'
              }`}
            >
              Hands-free
            </button>
          </div>
          <p className="mt-1.5 text-[11px] leading-relaxed text-[#6B746E]">
            {handsFree
              ? 'Listening resumes automatically after Margaret finishes speaking.'
              : 'Click the mic when you want to speak; click again to stop and send.'}
          </p>
        </div>

        {/* Voice Selector */}
        {ttsSupported ? (
          <>
            <div>
              <label
                htmlFor="margaret-voice-select"
                className="block text-xs font-medium text-[#565F59] mb-1.5"
              >
                Margaret&apos;s voice
              </label>
              <select
                id="margaret-voice-select"
                value={selectedVoiceURI}
                onChange={(e) => onSelectVoice(e.target.value)}
                className="w-full rounded-xl border border-[#DFD9CD] bg-[#FAF8F4] px-3 py-2 text-xs text-[#242825]"
              >
                {displayVoices.length === 0 ? (
                  <option value="">System default voice</option>
                ) : (
                  displayVoices.map((v) => (
                    <option key={v.voiceURI} value={v.voiceURI}>
                      {v.name} ({v.lang})
                    </option>
                  ))
                )}
              </select>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label htmlFor="voice-rate" className="text-xs font-medium text-[#565F59]">
                  Speaking pace
                </label>
                <span className="text-xs tabular-nums text-[#223D31]">
                  {speechRate.toFixed(2)}×
                </span>
              </div>
              <input
                id="voice-rate"
                type="range"
                min="0.78"
                max="1.05"
                step="0.02"
                value={speechRate}
                onChange={(e) => onChangeRate(parseFloat(e.target.value))}
                className="w-full accent-[#223D31]"
              />
            </div>

            <button
              type="button"
              onClick={onPreviewVoice}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[#DFD9CD] bg-[#FAF8F4] py-2 text-xs font-medium text-[#223D31] hover:bg-[#EAF0EB] transition-colors"
            >
              <Volume2 className="h-3.5 w-3.5" />
              Preview Margaret&apos;s voice
            </button>
          </>
        ) : (
          <p className="text-xs text-[#6B746E] rounded-xl bg-[#FAF8F4] p-3">
            Speech output is unavailable in this browser. Responses will appear in the transcript.
          </p>
        )}
      </div>
    </div>
  )
}
