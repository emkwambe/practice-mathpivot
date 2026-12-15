// Seeded exam builder: turns an ExamSpec blueprint into a full exam of
// freshly generated, original items. Same seed → same exam (reviewable,
// shareable); different seed → same structure, different numbers.

import type { Problem, ProblemFactory } from '../problemGenerator';
import { math1Factories } from '../problems/math1';
import { math3Factories } from '../problems/math3';
import { math6Factories } from '../problems/math6';
import { math7Factories } from '../problems/math7';
import { math8Factories } from '../problems/math8';
import { mulberry32 } from '../problems/math1/rng';
import type { ExamSlot, ExamSpec } from './blueprint';

export interface ExamItem {
  /** Item number on the form (1-based). */
  n: number;
  domain: string;
  calculator: 'inactive' | 'active';
  problem: Problem;
}

const FACTORY_MAPS: Record<string, Record<string, ProblemFactory[]>> = {
  'math1-eoc': math1Factories,
  'math3-eoc': math3Factories,
  'math6-eog': math6Factories,
  'math7-eog': math7Factories,
  'math8-eog': math8Factories,
};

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

function pickFactory(pool: ProblemFactory[], slot: ExamSlot, seed: number): ProblemFactory {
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
  const factoryMap = FACTORY_MAPS[spec.subject];
  if (!factoryMap) throw new Error(`No factory registry for exam subject ${spec.subject}`);
  return spec.blueprint.map((slot) => {
    const pool = factoryMap[slot.technique];
    if (!pool || pool.length === 0) throw new Error(`No factories for technique ${slot.technique}`);
    const factory = pickFactory(pool, slot, seed);
    const hash = hashString(`exam-${spec.subject}-${seed}-${slot.n}`);
    const rng = mulberry32(hash ^ Math.imul(seed + slot.n, 2654435761));
    const template = factory(rng, slot.difficulty);
    const problem: Problem = {
      id: `exam-${spec.subject}-${seed}-${slot.n}`,
      subject: spec.subject,
      technique: slot.technique as Problem['technique'],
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
export function domainTotals(spec: ExamSpec): Record<string, number> {
  const totals: Record<string, number> = {};
  for (const key of Object.keys(spec.domains)) totals[key] = 0;
  for (const slot of spec.blueprint) totals[slot.domain]++;
  return totals;
}
