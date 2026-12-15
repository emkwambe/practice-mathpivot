import { useCallback, useMemo, useState } from 'react'
import ExamSetup from '@/components/exam/ExamSetup'
import ExamRunner from '@/components/exam/ExamRunner'
import ExamResults, { type DomainScore } from '@/components/exam/ExamResults'
import { EXAM_SPECS, type ExamDomain } from '@/lib/exam/blueprint'
import { buildExam, type ExamItem } from '@/lib/exam/buildExam'
import { checkAnswer } from '@/lib/answerChecker'

export interface ExamAttempt {
  subject: string
  date: string
  seed: number
  score: number
  total: number
  pct: number
  secondsUsed: number
  timed: boolean
}

const HISTORY_KEY = 'mathpivot.exam.history'
const MAX_HISTORY = 20

function loadHistory(): ExamAttempt[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function saveAttempt(attempt: ExamAttempt) {
  try {
    const history = [attempt, ...loadHistory()].slice(0, MAX_HISTORY)
    localStorage.setItem(HISTORY_KEY, JSON.stringify(history))
  } catch {
    // storage unavailable — history is a nicety, never block the exam
  }
}

type Phase = 'setup' | 'running' | 'results'

export default function Exam() {
  // v1: Math 1 EOC is the only released-form blueprint. The picker generalizes
  // when Math 3 / EOG blueprints land.
  const spec = EXAM_SPECS[0]

  const [phase, setPhase] = useState<Phase>('setup')
  const [items, setItems] = useState<ExamItem[]>([])
  const [timeLimitSec, setTimeLimitSec] = useState<number | null>(null)
  const [answers, setAnswers] = useState<Record<number, string>>({})
  const [secondsUsed, setSecondsUsed] = useState(0)
  const [history, setHistory] = useState<ExamAttempt[]>(loadHistory)

  const startExam = useCallback(
    (timeLimitMin: number | null) => {
      const seed = Math.floor(Math.random() * 1_000_000_000)
      setItems(buildExam(spec, seed))
      setTimeLimitSec(timeLimitMin == null ? null : timeLimitMin * 60)
      setAnswers({})
      setPhase('running')
      window.scrollTo(0, 0)
    },
    [spec],
  )

  const correctMap = useMemo(() => {
    if (phase !== 'results') return {} as Record<number, boolean>
    const map: Record<number, boolean> = {}
    for (const it of items) {
      const userAnswer = answers[it.n]
      if (!userAnswer) {
        map[it.n] = false
      } else if (it.problem.itemType === 'MC' && it.problem.choices) {
        map[it.n] = userAnswer === it.problem.answer
      } else {
        map[it.n] = checkAnswer(userAnswer, it.problem.answer).correct
      }
    }
    return map
  }, [phase, items, answers])

  const domainScores = useMemo(() => {
    const scores: Record<ExamDomain, DomainScore> = {
      algebra: { correct: 0, total: 0 },
      functions: { correct: 0, total: 0 },
      statistics: { correct: 0, total: 0 },
      geometry: { correct: 0, total: 0 },
    }
    for (const it of items) {
      scores[it.domain].total++
      if (correctMap[it.n]) scores[it.domain].correct++
    }
    return scores
  }, [items, correctMap])

  const finishExam = useCallback(
    (finalAnswers: Record<number, string>, used: number) => {
      // Score immediately for the history record (correctMap memo updates after phase change).
      let score = 0
      for (const it of items) {
        const ua = finalAnswers[it.n]
        if (!ua) continue
        const ok =
          it.problem.itemType === 'MC' && it.problem.choices
            ? ua === it.problem.answer
            : checkAnswer(ua, it.problem.answer).correct
        if (ok) score++
      }
      const attempt: ExamAttempt = {
        subject: spec.subject,
        date: new Date().toISOString(),
        seed: 0,
        score,
        total: items.length,
        pct: (score / items.length) * 100,
        secondsUsed: used,
        timed: timeLimitSec != null,
      }
      saveAttempt(attempt)
      setHistory(loadHistory())
      setAnswers(finalAnswers)
      setSecondsUsed(used)
      setPhase('results')
      window.scrollTo(0, 0)
    },
    [items, spec.subject, timeLimitSec],
  )

  const exitToSetup = useCallback(() => {
    setPhase('setup')
    setItems([])
    setAnswers({})
    window.scrollTo(0, 0)
  }, [])

  return (
    <div className="container-mathgen py-10">
      {phase === 'setup' && <ExamSetup spec={spec} history={history} onStart={startExam} />}
      {phase === 'running' && (
        <ExamRunner items={items} timeLimitSec={timeLimitSec} onFinish={finishExam} onExit={exitToSetup} />
      )}
      {phase === 'results' && (
        <ExamResults
          items={items}
          answers={answers}
          correctMap={correctMap}
          domainScores={domainScores}
          secondsUsed={secondsUsed}
          timed={timeLimitSec != null}
          onRetake={() => startExam(timeLimitSec == null ? null : timeLimitSec / 60)}
          onExit={exitToSetup}
        />
      )}
    </div>
  )
}
