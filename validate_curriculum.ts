// validate_curriculum.ts — deep-check every curriculum course file under
// src/curriculum/*.json. Runs as part of `pnpm verify:full` so a broken
// lesson, duplicate id, or unrendered TikZ diagram fails CI before it
// reaches a student.

import { readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'
import katex from 'katex'
import { courseCurriculumSchema, shortStandardCode, type CourseCurriculum } from './src/curriculum/types'

let failed = 0

/** Every user-facing LaTeX string must render in KaTeX (same options as MathDisplay). */
function checkLatex(latex: string, where: string) {
  try {
    katex.renderToString(latex, { throwOnError: true, strict: false, trust: true })
  } catch (e) {
    console.error(`  ✗ ${where}: KaTeX error — ${String(e).slice(0, 100)}`)
    failed++
  }
}

const dir = path.join('src', 'curriculum')
const files = readdirSync(dir).filter((f) => f.endsWith('.json'))
if (files.length === 0) {
  console.warn('⚠ no curriculum course files found')
  process.exit(0)
}

for (const file of files) {
  const filePath = path.join(dir, file)
  console.log(`\n── ${file} ──`)
  let course: CourseCurriculum
  try {
    const parsed = courseCurriculumSchema.safeParse(JSON.parse(readFileSync(filePath, 'utf-8')))
    if (!parsed.success) {
      parsed.error.issues.slice(0, 10).forEach((iss) => console.error(`  ✗ ${iss.path.join('.')}: ${iss.message}`))
      failed++
      continue
    }
    course = parsed.data
  } catch (e) {
    console.error(`  ✗ unreadable: ${e}`)
    failed++
    continue
  }

  const ids = new Set<string>()
  let lessons = 0
  let withPractice = 0
  let withContent = 0
  let diagrams = 0

  for (const unit of course.units) {
    for (const lesson of unit.lessons) {
      lessons++
      if (ids.has(lesson.id)) {
        console.error(`  ✗ duplicate lesson id ${lesson.id}`)
        failed++
      }
      ids.add(lesson.id)
      if (lesson.techniqueId) withPractice++
      if (lesson.content) {
        withContent++
        diagrams += lesson.content.diagrams?.length ?? 0
      }
      // Standard strings should badge to something shorter than the raw form
      const short = shortStandardCode(lesson.standard)
      if (short.length === 0) {
        console.error(`  ✗ ${lesson.id}: empty standard code`)
        failed++
      }
      // Diagrams must carry pre-rendered SVG (never raw TikZ only)
      for (const dg of lesson.content?.diagrams ?? []) {
        if (!dg.svg || !dg.svg.includes('<svg')) {
          console.error(`  ✗ ${lesson.id}: diagram missing rendered svg — run render_tikz.ts`)
          failed++
        }
      }
      // All LaTeX must render
      if (lesson.content?.keyFormula) checkLatex(lesson.content.keyFormula.formula, `${lesson.id}.keyFormula`)
      lesson.content?.workedExamples?.forEach((ex, i) => {
        checkLatex(ex.problem, `${lesson.id}.ex${i}.problem`)
        ex.steps.forEach((st, j) => { if (st.math) checkLatex(st.math, `${lesson.id}.ex${i}.step${j}`) })
        checkLatex(ex.finalAnswer, `${lesson.id}.ex${i}.finalAnswer`)
      })
    }
  }

  console.log(`  course: ${course.name} (${course.version}, ${course.standardsFramework})`)
  console.log(`  units: ${course.units.length}, lessons: ${lessons}`)
  console.log(`  rich content: ${withContent}, practice links: ${withPractice}, diagrams: ${diagrams}`)
  for (const u of course.units) {
    const first = u.lessons[0].id
    const last = u.lessons[u.lessons.length - 1].id
    console.log(`    ${u.title.padEnd(42)} ${String(u.lessons.length).padStart(3)} lessons  [${first} … ${last}]`)
  }
}

if (failed > 0) {
  console.error(`\n✗ curriculum validation failed (${failed} problem(s))`)
  process.exit(1)
}
console.log('\n✓ all curriculum courses valid')
