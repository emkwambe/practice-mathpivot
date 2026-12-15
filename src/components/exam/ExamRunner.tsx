import { useEffect, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { ChevronLeft, ChevronRight, Flag, LayoutGrid, Pause, Play, X } from 'lucide-react'
import MathDisplay from '@/components/MathDisplay'
import McChoices from '@/components/generator/McChoices'
import type { ExamItem } from '@/lib/exam/buildExam'

interface ExamRunnerProps {
  items: ExamItem[]
  /** Total seconds allowed; null = untimed (count up). */
  timeLimitSec: number | null
  onFinish: (answers: Record<number, string>, secondsUsed: number) => void
  onExit: () => void
}

function formatClock(totalSec: number): string {
  const m = Math.floor(totalSec / 60)
  const s = totalSec % 60
  return `${m}:${String(s).padStart(2, '0')}`
}

export default function ExamRunner({ items, timeLimitSec, onFinish, onExit }: ExamRunnerProps) {
  const [index, setIndex] = useState(0)
  const [answers, setAnswers] = useState<Record<number, string>>({})
  const [flagged, setFlagged] = useState<Set<number>>(new Set())
  const [elapsed, setElapsed] = useState(0)
  const [paused, setPaused] = useState(false)
  const [gridOpen, setGridOpen] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const finishedRef = useRef(false)

  const item = items[index]
  const n = item.n
  const isMC = item.problem.itemType === 'MC' && !!item.problem.choices
  const unansweredCount = items.filter((it) => !answers[it.n]).length

  // Timer — counts down when timed, up when untimed. Auto-submits at zero.
  useEffect(() => {
    if (paused || finishedRef.current) return
    const t = setInterval(() => {
      setElapsed((e) => {
        const next = e + 1
        if (timeLimitSec != null && next >= timeLimitSec) {
          clearInterval(t)
          finishedRef.current = true
          onFinish(answersRef.current, timeLimitSec)
        }
        return next
      })
    }, 1000)
    return () => clearInterval(t)
  }, [paused, timeLimitSec, onFinish])

  // Keep a live ref of answers for the auto-submit closure.
  const answersRef = useRef(answers)
  answersRef.current = answers

  // Focus the GR input when moving between items.
  useEffect(() => {
    if (!isMC) inputRef.current?.focus()
  }, [index, isMC])

  const remaining = timeLimitSec != null ? Math.max(0, timeLimitSec - elapsed) : elapsed
  const lowTime = timeLimitSec != null && remaining <= 300

  const setAnswer = (value: string) => setAnswers((prev) => ({ ...prev, [n]: value }))

  const toggleFlag = () =>
    setFlagged((prev) => {
      const next = new Set(prev)
      if (next.has(n)) next.delete(n)
      else next.add(n)
      return next
    })

  const goTo = (i: number) => {
    setIndex(Math.max(0, Math.min(items.length - 1, i)))
    setGridOpen(false)
  }

  const sectionLabel = item.calculator === 'inactive' ? 'Calculator inactive' : 'Calculator active'

  const grSanitize = (raw: string) => raw.replace(/[^0-9.\-/]/g, '').slice(0, 12)

  return (
    <div className="max-w-3xl mx-auto">
      {/* Sticky exam header */}
      <div className="sticky top-[72px] z-40 -mx-4 px-4 py-3 mb-6 bg-[rgba(5,5,5,0.92)] backdrop-blur-[12px] border-b border-[#1F1F1F]">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="text-white font-semibold whitespace-nowrap">Item {n} of {items.length}</span>
            <span
              className={`hidden sm:inline-block text-[0.72rem] font-semibold uppercase tracking-[0.08em] px-2.5 py-1 rounded-md ${
                item.calculator === 'inactive' ? 'bg-[rgba(227,6,20,0.15)] text-[#FF6B76]' : 'bg-[rgba(34,197,94,0.12)] text-[#22C55E]'
              }`}
            >
              {sectionLabel}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPaused(true)}
              className="p-2 rounded-lg border border-[#1F1F1F] text-[#8A8A8A] hover:text-white hover:border-[#C9A86C] transition-colors"
              aria-label="Pause exam"
            >
              <Pause size={16} />
            </button>
            <div className={`font-mono text-[1.05rem] font-semibold tabular-nums ${lowTime ? 'text-[#E30614]' : 'text-white'}`}>
              {formatClock(remaining)}
            </div>
          </div>
        </div>
        {/* progress bar */}
        <div className="h-1 mt-3 rounded-full bg-[#1F1F1F] overflow-hidden">
          <div
            className="h-full bg-[#C9A86C] transition-all duration-300"
            style={{ width: `${(items.filter((it) => answers[it.n]).length / items.length) * 100}%` }}
          />
        </div>
      </div>

      {/* Item card */}
      <AnimatePresence mode="wait">
        <motion.div
          key={n}
          initial={{ opacity: 0, x: 12 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -12 }}
          transition={{ duration: 0.2 }}
          className="rounded-2xl border border-[#1F1F1F] bg-[#0A0A0A] p-6 sm:p-8 mb-6"
        >
          <div className="flex items-start justify-between gap-3 mb-4">
            <span className="text-[0.78rem] font-semibold uppercase tracking-[0.1em] text-[#8A8A8A]">
              {isMC ? 'Multiple choice' : 'Gridded response'}
            </span>
            <button
              type="button"
              onClick={toggleFlag}
              className={`inline-flex items-center gap-1.5 text-[0.78rem] font-semibold px-2.5 py-1 rounded-md border transition-colors ${
                flagged.has(n)
                  ? 'border-[#E30614] text-[#FF6B76] bg-[rgba(227,6,20,0.12)]'
                  : 'border-[#1F1F1F] text-[#8A8A8A] hover:text-white hover:border-[#C9A86C]'
              }`}
            >
              <Flag size={13} />
              {flagged.has(n) ? 'Flagged' : 'Flag'}
            </button>
          </div>

          {item.problem.context && (
            <p className="text-[#D4D4D4] text-[0.95rem] leading-relaxed mb-4">{item.problem.context}</p>
          )}
          <div className="text-white text-[1.1rem] leading-relaxed mb-2 overflow-x-auto">
            <MathDisplay latex={item.problem.question} displayMode={!item.problem.context} />
          </div>
          {item.problem.stemSvg && (
            <div
              className="my-4 flex justify-center text-white"
              // SVGs are built by our own generators (svg.ts), not user input
              dangerouslySetInnerHTML={{ __html: item.problem.stemSvg }}
            />
          )}

          <div className="mt-6">
            {isMC ? (
              <McChoices
                choices={item.problem.choices!}
                svgChoices={item.problem.svgChoices}
                selected={answers[n] ?? null}
                onSelect={(c) => setAnswer(answers[n] === c ? '' : c)}
              />
            ) : (
              <div>
                <label htmlFor="gr-input" className="block text-[0.8rem] text-[#8A8A8A] mb-2">
                  Type your answer (numbers, decimal point, minus sign, or fraction slash)
                </label>
                <input
                  id="gr-input"
                  ref={inputRef}
                  type="text"
                  inputMode="decimal"
                  value={answers[n] ?? ''}
                  onChange={(e) => setAnswer(grSanitize(e.target.value))}
                  placeholder="e.g. 3.5 or -2/3"
                  className="w-full max-w-xs rounded-xl border-2 border-[#1F1F1F] bg-[#111111] px-4 py-3 text-white text-[1.1rem] font-mono focus:border-[#C9A86C] focus:outline-none transition-colors"
                />
              </div>
            )}
          </div>
        </motion.div>
      </AnimatePresence>

      {/* Footer controls */}
      <div className="flex items-center justify-between gap-3 mb-24">
        <button
          type="button"
          onClick={() => goTo(index - 1)}
          disabled={index === 0}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#1F1F1F] px-4 py-2.5 text-[0.9rem] font-semibold text-white hover:border-[#C9A86C] transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <ChevronLeft size={16} /> Prev
        </button>
        <button
          type="button"
          onClick={() => setGridOpen(true)}
          className="inline-flex items-center gap-2 rounded-xl border border-[#1F1F1F] px-4 py-2.5 text-[0.9rem] font-semibold text-[#C9A86C] hover:border-[#C9A86C] transition-colors"
        >
          <LayoutGrid size={16} /> All items
        </button>
        {index < items.length - 1 ? (
          <button
            type="button"
            onClick={() => goTo(index + 1)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#1F1F1F] px-4 py-2.5 text-[0.9rem] font-semibold text-white hover:border-[#C9A86C] transition-colors"
          >
            Next <ChevronRight size={16} />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#E30614] px-5 py-2.5 text-[0.9rem] font-semibold text-white hover:bg-[#FF1A2E] transition-colors"
          >
            Finish exam
          </button>
        )}
      </div>

      {/* Item navigator overlay */}
      <AnimatePresence>
        {gridOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[60] bg-[rgba(0,0,0,0.75)] backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setGridOpen(false)}
          >
            <motion.div
              initial={{ scale: 0.95, y: 12 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 12 }}
              className="w-full max-w-lg rounded-2xl border border-[#1F1F1F] bg-[#0A0A0A] p-6"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-white font-semibold">Item navigator</h3>
                <button type="button" onClick={() => setGridOpen(false)} className="text-[#8A8A8A] hover:text-white" aria-label="Close navigator">
                  <X size={18} />
                </button>
              </div>
              <div className="grid grid-cols-5 sm:grid-cols-10 gap-2 mb-4">
                {items.map((it, i) => {
                  const isAnswered = !!answers[it.n]
                  const isFlagged = flagged.has(it.n)
                  const isCurrent = i === index
                  return (
                    <button
                      key={it.n}
                      type="button"
                      onClick={() => goTo(i)}
                      className={`relative aspect-square rounded-lg text-[0.85rem] font-semibold transition-colors ${
                        isCurrent
                          ? 'bg-[#C9A86C] text-black'
                          : isAnswered
                            ? 'bg-[rgba(201,168,108,0.18)] text-[#C9A86C] border border-[#C9A86C]'
                            : 'bg-[#111111] text-[#8A8A8A] border border-[#1F1F1F] hover:border-[#C9A86C]'
                      }`}
                    >
                      {it.n}
                      {isFlagged && <span className="absolute top-0.5 right-0.5 w-1.5 h-1.5 rounded-full bg-[#E30614]" />}
                    </button>
                  )
                })}
              </div>
              <div className="flex items-center justify-between">
                <div className="flex gap-4 text-[0.75rem] text-[#8A8A8A]">
                  <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-[rgba(201,168,108,0.4)]" /> Answered</span>
                  <span className="flex items-center gap-1.5"><span className="w-1.5 h-1.5 rounded-full bg-[#E30614]" /> Flagged</span>
                </div>
                <button
                  type="button"
                  onClick={() => { setGridOpen(false); setConfirmOpen(true) }}
                  className="rounded-lg bg-[#E30614] px-4 py-2 text-[0.85rem] font-semibold text-white hover:bg-[#FF1A2E] transition-colors"
                >
                  Finish exam
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Finish confirmation */}
      <AnimatePresence>
        {confirmOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[70] bg-[rgba(0,0,0,0.75)] backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setConfirmOpen(false)}
          >
            <motion.div
              initial={{ scale: 0.95, y: 12 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 12 }}
              className="w-full max-w-md rounded-2xl border border-[#1F1F1F] bg-[#0A0A0A] p-6"
              onClick={(e) => e.stopPropagation()}
            >
              <h3 className="text-white font-semibold text-[1.1rem] mb-2">Submit exam?</h3>
              <p className="text-[#8A8A8A] text-[0.9rem] mb-6">
                {unansweredCount > 0
                  ? `You still have ${unansweredCount} unanswered item${unansweredCount === 1 ? '' : 's'}. Unanswered items are scored as incorrect.`
                  : `All ${items.length} items answered. Ready to see your score report?`}
              </p>
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setConfirmOpen(false)}
                  className="flex-1 rounded-xl border border-[#1F1F1F] px-4 py-2.5 text-[0.9rem] font-semibold text-white hover:border-[#C9A86C] transition-colors"
                >
                  Keep working
                </button>
                <button
                  type="button"
                  onClick={() => { finishedRef.current = true; onFinish(answers, elapsed) }}
                  className="flex-1 rounded-xl bg-[#E30614] px-4 py-2.5 text-[0.9rem] font-semibold text-white hover:bg-[#FF1A2E] transition-colors"
                >
                  Submit
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Pause overlay */}
      <AnimatePresence>
        {paused && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[80] bg-[rgba(0,0,0,0.9)] backdrop-blur-md flex items-center justify-center p-4"
          >
            <div className="text-center">
              <Pause size={40} className="text-[#C9A86C] mx-auto mb-4" />
              <h3 className="text-white font-semibold text-[1.25rem] mb-2">Exam paused</h3>
              <p className="text-[#8A8A8A] text-[0.9rem] mb-8">The timer is stopped. Take a breath.</p>
              <div className="flex flex-col sm:flex-row gap-3 justify-center">
                <button
                  type="button"
                  onClick={() => setPaused(false)}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#E30614] px-6 py-3 text-white font-semibold hover:bg-[#FF1A2E] transition-colors"
                >
                  <Play size={16} /> Resume
                </button>
                <button
                  type="button"
                  onClick={onExit}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#1F1F1F] px-6 py-3 text-white font-semibold hover:border-[#E30614] hover:text-[#FF6B76] transition-colors"
                >
                  Exit exam
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
