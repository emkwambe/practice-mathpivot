// import_curriculum.ts — import a flat curriculum JSON (Unit Topic /
// Lesson Number / Atomic Concept / Key Skills / Aligned CCSS Standard)
// into a validated CourseCurriculum file under src/curriculum/.
//
// Usage:
//   pnpm exec tsx import_curriculum.ts <source.json> <courseId> <name> <framework>
// Example:
//   pnpm exec tsx import_curriculum.ts DOCS/curriculum/Math_Fundamentals.v1.json \
//     math-fundamentals "Math Fundamentals" CCSS

import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { courseCurriculumSchema, type CourseCurriculum, type Lesson, type Unit } from './src/curriculum/types'

interface SourceRow {
  'Unit Topic': string
  'Lesson Number': string
  'Atomic Concept': string
  'Key Skills': string
  'Aligned CCSS Standard': string
}

function fail(msg: string): never {
  console.error(`✗ ${msg}`)
  process.exit(1)
}

const [sourcePath, courseId, name, framework] = process.argv.slice(2)
if (!sourcePath || !courseId || !name || !framework) {
  fail('usage: tsx import_curriculum.ts <source.json> <courseId> <name> <framework>')
}

const versionMatch = path.basename(sourcePath).match(/\.(v\d+)\.json$/)
const version = versionMatch ? versionMatch[1] : 'v1'

let rows: SourceRow[]
try {
  rows = JSON.parse(readFileSync(sourcePath, 'utf-8'))
} catch (e) {
  fail(`cannot read/parse ${sourcePath}: ${e}`)
}
if (!Array.isArray(rows) || rows.length === 0) fail('source must be a non-empty JSON array')

// ── normalize ────────────────────────────────────────────────────────
const unitOrder: string[] = []
const byUnit = new Map<string, Lesson[]>()
const errors: string[] = []
const seenIds = new Set<string>()

rows.forEach((row, i) => {
  const where = `row ${i + 1} (${row?.['Lesson Number'] ?? '?'})`
  for (const key of ['Unit Topic', 'Lesson Number', 'Atomic Concept', 'Key Skills', 'Aligned CCSS Standard'] as const) {
    if (typeof row?.[key] !== 'string' || row[key].trim() === '') errors.push(`${where}: missing "${key}"`)
  }
  if (errors.length > 0) return

  const id = row['Lesson Number'].trim()
  if (seenIds.has(id)) errors.push(`${where}: duplicate lesson id`)
  seenIds.add(id)

  const skills = row['Key Skills'].split(';').map((s) => s.trim()).filter(Boolean)
  if (skills.length === 0) errors.push(`${where}: no skills after splitting "Key Skills"`)

  const unitTitle = row['Unit Topic'].trim()
  const lesson: Lesson = {
    id,
    concept: row['Atomic Concept'].trim(),
    skills,
    standard: row['Aligned CCSS Standard'].trim(),
  }
  if (!byUnit.has(unitTitle)) {
    byUnit.set(unitTitle, [])
    unitOrder.push(unitTitle)
  }
  byUnit.get(unitTitle)!.push(lesson)
})

if (errors.length > 0) {
  errors.slice(0, 20).forEach((e) => console.error(`  ✗ ${e}`))
  fail(`${errors.length} validation error(s) in source rows`)
}

// Lesson id ordering check within each unit (soft warning only)
const units: Unit[] = unitOrder.map((title) => ({ title, lessons: byUnit.get(title)! }))
const warnings: string[] = []
for (const unit of units) {
  const nums = unit.lessons.map((l) => {
    const m = l.id.match(/(\d+)\.(\d+)$/)
    return m ? Number(m[1]) * 100 + Number(m[2]) : NaN
  })
  if (nums.some(Number.isNaN)) warnings.push(`unit "${unit.title}": some lesson ids do not end in <n>.<m>`)
}

const course: CourseCurriculum = {
  courseId,
  name,
  version,
  standardsFramework: framework,
  units,
}

const parsed = courseCurriculumSchema.safeParse(course)
if (!parsed.success) {
  parsed.error.issues.slice(0, 20).forEach((iss) => console.error(`  ✗ ${iss.path.join('.')}: ${iss.message}`))
  fail('normalized course failed schema validation')
}

const outPath = path.join('src', 'curriculum', `${courseId}.json`)
writeFileSync(outPath, JSON.stringify(parsed.data, null, 2) + '\n')

// ── report ───────────────────────────────────────────────────────────
const total = units.reduce((n, u) => n + u.lessons.length, 0)
const withPractice = units.flatMap((u) => u.lessons).filter((l) => l.techniqueId).length
console.log(`\n✓ imported ${total} lessons across ${units.length} units → ${outPath}\n`)
for (const u of units) console.log(`  ${u.title.padEnd(42)} ${String(u.lessons.length).padStart(3)} lessons`)
console.log(`\n  lessons with practice link: ${withPractice}/${total}`)
warnings.forEach((w) => console.warn(`  ⚠ ${w}`))
