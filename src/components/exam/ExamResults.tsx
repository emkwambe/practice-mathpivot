import { useState } from 'react'
import { motion } from 'framer-motion'
import { CheckCircle, ChevronDown, RotateCcw, XCircle, MinusCircle, Award } from 'lucide-react'
import MathDisplay from '@/components/MathDisplay'
import { DOMAIN_LABELS, type ExamDomain } from '@/lib/exam/blueprint'
import type { ExamItem } from '@/lib/exam/buildExam'

export interface DomainScore {
  correct: number
  total: number
}

interface ExamResultsProps {
  items: ExamItem[]
  answers: Record<number, string>
  /** Per-item correctness, computed by the caller. */
  correctMap: Record<number, boolean>
  domainScores: Record<ExamDomain, DomainScore>
  secondsUsed: number
  timed: boolean
  onRetake: () => void
  onExit: () => void
}

function verdict(pct: number): { label: string; color: string } {
  if (pct >= 80) return { label: 'Excellent — well above the proficiency bar', color: '#22C55E' }
  if (pct >= 70) return { label: 'On track — keep sharpening weak domains', color: '#C9A86C' }
  if (pct >= 50) return { label: 'Building — targeted practice recommended', color: '#E8A33D' }
  return { label: 'Foundations first — review worked solutions below', color: '#E30614' }
}

function AnswerValue({ text }: { text: string }) {
  if (text.includes('\\') || text.includes('^') || text.includes('_{')) {
    return <MathDisplay latex={text} displayMode={false} />
  }
  return <span className="font-mono">{text}</span>
}

