import { useCallback, useMemo, useState } from 'react'
import ExamSetup from '@/components/exam/ExamSetup'
import ExamRunner from '@/components/exam/ExamRunner'
import ExamResults, { type DomainScore } from '@/components/exam/ExamResults'
import { EXAM_SPECS, type ExamSpec } from '@/lib/exam/blueprint'
import { buildExam, type ExamItem } from '@/lib/exam/buildExam'
import { checkAnswer } from '@/lib/answerChecker'
import { trpc } from '@/providers/trpc'
import { useAuth } from '@/hooks/useAuth'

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
  const { isAuthenticated } = useAuth()
  const [spec, setSpec] = useState<ExamSpec>(EXAM_SPECS[0])
  const [phase, setPhase] = useState<Phase>('setup')
  const [items, setItems] = useState<ExamItem[]>([])
  const [timeLimitSec, setTimeLimitSec] = useState<number | null>(null)
  const [answers, setAnswers] = useState<Record<number, string>>({})
  const [secondsUsed, setSecondsUsed] = useState(0)
  const [localHistory, setLocalHistory] = useState<ExamAttempt[]>(loadHistory)

  // Signed-in users get cross-device history from the server; guests use
  // localStorage. Server rows are mapped into the local ExamAttempt shape.
  const serverAttempts = trpc.exam.getMyAttempts.useQuery(undefined, { enabled: isAuthenticated })
  const saveAttemptMutation = trpc.exam.saveAttempt.useMutation()
  const history = useMemo<ExamAttempt[]>(() => {
    if (isAuthenticated && serverAttempts.data) {
      return serverAttempts.data.map((r) => ({
        subject: r.subject,
        date: typeof r.createdAt === 'string' ? r.createdAt : new Date(r.createdAt).toISOString(),
        seed: 0,
        score: r.score,
        total: r.total,
        pct: (r.score / r.total) * 100,
        secondsUsed: r.secondsUsed,
        timed: r.timed,
      }))
    }
    return localHistory
  }, [isAuthenticated, serverAttempts.data, localHistory])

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
    const scores: Record<string, DomainScore> = {}
    for (const key of Object.keys(spec.domains)) scores[key] = { correct: 0, total: 0 }
    for (const it of items) {
      scores[it.domain].total++
      if (correctMap[it.n]) scores[it.domain].correct++
    }
    return scores
  }, [items, correctMap, spec])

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
      setLocalHistory(loadHistory())
      // Persist to the account when signed in (cross-device history + teacher
      // visibility). Failure never blocks the score report.
      if (isAuthenticated) {
        const domains: Record<string, DomainScore> = {}
        for (const it of items) {
          if (!domains[it.domain]) domains[it.domain] = { correct: 0, total: 0 }
          domains[it.domain].total++
          const ua = finalAnswers[it.n]
          const ok =
            ua &&
            (it.problem.itemType === 'MC' && it.problem.choices
              ? ua === it.problem.answer
              : checkAnswer(ua, it.problem.answer).correct)
          if (ok) domains[it.domain].correct++
        }
        saveAttemptMutation.mutate(
          {
            subject: spec.subject,
            score,
            total: items.length,
            domainScores: domains,
            secondsUsed: used,
            timed: timeLimitSec != null,
          },
          { onSettled: () => serverAttempts.refetch() },
        )
      }
      setAnswers(finalAnswers)
      setSecondsUsed(used)
      setPhase('results')
      window.scrollTo(0, 0)
    },
    [items, spec.subject, timeLimitSec, isAuthenticated, saveAttemptMutation, serverAttempts],
  )

  const exitToSetup = useCallback(() => {
    setPhase('setup')
    setItems([])
    setAnswers({})
    window.scrollTo(0, 0)
  }, [])

  return (
    <div className="container-mathgen py-10">
      {phase === 'setup' && (
        <ExamSetup specs={EXAM_SPECS} spec={spec} onSelectSpec={setSpec} history={history} onStart={startExam} />
      )}
      {phase === 'running' && (
        <ExamRunner items={items} timeLimitSec={timeLimitSec} onFinish={finishExam} onExit={exitToSetup} />
      )}
      {phase === 'results' && (
        <ExamResults
          items={items}
          answers={answers}
          correctMap={correctMap}
          domainScores={domainScores}
          domainLabels={spec.domains}
          secondsUsed={secondsUsed}
          timed={timeLimitSec != null}
          onRetake={() => startExam(timeLimitSec == null ? null : timeLimitSec / 60)}
          onExit={exitToSetup}
        />
      )}
    </div>
  )
}
