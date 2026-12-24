export function formatDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds))
  const mins = Math.floor(safe / 60)
  const secs = safe % 60
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
}

export function formatTimeLabel(iso?: string): string {
  const d = iso ? new Date(iso) : new Date()
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

export function makeId(prefix = 'msg'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

/** Pick the warmest, most natural-sounding available English female voice for Margaret. */
export function selectBestMargaretVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
  if (!voices.length) return null
  const english = voices.filter((v) => v.lang.toLowerCase().startsWith('en'))
  const pool = english.length ? english : voices

  const preferredKeywords = [
    'libby', 'sonia', 'hazel', 'serena', 'martha', 'kate', 'karen', 'moira',
    'fiona', 'samantha', 'victoria', 'susan', 'natural', 'female', 'uk english female',
    'google uk english female', 'microsoft libby', 'microsoft hazel', 'microsoft aria',
  ]

  let best: SpeechSynthesisVoice | null = null
  let bestScore = -1

  for (const voice of pool) {
    const name = voice.name.toLowerCase()
    const lang = voice.lang.toLowerCase()
    let score = 0
    if (lang.startsWith('en-gb') || lang.startsWith('en-au') || lang.startsWith('en-ie')) score += 4
    else if (lang.startsWith('en-us') || lang.startsWith('en-in')) score += 2
    if (name.includes('natural') || name.includes('online') || name.includes('neural')) score += 5
    if (preferredKeywords.some((kw) => name.includes(kw))) score += 6
    if (name.includes('male') && !name.includes('female')) score -= 8
    if (['daniel', 'george', 'david', 'mark', 'james', 'ravi', 'ryan'].some((m) => name.includes(m))) score -= 6
    if (score > bestScore) {
      bestScore = score
      best = voice
    }
  }
  return best ?? pool[0]
}

/** Pick a distinctly different, neutral facilitator voice for safety pauses. */
export function selectSupportVoice(
  voices: SpeechSynthesisVoice[],
  margaretVoice: SpeechSynthesisVoice | null,
): SpeechSynthesisVoice | null {
  if (!voices.length) return null
  const english = voices.filter((v) => v.lang.toLowerCase().startsWith('en'))
  const different = english.filter((v) => !margaretVoice || v.voiceURI !== margaretVoice.voiceURI)
  const pool = different.length ? different : english
  if (!pool.length) return voices[0]
  return (
    pool.find((v) => v.name.toLowerCase().includes('natural') || v.name.toLowerCase().includes('google')) ??
    pool[0]
  )
}
