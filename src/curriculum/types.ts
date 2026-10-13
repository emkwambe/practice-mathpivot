// Curriculum schema — a course's scope-and-sequence (units → lessons) that
// powers the Learn page curriculum browser. Source JSONs (e.g.
// Math_Fundamentals.v1.json) are validated and normalized by
// import_curriculum.ts; the emitted files live next to this file and are
// re-validated on every push by validate_curriculum.ts (part of verify:full).

import { z } from 'zod'

/** Standards we know how to badge. Raw string is always preserved. */
export const standardSchema = z
  .string()
  .min(3)
  .max(120)

export const workedExampleStepSchema = z.object({
  description: z.string().min(1),
  /** LaTeX (KaTeX) for the step; may be empty for prose-only steps. */
  math: z.string(),
})

export const workedExampleSchema = z.object({
  problem: z.string().min(1), // LaTeX or plain text
  problemDescription: z.string().optional(),
  steps: z.array(workedExampleStepSchema).min(1),
  finalAnswer: z.string().min(1),
})

/** A TikZ diagram pre-rendered to SVG at import time (node-tikzjax). */
export const tikzDiagramSchema = z.object({
  caption: z.string().optional(),
  /** Pre-rendered SVG markup (from TikZ source — never hand-authored). */
  svg: z.string().min(20),
})

/** Tier-2 rich content, attached lesson-by-lesson over time. */
export const lessonContentSchema = z.object({
  explanation: z.string().optional(),
  keyFormula: z
    .object({
      label: z.string().min(1),
      formula: z.string().min(1), // LaTeX
      explanation: z.string(),
    })
    .optional(),
  diagrams: z.array(tikzDiagramSchema).optional(),
  workedExamples: z.array(workedExampleSchema).optional(),
  tips: z.array(z.string().min(1)).optional(),
})

export const lessonSchema = z.object({
  /** Stable coded id, e.g. "MF.FB.1.1". Unique within the course. */
  id: z.string().regex(/^[A-Z0-9]+(\.[A-Z0-9]+)+$/, 'lesson id must be dotted code like MF.FB.1.1'),
  concept: z.string().min(1),
  /** Atomic skills, split from the source's "Key Skills" field. */
  skills: z.array(z.string().min(1)).min(1),
  standard: standardSchema,
  /** Generator technique enabling "Practice this skill"; absent = coming soon. */
  techniqueId: z.string().optional(),
  content: lessonContentSchema.optional(),
})

export const unitSchema = z.object({
  title: z.string().min(1),
  lessons: z.array(lessonSchema).min(1),
})

export const courseCurriculumSchema = z.object({
  /** Matches the course picker id when possible, e.g. "math-fundamentals". */
  courseId: z.string().regex(/^[a-z0-9-]+$/),
  name: z.string().min(1),
  /** Source file version tag, e.g. "v1". */
  version: z.string().min(1),
  standardsFramework: z.string().min(1), // e.g. "CCSS", "NCSCOS"
  units: z.array(unitSchema).min(1),
})

export type WorkedExampleStep = z.infer<typeof workedExampleStepSchema>
export type WorkedExample = z.infer<typeof workedExampleSchema>
export type TikZDiagram = z.infer<typeof tikzDiagramSchema>
export type LessonContent = z.infer<typeof lessonContentSchema>
export type Lesson = z.infer<typeof lessonSchema>
export type Unit = z.infer<typeof unitSchema>
export type CourseCurriculum = z.infer<typeof courseCurriculumSchema>

/** Extract the short display code from a full standard string, e.g.
 *  "CCSS.MATH.CONTENT.3.OA.A.1" → "3.OA.A.1". Falls back to the raw string. */
export function shortStandardCode(raw: string): string {
  const m = raw.match(/CONTENT\.(.+)$/)
  return m ? m[1] : raw
}
