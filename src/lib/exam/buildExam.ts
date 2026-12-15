// Seeded exam builder: turns an ExamSpec blueprint into a full exam of
// freshly generated, original items. Same seed → same exam (reviewable,
// shareable); different seed → same structure, different numbers.

import type { Problem, ProblemFactory } from '../problemGenerator';
import { math1Factories } from '../problems/math1';
import { mulberry32 } from '../problems/math1/rng';
import type { ExamDomain, ExamSlot, ExamSpec } from './blueprint';

export interface ExamItem {
  /** Item number on the form (1-based). */
  n: number;
  domain: ExamDomain;
  calculator: 'inactive' | 'active';
  problem: Problem;
}

function hashString(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) - hash + str.charCodeAt(i)) & 0xffffffff;
  }
  return Math.abs(hash);
}

// Factories are pure, so we can safely probe each once to learn which item
// type (MC/GR) it produces — no metadata changes needed in the factory files.
const probedItemType = new WeakMap<ProblemFactory, 'MC' | 'GR' | 'FR'>();

function itemTypeOf(factory: ProblemFactory): 'MC' | 'GR' | 'FR' {
  const cached = probedItemType.get(factory);
  if (cached) return cached;
  const probe = factory(mulberry32(0xc0ffee), 'medium');
  const t = probe.itemType ?? 'FR';
  probedItemType.set(factory, t);
  return t;
}

function pickFactory(slot: ExamSlot, seed: number): ProblemFactory {
  const pool = math1Factories[slot.technique];
  if (slot.factoryName) {
    const pinned = pool.find((f) => f.name === slot.factoryName);
    if (pinned) return pinned;
  }
  const matching = pool.filter((f) => itemTypeOf(f) === slot.itemType);
  const candidates = matching.length > 0 ? matching : pool;
  const hash = hashString(`exam-${seed}-slot-${slot.n}`);
  return candidates[hash % candidates.length];
}

export function buildExam(spec: ExamSpec, seed: number): ExamItem[] {
  return spec.blueprint.map((slot) => {
    const factory = pickFactory(slot, seed);
    const hash = hashString(`exam-${spec.subject}-${seed}-${slot.n}`);
    const rng = mulberry32(hash ^ Math.imul(seed + slot.n, 2654435761));
    const template = factory(rng, slot.difficulty);
    const problem: Problem = {
      id: `exam-${spec.subject}-${seed}-${slot.n}`,
      subject: spec.subject,
      technique: slot.technique,
      difficulty: slot.difficulty,
      question: template.question,
      answer: template.answer,
      steps: template.steps,
      hints: template.hints,
      timeEstimate: template.timeEstimate,
      itemType: template.itemType,
      choices: template.choices,
      context: template.context,
      stemSvg: template.stemSvg,
      svgChoices: template.svgChoices,
    };
    return { n: slot.n, domain: slot.domain, calculator: slot.calculator, problem };
  });
}

/** Domain totals for the score report, computed from the blueprint. */
export function domainTotals(spec: ExamSpec): Record<ExamDomain, number> {
  const totals: Record<ExamDomain, number> = { algebra: 0, functions: 0, statistics: 0, geometry: 0 };
  for (const slot of spec.blueprint) totals[slot.domain]++;
  return totals;
}
