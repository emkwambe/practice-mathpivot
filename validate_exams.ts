// Validates every exam spec: correct item counts, domain totals, MC/GR mix,
// calculator split, and answer round-trip through checkAnswer for every item
// across multiple seeds. Run: pnpm exec tsx validate_exams.ts

import { EXAM_SPECS } from './src/lib/exam/blueprint';
import { buildExam, domainTotals } from './src/lib/exam/buildExam';
import { checkAnswer } from './src/lib/answerChecker';

const EXPECTED: Record<string, { total: number; mc: number; gr: number; domains: Record<string, number>; inactive: number }> = {
  'math1-eoc': { total: 50, mc: 34, gr: 16, inactive: 15, domains: { algebra: 19, functions: 17, statistics: 9, geometry: 5 } },
  'math3-eoc': { total: 50, mc: 37, gr: 13, inactive: 15, domains: { algebra: 17, functions: 18, geometry: 11, statistics: 4 } },
  'math6-eog': { total: 45, mc: 35, gr: 10, inactive: 15, domains: { rp: 12, ee: 11, ns: 10, g: 6, sp: 6 } },
  'math7-eog': { total: 45, mc: 35, gr: 10, inactive: 15, domains: { rp: 12, sp: 11, ee: 10, g: 7, ns: 5 } },
  'math8-eog': { total: 45, mc: 35, gr: 10, inactive: 15, domains: { f: 14, g: 12, ee: 10, sp: 7, ns: 2 } },
};

let failures = 0;
const fail = (msg: string) => { console.error('FAIL: ' + msg); failures++; };

for (const spec of EXAM_SPECS) {
  const exp = EXPECTED[spec.subject];
  if (!exp) { fail(`${spec.subject}: no expectations recorded`); continue; }

  // Structure checks on the blueprint itself
  if (spec.blueprint.length !== exp.total) fail(`${spec.subject}: blueprint has ${spec.blueprint.length} slots, expected ${exp.total}`);
  const totals = domainTotals(spec);
  for (const [d, n] of Object.entries(exp.domains)) {
    if (totals[d] !== n) fail(`${spec.subject}: domain ${d} totals ${totals[d]}, expected ${n}`);
  }
  const specGR = spec.blueprint.filter((s) => s.itemType === 'GR').length;
  const specMC = spec.blueprint.filter((s) => s.itemType === 'MC').length;
  if (specGR !== exp.gr) fail(`${spec.subject}: ${specGR} GR slots, expected ${exp.gr}`);
  if (specMC !== exp.mc) fail(`${spec.subject}: ${specMC} MC slots, expected ${exp.mc}`);
  const inactive = spec.blueprint.filter((s) => s.calculator === 'inactive').length;
  if (inactive !== exp.inactive) fail(`${spec.subject}: ${inactive} calculator-inactive, expected ${exp.inactive}`);
  spec.blueprint.forEach((s, i) => {
    if (s.n !== i + 1) fail(`${spec.subject}: slot numbering broken at index ${i} (n=${s.n})`);
  });

  // Build 3 seeded exams and check every item
  for (const seed of [1, 42, 2026]) {
    let items;
    try {
      items = buildExam(spec, seed);
    } catch (e) {
      fail(`${spec.subject} seed ${seed}: buildExam threw — ${(e as Error).message}`);
      continue;
    }
    for (const it of items) {
      const p = it.problem;
      const tag = `${spec.subject} seed ${seed} item ${it.n}`;
      if (!p.question) fail(`${tag}: empty question`);
      if (!p.answer) fail(`${tag}: empty answer`);
      if (p.itemType === 'MC') {
        if (!p.choices || p.choices.length !== 4) fail(`${tag}: MC without 4 choices`);
        else if (!p.choices.includes(p.answer)) fail(`${tag}: MC answer "${p.answer}" not among choices`);
      }
      if (p.itemType === 'GR') {
        // NC gridded entry is digits/./-// — factories may store the key as
        // a LaTeX fraction ("\frac{3}{2}"), which the checker accepts via
        // numeric equivalence. Verify the plain griddable form round-trips.
        const griddable = p.answer.replace(/(-?)\\frac\{(-?\d+)\}\{(-?\d+)\}/g, '$1$2/$3');
        if (!/^[0-9.\-\/ ]+$/.test(griddable)) fail(`${tag}: GR answer "${p.answer}" not griddable (normalized "${griddable}")`);
        if (!checkAnswer(griddable, p.answer).correct) fail(`${tag}: GR answer "${p.answer}" does not round-trip checkAnswer (griddable "${griddable}")`);
      }
      if (!p.steps || p.steps.length === 0) fail(`${tag}: no worked-solution steps`);
    }
  }
  console.log(`${spec.subject}: structure OK (${exp.total} items), 3 seeded exams built clean`);
}

if (failures) {
  console.error(`\n${failures} failure(s)`);
  process.exit(1);
}
console.log('\nAll exam specs validated.');