export default function ExamResults({
  items,
  answers,
  correctMap,
  domainScores,
  secondsUsed,
  timed,
  onRetake,
  onExit,
}: ExamResultsProps) {
  const score = items.filter((it) => correctMap[it.n]).length
  const pct = (score / items.length) * 100
  const v = verdict(pct)
  const [openItems, setOpenItems] = useState<Set<number>>(new Set())
  const [showOnlyWrong, setShowOnlyWrong] = useState(false)

  const visibleItems = showOnlyWrong ? items.filter((it) => !correctMap[it.n]) : items

  const toggleItem = (n: number) =>
    setOpenItems((prev) => {
      const next = new Set(prev)
      if (next.has(n)) next.delete(n)
      else next.add(n)
      return next
    })

  return (
    <div className="max-w-3xl mx-auto">
      {/* Score hero */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="rounded-2xl border border-[#1F1F1F] bg-[#0A0A0A] p-8 mb-6 text-center"
      >
        <Award size={36} className="mx-auto mb-3" style={{ color: v.color }} />
        <div className="font-display text-[3rem] leading-none text-white mb-1">
          {score}<span className="text-[#8A8A8A] text-[1.75rem]">/{items.length}</span>
        </div>
        <div className="font-semibold text-[1.25rem] mb-1" style={{ color: v.color }}>{Math.round(pct)}%</div>
        <p className="text-[#B0B0B0] text-[0.95rem] mb-1">{v.label}</p>
        <p className="text-[#666] text-[0.8rem]">
          {timed ? `Completed in ${Math.floor(secondsUsed / 60)} min ${secondsUsed % 60}s` : 'Untimed session'} · Practice-exam estimate, not an official EOC prediction
        </p>
      </motion.div>

      {/* Domain breakdown */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.1 }}
        className="rounded-2xl border border-[#1F1F1F] bg-[#0A0A0A] p-6 mb-6"
      >
        <h2 className="text-white font-semibold mb-4">Score by domain</h2>
        <div className="space-y-4">
          {(Object.keys(domainScores) as ExamDomain[]).map((d) => {
            const { correct, total } = domainScores[d]
            const dpct = total > 0 ? (correct / total) * 100 : 0
            return (
              <div key={d}>
                <div className="flex justify-between text-[0.85rem] mb-1.5">
                  <span className="text-[#D4D4D4] font-medium">{DOMAIN_LABELS[d]}</span>
                  <span className="text-[#8A8A8A]">{correct}/{total} · {Math.round(dpct)}%</span>
                </div>
                <div className="h-2 rounded-full bg-[#1F1F1F] overflow-hidden">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${dpct}%` }}
                    transition={{ duration: 0.6, delay: 0.2 }}
                    className="h-full rounded-full"
                    style={{ background: dpct >= 70 ? '#22C55E' : dpct >= 50 ? '#C9A86C' : '#E30614' }}
                  />
                </div>
              </div>
            )
          })}
        </div>
      </motion.div>

      {/* Actions */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.18 }}
        className="flex flex-col sm:flex-row gap-3 mb-8"
      >
        <button
          type="button"
          onClick={onRetake}
          className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-[#E30614] px-6 py-3.5 text-white font-semibold hover:bg-[#FF1A2E] transition-colors"
        >
          <RotateCcw size={17} /> New exam (fresh questions)
        </button>
        <button
          type="button"
          onClick={onExit}
          className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl border border-[#1F1F1F] px-6 py-3.5 text-white font-semibold hover:border-[#C9A86C] transition-colors"
        >
          Back to setup
        </button>
      </motion.div>

      {/* Item review */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.26 }}
      >
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-white font-semibold">Review every item</h2>
          <label className="flex items-center gap-2 text-[0.85rem] text-[#8A8A8A] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={showOnlyWrong}
              onChange={(e) => setShowOnlyWrong(e.target.checked)}
              className="accent-[#E30614] w-4 h-4"
            />
            Missed only
          </label>
        </div>
        <div className="space-y-3 mb-24">
          {visibleItems.map((it) => {
            const correct = correctMap[it.n]
            const userAnswer = answers[it.n]
            const open = openItems.has(it.n)
            return (
              <div key={it.n} className="rounded-xl border border-[#1F1F1F] bg-[#0A0A0A] overflow-hidden">
                <button
                  type="button"
                  onClick={() => toggleItem(it.n)}
                  className="w-full flex items-center gap-3 px-4 py-3.5 text-left hover:bg-[#111111] transition-colors"
                >
                  {correct ? (
                    <CheckCircle size={18} className="text-[#22C55E] shrink-0" />
                  ) : userAnswer ? (
                    <XCircle size={18} className="text-[#E30614] shrink-0" />
                  ) : (
                    <MinusCircle size={18} className="text-[#666] shrink-0" />
                  )}
                  <span className="text-[#8A8A8A] text-[0.85rem] font-mono shrink-0">#{it.n}</span>
                  <span className="text-[0.78rem] uppercase tracking-[0.06em] text-[#666] shrink-0 hidden sm:inline">
                    {DOMAIN_LABELS[it.domain]}
                  </span>
                  <span className="flex-1" />
                  <span className="text-[0.85rem] text-[#B0B0B0]">
                    {userAnswer ? <AnswerValue text={userAnswer} /> : <span className="text-[#666]">—</span>}
                  </span>
                  <ChevronDown size={16} className={`text-[#8A8A8A] shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
                </button>
                {open && (
                  <div className="px-4 pb-5 pt-1 border-t border-[#1F1F1F]">
                    {it.problem.context && (
                      <p className="text-[#B0B0B0] text-[0.9rem] leading-relaxed mt-3 mb-2">{it.problem.context}</p>
                    )}
                    <div className="text-white my-3 overflow-x-auto">
                      <MathDisplay latex={it.problem.question} displayMode={!it.problem.context} />
                    </div>
                    {it.problem.stemSvg && (
                      <div className="my-3 flex justify-center text-white" dangerouslySetInnerHTML={{ __html: it.problem.stemSvg }} />
                    )}
                    <div className="flex flex-wrap gap-x-6 gap-y-1 text-[0.9rem] mb-4">
                      <span className="text-[#8A8A8A]">
                        Your answer:{' '}
                        <span className={correct ? 'text-[#22C55E]' : 'text-[#E30614]'}>
                          {userAnswer ? <AnswerValue text={userAnswer} /> : 'no answer'}
                        </span>
                      </span>
                      <span className="text-[#8A8A8A]">
                        Correct answer: <span className="text-[#22C55E]"><AnswerValue text={it.problem.answer} /></span>
                      </span>
                    </div>
                    {it.problem.steps.length > 0 && (
                      <div className="rounded-lg bg-[#111111] border border-[#1F1F1F] p-4 space-y-3">
                        <div className="text-[0.75rem] font-semibold uppercase tracking-[0.1em] text-[#C9A86C]">Worked solution</div>
                        {it.problem.steps.map((s) => (
                          <div key={s.number}>
                            <p className="text-[#B0B0B0] text-[0.85rem] mb-1">{s.number}. {s.description}</p>
                            {s.math && (
                              <div className="text-white overflow-x-auto pl-4">
                                <MathDisplay latex={s.math} displayMode={false} />
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </motion.div>
    </div>
  )
}
