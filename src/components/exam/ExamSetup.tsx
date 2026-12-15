import { useState } from 'react'
import { motion } from 'framer-motion'
import { Clock, FileText, Infinity as InfinityIcon, Play, Timer, TrendingUp } from 'lucide-react'
import { DOMAIN_LABELS, type ExamSpec } from '@/lib/exam/blueprint'
import { domainTotals } from '@/lib/exam/buildExam'
import type { ExamAttempt } from '@/pages/Exam'

interface ExamSetupProps {
  spec: ExamSpec
  history: ExamAttempt[]
  onStart: (timeLimitMin: number | null) => void
}

const TIME_OPTIONS: { label: string; minutes: number | null; hint: string }[] = [
  { label: '150 min', minutes: 150, hint: 'Full-length simulation' },
  { label: '90 min', minutes: 90, hint: 'Faster pacing drill' },
  { label: 'Untimed', minutes: null, hint: 'Focus on accuracy' },
]

export default function ExamSetup({ spec, history, onStart }: ExamSetupProps) {
  const [minutes, setMinutes] = useState<number | null>(150)
  const totals = domainTotals(spec)
  const attempts = history.filter((h) => h.subject === spec.subject).slice(0, 5)

  return (
    <div className="max-w-3xl mx-auto">
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
        <p className="text-[0.8rem] font-semibold uppercase tracking-[0.14em] text-[#C9A86C] mb-2">Exam Simulator</p>
        <h1 className="font-display text-[2rem] sm:text-[2.5rem] text-white leading-tight mb-3">{spec.title}</h1>
        <p className="text-[#8A8A8A] text-[0.95rem] leading-relaxed mb-8">
          A full-length practice exam that mirrors the structure of the released NC Math 1 EOC form —
          same item-type mix, domain distribution, and two-section calculator policy.
          Every item is freshly generated and original, so no two exams are the same.
        </p>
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
          {(Object.keys(totals) as (keyof typeof totals)[]).map((d) => (
            <div key={d} className="rounded-xl border border-[#1F1F1F] bg-[#111111] px-4 py-3 text-center">
              <div className="font-display text-[1.5rem] text-[#C9A86C]">{totals[d]}</div>
              <div className="text-[0.75rem] uppercase tracking-[0.08em] text-[#8A8A8A]">{DOMAIN_LABELS[d]}</div>
            </div>
          ))}
        </div>
        <ul className="space-y-2 text-[0.9rem] text-[#B0B0B0]">
          <li className="flex gap-2"><span className="text-[#C9A86C]">•</span> 50 items: multiple choice + gridded numeric response</li>
          <li className="flex gap-2"><span className="text-[#C9A86C]">•</span> Items 1–15: calculator inactive · Items 16–50: calculator active</li>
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
          {TIME_OPTIONS.map((opt) => {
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
