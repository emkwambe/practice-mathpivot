import { useState } from 'react'
import { motion } from 'framer-motion'
import { Clock, FileText, Infinity as InfinityIcon, Play, Timer, TrendingUp } from 'lucide-react'
import type { ExamSpec } from '@/lib/exam/blueprint'
import { domainTotals } from '@/lib/exam/buildExam'
import type { ExamAttempt } from '@/pages/Exam'

interface ExamSetupProps {
  specs: ExamSpec[]
  spec: ExamSpec
  onSelectSpec: (spec: ExamSpec) => void
  history: ExamAttempt[]
  onStart: (timeLimitMin: number | null) => void
}

export default function ExamSetup({ specs, spec, onSelectSpec, history, onStart }: ExamSetupProps) {
  const [minutes, setMinutes] = useState<number | null>(spec.suggestedMinutes)
  const totals = domainTotals(spec)
  const attempts = history.filter((h) => h.subject === spec.subject).slice(0, 5)
  const grCount = spec.blueprint.filter((s) => s.itemType === 'GR').length
  const inactiveCount = spec.blueprint.filter((s) => s.calculator === 'inactive').length

  const timeOptions: { label: string; minutes: number | null; hint: string }[] = [
    { label: `${spec.suggestedMinutes} min`, minutes: spec.suggestedMinutes, hint: 'Full-length simulation' },
    { label: '90 min', minutes: 90, hint: 'Faster pacing drill' },
    { label: 'Untimed', minutes: null, hint: 'Focus on accuracy' },
  ]

  return (
    <div className="max-w-3xl mx-auto">
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
        <p className="text-[0.8rem] font-semibold uppercase tracking-[0.14em] text-[#C9A86C] mb-2">Exam Simulator</p>
        <h1 className="font-display text-[2rem] sm:text-[2.5rem] text-white leading-tight mb-3">{spec.title}</h1>
        <p className="text-[#8A8A8A] text-[0.95rem] leading-relaxed mb-6">{spec.description}</p>
      </motion.div>

      {/* Course picker */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.04 }}
        className="flex flex-wrap gap-2 mb-8"
      >
        {specs.map((s) => {
          const active = s.subject === spec.subject
          return (
            <button
              key={s.subject}
              type="button"
              onClick={() => { onSelectSpec(s); setMinutes(s.suggestedMinutes) }}
              className={`rounded-xl border-2 px-4 py-2.5 text-[0.9rem] font-semibold transition-all duration-200 ${
                active
                  ? 'border-[#C9A86C] bg-[rgba(201,168,108,0.12)] text-white'
                  : 'border-[#1F1F1F] bg-[#111111] text-[#8A8A8A] hover:border-[#C9A86C] hover:text-white'
              }`}
            >
              {s.title.replace(' — Full Practice Exam', '')}
            </button>
          )
        })}
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.08 }}
        className="rounded-2xl border border-[#1F1F1F] bg-[#0A0A0A] p-6 mb-6"
      >
        <div className="flex items-center gap-2 text-white font-semibold mb-4">
          <FileText size={18} className="text-[#C9A86C]" />
          Exam structure
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
          {Object.keys(spec.domains).map((d) => (
            <div key={d} className="rounded-xl border border-[#1F1F1F] bg-[#111111] px-4 py-3 text-center">
              <div className="font-display text-[1.5rem] text-[#C9A86C]">{totals[d]}</div>
              <div className="text-[0.75rem] uppercase tracking-[0.08em] text-[#8A8A8A]">{spec.domains[d]}</div>
            </div>
          ))}
        </div>
        <ul className="space-y-2 text-[0.9rem] text-[#B0B0B0]">
          <li className="flex gap-2"><span className="text-[#C9A86C]">•</span> {spec.blueprint.length} items: {spec.blueprint.length - grCount} multiple choice + {grCount} gridded numeric response</li>
          <li className="flex gap-2"><span className="text-[#C9A86C]">•</span> Items 1–{inactiveCount}: calculator inactive · Items {inactiveCount + 1}–{spec.blueprint.length}: calculator active</li>
          <li className="flex gap-2"><span className="text-[#C9A86C]">•</span> Flag items and jump around with the item navigator</li>
          <li className="flex gap-2"><span className="text-[#C9A86C]">•</span> Full score report with domain breakdown and worked solutions</li>
        </ul>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.16 }}
        className="rounded-2xl border border-[#1F1F1F] bg-[#0A0A0A] p-6 mb-8"
      >
        <div className="flex items-center gap-2 text-white font-semibold mb-4">
          <Timer size={18} className="text-[#C9A86C]" />
          Time limit
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {timeOptions.map((opt) => {
            const active = minutes === opt.minutes
            return (
              <button
                key={opt.label}
                type="button"
                onClick={() => setMinutes(opt.minutes)}
                className={`rounded-xl border-2 px-4 py-3.5 text-left transition-all duration-200 ${
                  active
                    ? 'border-[#C9A86C] bg-[rgba(201,168,108,0.12)]'
                    : 'border-[#1F1F1F] bg-[#111111] hover:border-[#C9A86C]'
                }`}
              >
                <div className="flex items-center gap-2 text-white font-semibold">
                  {opt.minutes === null ? <InfinityIcon size={16} className="text-[#C9A86C]" /> : <Clock size={16} className="text-[#C9A86C]" />}
                  {opt.label}
                </div>
                <div className="text-[0.78rem] text-[#8A8A8A] mt-1">{opt.hint}</div>
              </button>
            )
          })}
        </div>
        <p className="text-[0.75rem] text-[#666] mt-3">Suggested pacing only — not an official testing-time claim.</p>
      </motion.div>

      <motion.button
        type="button"
        onClick={() => onStart(minutes)}
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.24 }}
        className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#E30614] px-6 py-4 text-white text-[1.05rem] font-semibold hover:bg-[#FF1A2E] transition-colors duration-200"
      >
        <Play size={20} />
        Start exam
      </motion.button>

      {attempts.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.32 }}
          className="rounded-2xl border border-[#1F1F1F] bg-[#0A0A0A] p-6 mt-8"
        >
          <div className="flex items-center gap-2 text-white font-semibold mb-4">
            <TrendingUp size={18} className="text-[#C9A86C]" />
            Recent attempts
          </div>
          <div className="space-y-2">
            {attempts.map((a, i) => (
              <div key={i} className="flex items-center justify-between rounded-lg border border-[#1F1F1F] bg-[#111111] px-4 py-2.5 text-[0.9rem]">
                <span className="text-[#8A8A8A]">{new Date(a.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} · {a.timed ? `${Math.round(a.secondsUsed / 60)} min` : 'untimed'}</span>
                <span className={`font-semibold ${a.pct >= 70 ? 'text-[#22C55E]' : a.pct >= 50 ? 'text-[#C9A86C]' : 'text-[#E30614]'}`}>
                  {a.score}/{a.total} ({Math.round(a.pct)}%)
                </span>
              </div>
            ))}
          </div>
        </motion.div>
      )}
    </div>
  )
}
