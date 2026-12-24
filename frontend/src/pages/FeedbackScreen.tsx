import { motion } from 'framer-motion'
import {
  ArrowRight,
  Clock,
  HeartHandshake,
  MessageSquareQuote,
  MessageCircle,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Lightbulb,
} from 'lucide-react'
import { GentleTalkLogo } from '../components/GentleTalkLogo'
import { formatDuration } from '../utils/format'
import type { FeedbackResponse, RatingType } from '../types'

interface FeedbackScreenProps {
  feedback: FeedbackResponse
  onTryAgain: () => void
  onStartNew: () => void
}

const RATING_STYLES: Record<RatingType, string> = {
  'Demonstrated well': 'border-[#BDD2C3] bg-[#EAF0EB] text-[#1F3A2C]',
  Developing: 'border-[#E2D0B7] bg-[#F8F1E7] text-[#6E491E]',
  'Needs attention': 'border-[#E0BDB0] bg-[#FDF1EC] text-[#7B3820]',
  'Insufficient evidence': 'border-[#D9D5CC] bg-[#F1ECE3] text-[#565F59]',
}

export function FeedbackScreen({ feedback, onTryAgain, onStartNew }: FeedbackScreenProps) {
  const isSafetyOutcome = feedback.outcome_type === 'safety_paused_support'
  const isInsufficient = feedback.outcome_type === 'insufficient_evidence'

  const heading = isSafetyOutcome
    ? 'Session paused for support'
    : isInsufficient
      ? 'Not enough conversation yet'
      : 'Session completed'

  return (
    <div className="min-h-screen bg-[#FAF8F4] flex flex-col">
      <header className="w-full max-w-5xl mx-auto px-5 sm:px-8 pt-6 pb-4 flex items-center justify-between gap-4">
        <GentleTalkLogo size="md" />
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium border ${
            feedback.mode === 'live'
              ? 'border-[#C4D5C8] bg-[#EAF0EB] text-[#223D31]'
              : 'border-[#E2CCB9] bg-[#F6EDE6] text-[#7D4D2B]'
          }`}
        >
          {feedback.mode === 'live' ? 'Live AI Feedback' : 'Local Demo Feedback'}
        </span>
      </header>

      <main className="flex-1 w-full max-w-5xl mx-auto px-5 sm:px-8 py-6 sm:py-10 space-y-6">
        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          className="rounded-[28px] border border-[#E5DEC9] bg-white p-6 sm:p-8 shadow-calm"
        >
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
            <div className="space-y-2 max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-[0.1em] text-[#4E6B57]">
                Learning reflection · Margaret
              </p>
              <h1 className="font-editorial text-3xl sm:text-4xl font-medium text-[#223D31]">
                {heading}
              </h1>
              <p className="text-[15px] leading-relaxed text-[#3F4742]">
                {feedback.overall_summary}
              </p>
            </div>

            <div className="flex sm:flex-col items-start sm:items-end gap-2 shrink-0 text-xs text-[#565F59]">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F1ECE3] px-3 py-1 font-medium text-[#223D31]">
                <Clock className="h-3.5 w-3.5 text-[#5C7C66]" aria-hidden="true" />
                {formatDuration(feedback.duration_seconds)}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F1ECE3] px-3 py-1 font-medium text-[#223D31]">
                <MessageCircle className="h-3.5 w-3.5 text-[#5C7C66]" aria-hidden="true" />
                {feedback.student_turns} student {feedback.student_turns === 1 ? 'turn' : 'turns'}
              </span>
            </div>
          </div>

          {feedback.respectful_refusal_note && (
            <div className="mt-5 flex items-start gap-2.5 rounded-2xl border border-[#C6D8CA] bg-[#EEF4EF] p-4 text-sm text-[#223D31]">
              <HeartHandshake className="h-4 w-4 shrink-0 mt-0.5 text-[#426E50]" aria-hidden="true" />
              <p className="leading-relaxed">{feedback.respectful_refusal_note}</p>
            </div>
          )}
        </motion.section>

        {/* Three mandatory category cards */}
        <section aria-label="Assessment categories" className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {feedback.criteria.map((crit, idx) => (
            <motion.article
              key={crit.category}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: 0.06 * idx }}
              className="rounded-2xl border border-[#DFD9CD] bg-white p-5 shadow-card flex flex-col gap-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-[15px] font-semibold text-[#223D31]">{crit.category}</h2>
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap ${
                    RATING_STYLES[crit.rating]
                  }`}
                >
                  {crit.rating}
                </span>
              </div>
              <p className="text-sm leading-relaxed text-[#3F4742] flex-1">{crit.feedback}</p>
              {crit.evidence_quote && (
                <blockquote className="rounded-xl bg-[#FAF8F4] border border-[#EAE4D8] px-3 py-2 text-xs text-[#4A534D] italic flex items-start gap-2">
                  <MessageSquareQuote
                    className="h-3.5 w-3.5 shrink-0 mt-0.5 text-[#5C7C66]"
                    aria-hidden="true"
                  />
                  <span>&ldquo;{crit.evidence_quote}&rdquo;</span>
                </blockquote>
              )}
            </motion.article>
          ))}
        </section>

        {/* Strength, Improvement, Suggested Phrase */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-2xl border border-[#DFD9CD] bg-white p-5 shadow-card space-y-2">
            <h3 className="inline-flex items-center gap-2 text-sm font-semibold text-[#223D31]">
              <Sparkles className="h-4 w-4 text-[#5C7C66]" aria-hidden="true" />
              One thing you did well
            </h3>
            <p className="text-sm leading-relaxed text-[#3F4742]">{feedback.strength}</p>
          </div>

          <div className="rounded-2xl border border-[#DFD9CD] bg-white p-5 shadow-card space-y-2">
            <h3 className="inline-flex items-center gap-2 text-sm font-semibold text-[#223D31]">
              <Lightbulb className="h-4 w-4 text-[#A86C43]" aria-hidden="true" />
              One improvement opportunity
            </h3>
            <p className="text-sm leading-relaxed text-[#3F4742]">{feedback.improvement}</p>
          </div>
        </section>

        <section className="rounded-2xl border border-[#CFDAD1] bg-[#EEF3EF] p-5 sm:p-6">
          <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#4E6B57] mb-1.5">
            Try saying
          </p>
          <p className="font-editorial text-lg sm:text-xl text-[#223D31] leading-snug">
            &ldquo;{feedback.suggested_phrase}&rdquo;
          </p>
        </section>

        {/* Actions */}
        <div className="flex flex-wrap items-center justify-between gap-4 pt-2 pb-6">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onTryAgain}
              className="inline-flex items-center gap-2 rounded-full bg-[#223D31] px-6 py-3 text-sm font-medium text-[#FAF8F4] shadow-calm hover:bg-[#1A3026] transition-colors"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Try Again
            </button>
            <button
              type="button"
              onClick={onStartNew}
              className="inline-flex items-center gap-2 rounded-full border border-[#DFD9CD] bg-white px-6 py-3 text-sm font-medium text-[#223D31] hover:bg-[#F1ECE3] transition-colors"
            >
              Start New Session
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <p className="inline-flex items-center gap-1.5 text-xs text-[#6B746E]">
            <ShieldCheck className="h-3.5 w-3.5 text-[#5C7C66]" aria-hidden="true" />
            Fictional simulation · No data saved permanently
          </p>
        </div>
      </main>
    </div>
  )
}
