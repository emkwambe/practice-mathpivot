// render_tikz.ts — pre-render TikZ diagram sources in curriculum course
// files to SVG (via node-tikzjax, pure WASM — no LaTeX install needed).
//
// Authoring convention: inside a lesson's content.diagrams, write
//   { "caption": "...", "tikz": "<tikzpicture body or full document>" }
// and run this script. It renders each `tikz` source to `svg` in place,
// keeping the TikZ source alongside for future edits. Diagrams that
// already have matching svg for their tikz source are skipped (cached
// by a hash), so re-runs are cheap.
//
// Usage: pnpm exec tsx render_tikz.ts

import { readFileSync, writeFileSync } from 'node:fs'
import { readdirSync } from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import mod from 'node-tikzjax'

// CJS/ESM interop: the function is the default export of the default export
const tex2svg: (src: string) => Promise<string> = (mod as any).default ?? (mod as any)

// TikZJax runs a minimal TeX — no \documentclass, limited \usepackage
// support. Keep the wrapper as bare as the known-good smoke test.
// Font limits discovered through verification: no \times, \cdot, \subset,
// \mathbb, or \sqrt glyphs and no unicode punctuation in TikZ text;
// math works only inside tikzpicture node labels. Use plain text
// ("4 x 3", "sqrt(2)") for anything beyond basic + - = digits.
const PREAMBLE = ['\\begin{document}']
const POSTAMBLE = ['\\end{document}']

function wrap(tikz: string): string {
  const body = tikz.includes('tikzpicture') ? tikz : `\\begin{tikzpicture}\n${tikz}\n\\end{tikzpicture}`
  if (tikz.includes('\\begin{document}')) return tikz
  return [...PREAMBLE, body, ...POSTAMBLE].join('\n')
}

function hash(s: string): string {
  return createHash('sha1').update(s).digest('hex').slice(0, 10)
}

interface LooseDiagram {
  caption?: string
  tikz?: string
  svg?: string
  tikzHash?: string
}

async function main() {
  const dir = path.join('src', 'curriculum')
  const files = readdirSync(dir).filter((f) => f.endsWith('.json'))
  let rendered = 0
  let skipped = 0
  let failures = 0

  for (const file of files) {
    const filePath = path.join(dir, file)
    const course = JSON.parse(readFileSync(filePath, 'utf-8'))
    let dirty = false

    for (const unit of course.units ?? []) {
      for (const lesson of unit.lessons ?? []) {
        const diagrams: LooseDiagram[] | undefined = lesson.content?.diagrams
        if (!diagrams) continue
        for (const d of diagrams) {
          if (!d.tikz) continue
          const h = hash(d.tikz)
          if (d.svg && d.tikzHash === h) {
            skipped++
            continue
          }
          try {
            d.svg = await tex2svg(wrap(d.tikz))
            d.tikzHash = h
            rendered++
            dirty = true
            console.log(`  ✓ ${lesson.id} — rendered diagram (${d.svg.length} bytes)`)
          } catch (e) {
            failures++
            console.error(`  ✗ ${lesson.id} — TikZ render failed: ${String(e).slice(0, 200)}`)
          }
        }
      }
    }

    if (dirty) writeFileSync(filePath, JSON.stringify(course, null, 2) + '\n')
  }

  console.log(`\nTikZ: ${rendered} rendered, ${skipped} cached, ${failures} failed`)
  if (failures > 0) process.exit(1)
}

main()
