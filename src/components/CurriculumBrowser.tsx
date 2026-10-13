import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Check, ChevronDown, BookOpen, Lightbulb, Target, Zap } from 'lucide-react'
import MathDisplay from '@/components/MathDisplay'
import { curriculumCount, shortStandardCode } from '@/curriculum'
import type { CourseCurriculum, Lesson } from '@/curriculum'

const easeOutExpo = [0.16, 1, 0.3, 1] as [number, number, number, number]

/* ─────────────────────── lesson detail ─────────────────────── */

function LessonDetail({ lesson }: { lesson: Lesson }) {
  const c = lesson.content
  return (
    <motion.div
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: 'auto' }}
      exit={{ opacity: 0, height: 0 }}
      transition={{ duration: 0.35, ease: easeOutExpo }}
      className="overflow-hidden"
    >
      <div className="px-5 pb-6 pt-1 border-t border-[#1F1F1F] mt-1 space-y-6">
        {/* Key skills */}
        <div>
          <div className="flex items-center gap-2 text-[#C9A86C] text-sm font-semibold mb-3 mt-4">
            <Target size={14} /> Key skills
          </div>
          <ul className="space-y-2">
            {lesson.skills.map((s, i) => (
              <li key={i} className="flex items-start gap-2.5 text-[#B5B5B5] text-[0.95rem] leading-relaxed">
                <Check size={15} className="text-[#C9A86C] mt-1 shrink-0" />
                <span>{s}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Explanation */}
        {c?.explanation && (
          <p className="text-[#B5B5B5] text-[0.95rem] leading-[1.75]">{c.explanation}</p>
        )}

        {/* Key formula */}
        {c?.keyFormula && (
          <div className="rounded-xl border border-[rgba(201,168,108,0.25)] bg-[rgba(201,168,108,0.06)] p-5">
            <div className="text-[#C9A86C] text-sm font-semibold mb-3">{c.keyFormula.label}</div>
            <div className="text-white text-lg mb-2 overflow-x-auto">
              <MathDisplay latex={c.keyFormula.formula} displayMode />
            </div>
            <p className="text-[#8A8A8A] text-sm leading-relaxed">{c.keyFormula.explanation}</p>
          </div>
        )}

        {/* TikZ diagrams (pre-rendered SVG — white card so black strokes show) */}
        {c?.diagrams?.map((d, i) => (
          <figure key={i} className="rounded-xl overflow-hidden border border-[#1F1F1F]">
            <div
              className="bg-white p-5 flex justify-center [&_svg]:max-w-full [&_svg]:h-auto"
              dangerouslySetInnerHTML={{ __html: d.svg }}
            />
            {d.caption && (
              <figcaption className="bg-[#111111] px-5 py-3 text-[#8A8A8A] text-sm leading-relaxed">
                {d.caption}
              </figcaption>
            )}
          </figure>
        ))}

        {/* Worked examples */}
        {c?.workedExamples?.map((ex, i) => (
          <div key={i} className="rounded-xl border border-[#1F1F1F] bg-[#0D0D0D] p-5">
            <div className="flex items-center gap-2 text-[#C9A86C] text-sm font-semibold mb-3">
              <BookOpen size={14} /> Worked example {c.workedExamples!.length > 1 ? i + 1 : ''}
            </div>
            {ex.problemDescription && (
              <p className="text-[#B5B5B5] text-sm leading-relaxed mb-2">{ex.problemDescription}</p>
            )}
            <div className="text-white mb-4 overflow-x-auto">
              <MathDisplay latex={ex.problem} displayMode />
            </div>
            <ol className="space-y-3">
              {ex.steps.map((st, j) => (
                <li key={j} className="flex gap-3">
                  <span className="shrink-0 w-6 h-6 rounded-full border border-[#333] text-[#8A8A8A] text-xs flex items-center justify-center mt-0.5">
                    {j + 1}
                  </span>
                  <div className="min-w-0">
                    <p className="text-[#B5B5B5] text-sm leading-relaxed">{st.description}</p>
                    {st.math && (
                      <div className="text-white mt-1 overflow-x-auto">
                        <MathDisplay latex={st.math} displayMode />
                      </div>
                    )}
                  </div>
                </li>
              ))}
            </ol>
            <div className="mt-4 pt-3 border-t border-[#1F1F1F] text-sm">
              <span className="text-[#8A8A8A]">Answer: </span>
              <span className="text-[#C9A86C] font-medium">
                <MathDisplay latex={ex.finalAnswer} />
              </span>
            </div>
          </div>
        ))}

        {/* Tips */}
        {c?.tips && c.tips.length > 0 && (
          <div>
            <div className="flex items-center gap-2 text-[#C9A86C] text-sm font-semibold mb-3">
              <Lightbulb size={14} /> Tips
            </div>
            <ul className="space-y-2">
              {c.tips.map((t, i) => (
                <li key={i} className="text-[#B5B5B5] text-sm leading-relaxed pl-4 relative before:content-['•'] before:absolute before:left-0 before:text-[#C9A86C]">
                  {t}
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Practice link */}
        <div className="pt-2">
          {lesson.techniqueId ? (
            <a
              href={`/practice?technique=${lesson.techniqueId}`}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#C9A86C] text-black text-sm font-semibold hover:bg-[#d9bb82] transition-colors"
            >
              <Zap size={14} /> Practice this skill
            </a>
          ) : (
            <span className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[#1F1F1F] text-[#555] text-sm cursor-not-allowed">
              <Zap size={14} /> Practice coming soon
            </span>
          )}
        </div>
      </div>
    </motion.div>
  )
}

/* ─────────────────────── browser ─────────────────────── */

export default function CurriculumBrowser({ course }: { course: CourseCurriculum }) {
  const [activeUnit, setActiveUnit] = useState(0)
  const [openLesson, setOpenLesson] = useState<string | null>(null)
  const counts = curriculumCount(course)
  const unit = course.units[activeUnit]

  return (
    <div className="flex gap-10">
      {/* Unit sidebar */}
      <aside className="hidden lg:block w-[280px] shrink-0">
        <div className="sticky top-24 space-y-1">
          <div className="text-[#555] text-xs uppercase tracking-[0.12em] mb-3">
            {counts.units} units · {counts.lessons} lessons · {course.version}
          </div>
          {course.units.map((u, i) => (
            <button
              key={u.title}
              onClick={() => { setActiveUnit(i); setOpenLesson(null) }}
              className={`w-full text-left px-4 py-2.5 rounded-lg border text-sm transition-all duration-200 ${
                i === activeUnit
                  ? 'border-[#C9A86C] bg-[rgba(201,168,108,0.1)] text-[#C9A86C]'
                  : 'border-transparent text-[#8A8A8A] hover:bg-[#111111] hover:text-white'
              }`}
            >
              <span className="block font-medium leading-snug">{u.title}</span>
              <span className="block text-xs opacity-60 mt-0.5">{u.lessons.length} lessons</span>
            </button>
          ))}
        </div>
      </aside>

      {/* Lessons */}
      <div className="flex-1 min-w-0 max-w-[800px]">
        {/* Mobile unit selector */}
        <select
          value={activeUnit}
          onChange={(e) => { setActiveUnit(Number(e.target.value)); setOpenLesson(null) }}
          className="lg:hidden w-full mb-6 px-4 py-3 rounded-lg bg-[#111111] border border-[#1F1F1F] text-white text-sm"
        >
          {course.units.map((u, i) => (
            <option key={u.title} value={i}>{u.title} ({u.lessons.length})</option>
          ))}
        </select>

        <h2 className="font-display text-[1.6rem] text-white mb-1">{unit.title}</h2>
        <p className="text-[#555] text-sm mb-6">{unit.lessons.length} lessons</p>

        <div className="space-y-3">
          {unit.lessons.map((lesson, idx) => {
            const open = openLesson === lesson.id
            const rich = !!lesson.content
            return (
              <motion.div
                key={lesson.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, ease: easeOutExpo, delay: Math.min(idx * 0.03, 0.3) }}
                className={`rounded-xl border bg-[#0A0A0A] transition-colors ${
                  open ? 'border-[rgba(201,168,108,0.4)]' : 'border-[#1F1F1F] hover:border-[#333]'
                }`}
              >
                <button
                  onClick={() => setOpenLesson(open ? null : lesson.id)}
                  className="w-full flex items-center gap-4 px-5 py-4 text-left"
                >
                  <span className="shrink-0 font-mono text-xs text-[#C9A86C] border border-[rgba(201,168,108,0.3)] rounded px-2 py-1">
                    {lesson.id}
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="block text-white text-[0.95rem] font-medium leading-snug">
                      {lesson.concept}
                      {rich && <span className="ml-2 text-[#C9A86C] text-xs align-middle">● full lesson</span>}
                    </span>
                    <span className="block text-[#555] text-xs mt-1">
                      {lesson.skills.length} skill{lesson.skills.length === 1 ? '' : 's'}
                    </span>
                  </span>
                  <span className="shrink-0 font-mono text-xs text-[#8A8A8A] bg-[#111] border border-[#1F1F1F] rounded px-2 py-1">
                    {shortStandardCode(lesson.standard)}
                  </span>
                  <ChevronDown
                    size={16}
                    className={`shrink-0 text-[#555] transition-transform duration-300 ${open ? 'rotate-180' : ''}`}
                  />
                </button>
                <AnimatePresence>{open && <LessonDetail lesson={lesson} />}</AnimatePresence>
              </motion.div>
            )
          })}
        </div>
        <div className="h-20" />
      </div>
    </div>
  )
}
