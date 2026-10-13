// Curriculum registry — every imported course curriculum appears here and
// becomes available to the Learn page curriculum browser automatically.

import mathFundamentals from './math-fundamentals.json'
import type { CourseCurriculum } from './types'

export const CURRICULUMS: Record<string, CourseCurriculum> = {
  'math-fundamentals': mathFundamentals as CourseCurriculum,
}

export function getCurriculum(courseId: string): CourseCurriculum | undefined {
  return CURRICULUMS[courseId]
}

export function curriculumCount(course: CourseCurriculum): { units: number; lessons: number } {
  return {
    units: course.units.length,
    lessons: course.units.reduce((n, u) => n + u.lessons.length, 0),
  }
}

export type { CourseCurriculum, Lesson, Unit, LessonContent } from './types'
export { shortStandardCode } from './types'
