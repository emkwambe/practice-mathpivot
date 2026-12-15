// Exam blueprints — slot-by-slot structure of full-length practice exams,
// mirroring the released NC EOC/EOG forms (see DOCS/eoc/*_2026_ANALYSIS.md).
// Every generated item is ORIGINAL (fresh parameters from our own factories);
// a blueprint only copies the form's structure: item-type mix, domain
// distribution, DOK-based difficulty (where the analysis recorded it), and
// the calculator section split.

import type { Difficulty, Subject } from '../problemGenerator';

export interface ExamSlot {
  /** Item number on the form (1-based). */
  n: number;
  /** Released item type. DD/TD/MS items are adapted to MC by the factories. */
  itemType: 'MC' | 'GR';
  /** Key into the spec's `domains` record. */
  domain: string;
  /** Factory pool key in the subject's registry (e.g. 'm1-systems'). */
  technique: string;
  difficulty: Difficulty;
  calculator: 'inactive' | 'active';
  /** Pin a specific factory by function name (visual items). */
  factoryName?: string;
}

export interface ExamSpec {
  subject: Subject;
  title: string;
  description: string;
  /** Domain id → display label, in report order. */
  domains: Record<string, string>;
  blueprint: ExamSlot[];
  /** Suggested minutes (pacing aid — not an official testing-time claim). */
  suggestedMinutes: number;
}

const MC = 'MC' as const;
const GR = 'GR' as const;
const CI = 'inactive' as const;
const CA = 'active' as const;

// ─── Math 1 EOC (50 items: 29 MC + 16 GR + 5 tech-adapted; CI 1–15) ─────────
// DOK 1 → easy, DOK 2 → medium, DOK 3 → hard per the analysis table.
const MATH1_BLUEPRINT: ExamSlot[] = [
  { n: 1, itemType: MC, domain: 'algebra', technique: 'm1-linear-equations', difficulty: 'medium', calculator: CI, factoryName: 'genInequalityGraph' },
  { n: 2, itemType: MC, domain: 'functions', technique: 'm1-exponentials', difficulty: 'medium', calculator: CI },
  { n: 3, itemType: GR, domain: 'algebra', technique: 'm1-quadratics-polynomials', difficulty: 'easy', calculator: CI },
  { n: 4, itemType: GR, domain: 'algebra', technique: 'm1-systems', difficulty: 'easy', calculator: CI },
  { n: 5, itemType: MC, domain: 'algebra', technique: 'm1-systems', difficulty: 'medium', calculator: CI },
  { n: 6, itemType: MC, domain: 'functions', technique: 'm1-functions', difficulty: 'medium', calculator: CI },
  { n: 7, itemType: GR, domain: 'functions', technique: 'm1-functions', difficulty: 'easy', calculator: CI },
  { n: 8, itemType: GR, domain: 'functions', technique: 'm1-functions', difficulty: 'easy', calculator: CI },
  { n: 9, itemType: MC, domain: 'algebra', technique: 'm1-linear-equations', difficulty: 'easy', calculator: CI },
  { n: 10, itemType: GR, domain: 'functions', technique: 'm1-functions', difficulty: 'medium', calculator: CI },
  { n: 11, itemType: GR, domain: 'functions', technique: 'm1-quadratics-polynomials', difficulty: 'medium', calculator: CI },
  { n: 12, itemType: MC, domain: 'algebra', technique: 'm1-systems', difficulty: 'hard', calculator: CI },
  { n: 13, itemType: MC, domain: 'functions', technique: 'm1-functions', difficulty: 'easy', calculator: CI },
  { n: 14, itemType: GR, domain: 'geometry', technique: 'm1-exponents-geometry', difficulty: 'medium', calculator: CI },
  { n: 15, itemType: GR, domain: 'algebra', technique: 'm1-exponents-geometry', difficulty: 'easy', calculator: CI },
  { n: 16, itemType: MC, domain: 'algebra', technique: 'm1-quadratics-polynomials', difficulty: 'easy', calculator: CA },
  { n: 17, itemType: MC, domain: 'algebra', technique: 'm1-quadratics-polynomials', difficulty: 'medium', calculator: CA },
  { n: 18, itemType: MC, domain: 'algebra', technique: 'm1-exponentials', difficulty: 'medium', calculator: CA },
  { n: 19, itemType: GR, domain: 'algebra', technique: 'm1-linear-equations', difficulty: 'medium', calculator: CA },
  { n: 20, itemType: GR, domain: 'algebra', technique: 'm1-linear-equations', difficulty: 'medium', calculator: CA },
  { n: 21, itemType: MC, domain: 'statistics', technique: 'm1-statistics', difficulty: 'medium', calculator: CA },
  { n: 22, itemType: MC, domain: 'statistics', technique: 'm1-statistics', difficulty: 'easy', calculator: CA },
  { n: 23, itemType: GR, domain: 'algebra', technique: 'm1-linear-equations', difficulty: 'easy', calculator: CA },
  { n: 24, itemType: GR, domain: 'functions', technique: 'm1-exponentials', difficulty: 'easy', calculator: CA },
  { n: 25, itemType: MC, domain: 'algebra', technique: 'm1-systems', difficulty: 'medium', calculator: CA },
  { n: 26, itemType: MC, domain: 'algebra', technique: 'm1-quadratics-polynomials', difficulty: 'hard', calculator: CA },
  { n: 27, itemType: MC, domain: 'functions', technique: 'm1-functions', difficulty: 'medium', calculator: CA },
  { n: 28, itemType: MC, domain: 'statistics', technique: 'm1-statistics', difficulty: 'medium', calculator: CA },
  { n: 29, itemType: MC, domain: 'statistics', technique: 'm1-statistics', difficulty: 'easy', calculator: CA },
  { n: 30, itemType: MC, domain: 'statistics', technique: 'm1-statistics', difficulty: 'medium', calculator: CA },
  { n: 31, itemType: MC, domain: 'functions', technique: 'm1-functions', difficulty: 'medium', calculator: CA },
  { n: 32, itemType: MC, domain: 'geometry', technique: 'm1-exponents-geometry', difficulty: 'medium', calculator: CA },
  { n: 33, itemType: MC, domain: 'statistics', technique: 'm1-statistics', difficulty: 'medium', calculator: CA },
  { n: 34, itemType: GR, domain: 'geometry', technique: 'm1-exponents-geometry', difficulty: 'hard', calculator: CA },
  { n: 35, itemType: GR, domain: 'algebra', technique: 'm1-exponents-geometry', difficulty: 'easy', calculator: CA },
  { n: 36, itemType: MC, domain: 'functions', technique: 'm1-statistics', difficulty: 'medium', calculator: CA },
  { n: 37, itemType: MC, domain: 'functions', technique: 'm1-exponentials', difficulty: 'medium', calculator: CA },
  { n: 38, itemType: MC, domain: 'geometry', technique: 'm1-exponents-geometry', difficulty: 'medium', calculator: CA },
  { n: 39, itemType: GR, domain: 'functions', technique: 'm1-quadratics-polynomials', difficulty: 'medium', calculator: CA },
  { n: 40, itemType: GR, domain: 'functions', technique: 'm1-exponentials', difficulty: 'easy', calculator: CA },
  { n: 41, itemType: MC, domain: 'geometry', technique: 'm1-exponents-geometry', difficulty: 'medium', calculator: CA },
  { n: 42, itemType: MC, domain: 'functions', technique: 'm1-functions', difficulty: 'hard', calculator: CA, factoryName: 'genDotPattern' },
  { n: 43, itemType: MC, domain: 'functions', technique: 'm1-functions', difficulty: 'medium', calculator: CA },
  { n: 44, itemType: MC, domain: 'functions', technique: 'm1-statistics', difficulty: 'medium', calculator: CA },
  { n: 45, itemType: MC, domain: 'algebra', technique: 'm1-quadratics-polynomials', difficulty: 'medium', calculator: CA },
  { n: 46, itemType: MC, domain: 'algebra', technique: 'm1-quadratics-polynomials', difficulty: 'medium', calculator: CA },
  { n: 47, itemType: MC, domain: 'algebra', technique: 'm1-exponentials', difficulty: 'easy', calculator: CA },
  { n: 48, itemType: MC, domain: 'statistics', technique: 'm1-statistics', difficulty: 'medium', calculator: CA },
  { n: 49, itemType: MC, domain: 'statistics', technique: 'm1-statistics', difficulty: 'medium', calculator: CA },
  { n: 50, itemType: MC, domain: 'statistics', technique: 'm1-statistics', difficulty: 'medium', calculator: CA },
];

// ─── Math 3 EOC (50 items: 33 MC + 13 GR + 4 tech-adapted; CI 1–15) ─────────
// Domains: algebra 17, functions 18, geometry 11, statistics 4.
const MATH3_BLUEPRINT: ExamSlot[] = [
  { n: 1, itemType: MC, domain: 'algebra', technique: 'm3-polynomials', difficulty: 'easy', calculator: CI },
  { n: 2, itemType: MC, domain: 'algebra', technique: 'm3-rational-expressions', difficulty: 'easy', calculator: CI },
  { n: 3, itemType: MC, domain: 'functions', technique: 'm3-rational-expressions', difficulty: 'medium', calculator: CI },
  { n: 4, itemType: GR, domain: 'functions', technique: 'm3-functions-transformations', difficulty: 'easy', calculator: CI },
  { n: 5, itemType: MC, domain: 'functions', technique: 'm3-functions-transformations', difficulty: 'medium', calculator: CI },
  { n: 6, itemType: MC, domain: 'algebra', technique: 'm3-polynomials', difficulty: 'easy', calculator: CI },
  { n: 7, itemType: MC, domain: 'functions', technique: 'm3-rational-expressions', difficulty: 'medium', calculator: CI },
  { n: 8, itemType: MC, domain: 'functions', technique: 'm3-exponential-logs', difficulty: 'medium', calculator: CI },
  { n: 9, itemType: GR, domain: 'functions', technique: 'm3-polynomials', difficulty: 'easy', calculator: CI },
  { n: 10, itemType: MC, domain: 'functions', technique: 'm3-exponential-logs', difficulty: 'medium', calculator: CI },
  { n: 11, itemType: MC, domain: 'algebra', technique: 'm3-polynomials', difficulty: 'medium', calculator: CI },
  { n: 12, itemType: MC, domain: 'algebra', technique: 'm3-polynomials', difficulty: 'medium', calculator: CI },
  { n: 13, itemType: MC, domain: 'algebra', technique: 'm3-rational-expressions', difficulty: 'medium', calculator: CI },
  { n: 14, itemType: GR, domain: 'functions', technique: 'm3-exponential-logs', difficulty: 'medium', calculator: CI },
  { n: 15, itemType: GR, domain: 'algebra', technique: 'm3-rational-expressions', difficulty: 'medium', calculator: CI },
  { n: 16, itemType: MC, domain: 'functions', technique: 'm3-functions-transformations', difficulty: 'medium', calculator: CA },
  { n: 17, itemType: MC, domain: 'geometry', technique: 'm3-geometry', difficulty: 'medium', calculator: CA },
  { n: 18, itemType: MC, domain: 'geometry', technique: 'm3-geometry', difficulty: 'medium', calculator: CA },
  { n: 19, itemType: MC, domain: 'geometry', technique: 'm3-geometry', difficulty: 'medium', calculator: CA },
  { n: 20, itemType: GR, domain: 'geometry', technique: 'm3-geometry', difficulty: 'medium', calculator: CA },
  { n: 21, itemType: GR, domain: 'geometry', technique: 'm3-geometry', difficulty: 'medium', calculator: CA },
  { n: 22, itemType: MC, domain: 'statistics', technique: 'm3-statistics', difficulty: 'medium', calculator: CA },
  { n: 23, itemType: MC, domain: 'statistics', technique: 'm3-statistics', difficulty: 'easy', calculator: CA },
  { n: 24, itemType: MC, domain: 'algebra', technique: 'm3-exponential-logs', difficulty: 'easy', calculator: CA },
  { n: 25, itemType: MC, domain: 'functions', technique: 'm3-geometry', difficulty: 'medium', calculator: CA },
  { n: 26, itemType: GR, domain: 'algebra', technique: 'm3-polynomials', difficulty: 'hard', calculator: CA },
  { n: 27, itemType: GR, domain: 'algebra', technique: 'm3-rational-expressions', difficulty: 'easy', calculator: CA },
  { n: 28, itemType: MC, domain: 'algebra', technique: 'm3-polynomials', difficulty: 'medium', calculator: CA },
  { n: 29, itemType: MC, domain: 'functions', technique: 'm3-functions-transformations', difficulty: 'easy', calculator: CA },
  { n: 30, itemType: MC, domain: 'functions', technique: 'm3-functions-transformations', difficulty: 'easy', calculator: CA },
  { n: 31, itemType: MC, domain: 'functions', technique: 'm3-functions-transformations', difficulty: 'easy', calculator: CA },
  { n: 32, itemType: MC, domain: 'functions', technique: 'm3-functions-transformations', difficulty: 'medium', calculator: CA },
  { n: 33, itemType: GR, domain: 'functions', technique: 'm3-exponential-logs', difficulty: 'medium', calculator: CA },
  { n: 34, itemType: GR, domain: 'algebra', technique: 'm3-rational-expressions', difficulty: 'medium', calculator: CA },
  { n: 35, itemType: MC, domain: 'algebra', technique: 'm3-polynomials', difficulty: 'medium', calculator: CA },
  { n: 36, itemType: MC, domain: 'algebra', technique: 'm3-rational-expressions', difficulty: 'medium', calculator: CA },
  { n: 37, itemType: MC, domain: 'functions', technique: 'm3-exponential-logs', difficulty: 'easy', calculator: CA },
  { n: 38, itemType: GR, domain: 'functions', technique: 'm3-functions-transformations', difficulty: 'medium', calculator: CA },
  { n: 39, itemType: MC, domain: 'functions', technique: 'm3-polynomials', difficulty: 'medium', calculator: CA },
  { n: 40, itemType: MC, domain: 'algebra', technique: 'm3-polynomials', difficulty: 'medium', calculator: CA },
  { n: 41, itemType: MC, domain: 'algebra', technique: 'm3-exponential-logs', difficulty: 'hard', calculator: CA },
  { n: 42, itemType: GR, domain: 'algebra', technique: 'm3-polynomials', difficulty: 'medium', calculator: CA },
  { n: 43, itemType: GR, domain: 'geometry', technique: 'm3-geometry', difficulty: 'medium', calculator: CA },
  { n: 44, itemType: MC, domain: 'statistics', technique: 'm3-statistics', difficulty: 'medium', calculator: CA },
  { n: 45, itemType: MC, domain: 'geometry', technique: 'm3-geometry', difficulty: 'medium', calculator: CA },
  { n: 46, itemType: MC, domain: 'geometry', technique: 'm3-geometry', difficulty: 'medium', calculator: CA },
  { n: 47, itemType: MC, domain: 'geometry', technique: 'm3-geometry', difficulty: 'easy', calculator: CA },
  { n: 48, itemType: MC, domain: 'geometry', technique: 'm3-geometry', difficulty: 'hard', calculator: CA },
  { n: 49, itemType: MC, domain: 'geometry', technique: 'm3-geometry', difficulty: 'medium', calculator: CA },
  { n: 50, itemType: MC, domain: 'statistics', technique: 'm3-statistics', difficulty: 'hard', calculator: CA },
];

// ─── Grade 6 EOG (45 items: 35 MC + 10 GR; CI 1–15, GR = 11–20) ─────────────
// No per-item DOK in the analysis → medium throughout (factories modulate).
const MATH6_BLUEPRINT: ExamSlot[] = [
  { n: 1, itemType: MC, domain: 'ee', technique: 'g6-expressions-equations', difficulty: 'medium', calculator: CI },
  { n: 2, itemType: MC, domain: 'ee', technique: 'g6-expressions-equations', difficulty: 'medium', calculator: CI },
  { n: 3, itemType: MC, domain: 'g', technique: 'g6-geometry', difficulty: 'medium', calculator: CI },
  { n: 4, itemType: MC, domain: 'ee', technique: 'g6-expressions-equations', difficulty: 'medium', calculator: CI },
  { n: 5, itemType: MC, domain: 'ee', technique: 'g6-expressions-equations', difficulty: 'medium', calculator: CI },
  { n: 6, itemType: MC, domain: 'ns', technique: 'g6-number-system', difficulty: 'medium', calculator: CI },
  { n: 7, itemType: MC, domain: 'ee', technique: 'g6-expressions-equations', difficulty: 'medium', calculator: CI },
  { n: 8, itemType: MC, domain: 'ee', technique: 'g6-expressions-equations', difficulty: 'medium', calculator: CI },
  { n: 9, itemType: MC, domain: 'ns', technique: 'g6-number-system', difficulty: 'medium', calculator: CI },
  { n: 10, itemType: MC, domain: 'ee', technique: 'g6-expressions-equations', difficulty: 'medium', calculator: CI },
  { n: 11, itemType: GR, domain: 'ns', technique: 'g6-number-system', difficulty: 'medium', calculator: CI },
  { n: 12, itemType: GR, domain: 'ee', technique: 'g6-expressions-equations', difficulty: 'medium', calculator: CI },
  { n: 13, itemType: GR, domain: 'ns', technique: 'g6-number-system', difficulty: 'medium', calculator: CI },
  { n: 14, itemType: GR, domain: 'ee', technique: 'g6-expressions-equations', difficulty: 'medium', calculator: CI },
  { n: 15, itemType: GR, domain: 'ns', technique: 'g6-number-system', difficulty: 'medium', calculator: CI },
  { n: 16, itemType: GR, domain: 'ee', technique: 'g6-expressions-equations', difficulty: 'medium', calculator: CA },
  { n: 17, itemType: GR, domain: 'ns', technique: 'g6-number-system', difficulty: 'medium', calculator: CA },
  { n: 18, itemType: GR, domain: 'rp', technique: 'g6-ratios', difficulty: 'medium', calculator: CA },
  { n: 19, itemType: GR, domain: 'sp', technique: 'g6-statistics', difficulty: 'medium', calculator: CA },
  { n: 20, itemType: GR, domain: 'ns', technique: 'g6-number-system', difficulty: 'medium', calculator: CA },
  { n: 21, itemType: MC, domain: 'ns', technique: 'g6-number-system', difficulty: 'medium', calculator: CA },
  { n: 22, itemType: MC, domain: 'rp', technique: 'g6-ratios', difficulty: 'medium', calculator: CA },
  { n: 23, itemType: MC, domain: 'g', technique: 'g6-geometry', difficulty: 'medium', calculator: CA },
  { n: 24, itemType: MC, domain: 'ns', technique: 'g6-number-system', difficulty: 'medium', calculator: CA },
  { n: 25, itemType: MC, domain: 'sp', technique: 'g6-statistics', difficulty: 'medium', calculator: CA },
  { n: 26, itemType: MC, domain: 'sp', technique: 'g6-statistics', difficulty: 'medium', calculator: CA },
  { n: 27, itemType: MC, domain: 'g', technique: 'g6-geometry', difficulty: 'medium', calculator: CA },
  { n: 28, itemType: MC, domain: 'rp', technique: 'g6-ratios', difficulty: 'medium', calculator: CA },
  { n: 29, itemType: MC, domain: 'ee', technique: 'g6-expressions-equations', difficulty: 'medium', calculator: CA },
  { n: 30, itemType: MC, domain: 'rp', technique: 'g6-ratios', difficulty: 'medium', calculator: CA },
  { n: 31, itemType: MC, domain: 'rp', technique: 'g6-ratios', difficulty: 'medium', calculator: CA },
  { n: 32, itemType: MC, domain: 'sp', technique: 'g6-statistics', difficulty: 'medium', calculator: CA },
  { n: 33, itemType: MC, domain: 'g', technique: 'g6-geometry', difficulty: 'medium', calculator: CA },
  { n: 34, itemType: MC, domain: 'ns', technique: 'g6-number-system', difficulty: 'medium', calculator: CA },
  { n: 35, itemType: MC, domain: 'g', technique: 'g6-geometry', difficulty: 'medium', calculator: CA },
  { n: 36, itemType: MC, domain: 'rp', technique: 'g6-ratios', difficulty: 'medium', calculator: CA },
  { n: 37, itemType: MC, domain: 'rp', technique: 'g6-ratios', difficulty: 'medium', calculator: CA },
  { n: 38, itemType: MC, domain: 'rp', technique: 'g6-ratios', difficulty: 'medium', calculator: CA },
  { n: 39, itemType: MC, domain: 'rp', technique: 'g6-ratios', difficulty: 'medium', calculator: CA },
  { n: 40, itemType: MC, domain: 'sp', technique: 'g6-statistics', difficulty: 'medium', calculator: CA },
  { n: 41, itemType: MC, domain: 'sp', technique: 'g6-statistics', difficulty: 'medium', calculator: CA },
  { n: 42, itemType: MC, domain: 'g', technique: 'g6-geometry', difficulty: 'medium', calculator: CA },
  { n: 43, itemType: MC, domain: 'rp', technique: 'g6-ratios', difficulty: 'medium', calculator: CA },
  { n: 44, itemType: MC, domain: 'rp', technique: 'g6-ratios', difficulty: 'medium', calculator: CA },
  { n: 45, itemType: MC, domain: 'rp', technique: 'g6-ratios', difficulty: 'medium', calculator: CA },
];

// ─── Grade 7 EOG (45 items: 35 MC + 10 GR per item tables; CI 1–15) ─────────
const MATH7_BLUEPRINT: ExamSlot[] = [
  { n: 1, itemType: MC, domain: 'ee', technique: 'g7-expressions-equations', difficulty: 'medium', calculator: CI },
  { n: 2, itemType: MC, domain: 'g', technique: 'g7-geometry', difficulty: 'medium', calculator: CI },
  { n: 3, itemType: GR, domain: 'ns', technique: 'g7-numbers-operations', difficulty: 'medium', calculator: CI },
  { n: 4, itemType: MC, domain: 'ee', technique: 'g7-expressions-equations', difficulty: 'medium', calculator: CI },
  { n: 5, itemType: MC, domain: 'sp', technique: 'g7-statistics', difficulty: 'medium', calculator: CI },
  { n: 6, itemType: GR, domain: 'rp', technique: 'g7-ratios-proportions', difficulty: 'medium', calculator: CI },
  { n: 7, itemType: MC, domain: 'sp', technique: 'g7-statistics', difficulty: 'medium', calculator: CI },
  { n: 8, itemType: MC, domain: 'rp', technique: 'g7-ratios-proportions', difficulty: 'medium', calculator: CI },
  { n: 9, itemType: GR, domain: 'sp', technique: 'g7-probability', difficulty: 'medium', calculator: CI },
  { n: 10, itemType: GR, domain: 'ns', technique: 'g7-numbers-operations', difficulty: 'medium', calculator: CI },
  { n: 11, itemType: MC, domain: 'ee', technique: 'g7-expressions-equations', difficulty: 'medium', calculator: CI },
  { n: 12, itemType: MC, domain: 'ee', technique: 'g7-expressions-equations', difficulty: 'medium', calculator: CI },
  { n: 13, itemType: MC, domain: 'rp', technique: 'g7-ratios-proportions', difficulty: 'medium', calculator: CI },
  { n: 14, itemType: MC, domain: 'ee', technique: 'g7-expressions-equations', difficulty: 'medium', calculator: CI },
  { n: 15, itemType: GR, domain: 'g', technique: 'g7-geometry', difficulty: 'medium', calculator: CI },
  { n: 16, itemType: MC, domain: 'sp', technique: 'g7-statistics', difficulty: 'medium', calculator: CA },
  { n: 17, itemType: MC, domain: 'ns', technique: 'g7-numbers-operations', difficulty: 'medium', calculator: CA },
  { n: 18, itemType: MC, domain: 'rp', technique: 'g7-ratios-proportions', difficulty: 'medium', calculator: CA },
  { n: 19, itemType: MC, domain: 'ee', technique: 'g7-expressions-equations', difficulty: 'medium', calculator: CA },
  { n: 20, itemType: MC, domain: 'rp', technique: 'g7-ratios-proportions', difficulty: 'medium', calculator: CA },
  { n: 21, itemType: MC, domain: 'rp', technique: 'g7-ratios-proportions', difficulty: 'medium', calculator: CA },
  { n: 22, itemType: GR, domain: 'g', technique: 'g7-geometry', difficulty: 'medium', calculator: CA },
  { n: 23, itemType: MC, domain: 'sp', technique: 'g7-probability', difficulty: 'medium', calculator: CA },
  { n: 24, itemType: GR, domain: 'ns', technique: 'g7-numbers-operations', difficulty: 'medium', calculator: CA },
  { n: 25, itemType: MC, domain: 'g', technique: 'g7-geometry', difficulty: 'medium', calculator: CA },
  { n: 26, itemType: MC, domain: 'sp', technique: 'g7-statistics', difficulty: 'medium', calculator: CA },
  { n: 27, itemType: MC, domain: 'sp', technique: 'g7-statistics', difficulty: 'medium', calculator: CA },
  { n: 28, itemType: MC, domain: 'rp', technique: 'g7-ratios-proportions', difficulty: 'medium', calculator: CA },
  { n: 29, itemType: GR, domain: 'g', technique: 'g7-geometry', difficulty: 'medium', calculator: CA },
  { n: 30, itemType: MC, domain: 'sp', technique: 'g7-probability', difficulty: 'medium', calculator: CA },
  { n: 31, itemType: MC, domain: 'ee', technique: 'g7-expressions-equations', difficulty: 'medium', calculator: CA },
  { n: 32, itemType: MC, domain: 'rp', technique: 'g7-ratios-proportions', difficulty: 'medium', calculator: CA },
  { n: 33, itemType: MC, domain: 'g', technique: 'g7-geometry', difficulty: 'medium', calculator: CA },
  { n: 34, itemType: MC, domain: 'rp', technique: 'g7-ratios-proportions', difficulty: 'medium', calculator: CA },
  { n: 35, itemType: MC, domain: 'ee', technique: 'g7-expressions-equations', difficulty: 'medium', calculator: CA },
  { n: 36, itemType: GR, domain: 'sp', technique: 'g7-probability', difficulty: 'medium', calculator: CA },
  { n: 37, itemType: MC, domain: 'ns', technique: 'g7-numbers-operations', difficulty: 'medium', calculator: CA },
  { n: 38, itemType: MC, domain: 'rp', technique: 'g7-ratios-proportions', difficulty: 'medium', calculator: CA },
  { n: 39, itemType: MC, domain: 'sp', technique: 'g7-statistics', difficulty: 'medium', calculator: CA },
  { n: 40, itemType: MC, domain: 'g', technique: 'g7-geometry', difficulty: 'medium', calculator: CA },
  { n: 41, itemType: MC, domain: 'ee', technique: 'g7-expressions-equations', difficulty: 'medium', calculator: CA },
  { n: 42, itemType: MC, domain: 'ee', technique: 'g7-expressions-equations', difficulty: 'medium', calculator: CA },
  { n: 43, itemType: GR, domain: 'rp', technique: 'g7-ratios-proportions', difficulty: 'medium', calculator: CA },
  { n: 44, itemType: MC, domain: 'rp', technique: 'g7-ratios-proportions', difficulty: 'medium', calculator: CA },
  { n: 45, itemType: MC, domain: 'sp', technique: 'g7-probability', difficulty: 'medium', calculator: CA },
];

// ─── Grade 8 EOG (45 items: 35 MC + 10 GR; CI 1–15, GR = 11–20) ─────────────
const MATH8_BLUEPRINT: ExamSlot[] = [
  { n: 1, itemType: MC, domain: 'sp', technique: 'g8-statistics-probability', difficulty: 'medium', calculator: CI },
  { n: 2, itemType: MC, domain: 'f', technique: 'g8-functions', difficulty: 'medium', calculator: CI },
  { n: 3, itemType: MC, domain: 'ee', technique: 'g8-expressions-equations', difficulty: 'medium', calculator: CI },
  { n: 4, itemType: MC, domain: 'f', technique: 'g8-functions', difficulty: 'medium', calculator: CI },
  { n: 5, itemType: MC, domain: 'ns', technique: 'g8-number-system', difficulty: 'medium', calculator: CI },
  { n: 6, itemType: MC, domain: 'ee', technique: 'g8-expressions-equations', difficulty: 'medium', calculator: CI },
  { n: 7, itemType: MC, domain: 'g', technique: 'g8-geometry', difficulty: 'medium', calculator: CI },
  { n: 8, itemType: MC, domain: 'sp', technique: 'g8-statistics-probability', difficulty: 'medium', calculator: CI },
  { n: 9, itemType: MC, domain: 'f', technique: 'g8-functions', difficulty: 'medium', calculator: CI },
  { n: 10, itemType: MC, domain: 'sp', technique: 'g8-statistics-probability', difficulty: 'medium', calculator: CI },
  { n: 11, itemType: GR, domain: 'ee', technique: 'g8-expressions-equations', difficulty: 'medium', calculator: CI },
  { n: 12, itemType: GR, domain: 'f', technique: 'g8-functions', difficulty: 'medium', calculator: CI },
  { n: 13, itemType: GR, domain: 'ns', technique: 'g8-number-system', difficulty: 'medium', calculator: CI },
  { n: 14, itemType: GR, domain: 'ee', technique: 'g8-expressions-equations', difficulty: 'medium', calculator: CI },
  { n: 15, itemType: GR, domain: 'f', technique: 'g8-functions', difficulty: 'medium', calculator: CI },
  { n: 16, itemType: GR, domain: 'ee', technique: 'g8-expressions-equations', difficulty: 'medium', calculator: CA },
  { n: 17, itemType: GR, domain: 'ee', technique: 'g8-expressions-equations', difficulty: 'medium', calculator: CA },
  { n: 18, itemType: GR, domain: 'f', technique: 'g8-functions', difficulty: 'medium', calculator: CA },
  { n: 19, itemType: GR, domain: 'g', technique: 'g8-geometry', difficulty: 'medium', calculator: CA },
  { n: 20, itemType: GR, domain: 'g', technique: 'g8-geometry', difficulty: 'medium', calculator: CA },
  { n: 21, itemType: MC, domain: 'f', technique: 'g8-functions', difficulty: 'medium', calculator: CA },
  { n: 22, itemType: MC, domain: 'g', technique: 'g8-geometry', difficulty: 'medium', calculator: CA },
  { n: 23, itemType: MC, domain: 'f', technique: 'g8-functions', difficulty: 'medium', calculator: CA },
  { n: 24, itemType: MC, domain: 'g', technique: 'g8-geometry', difficulty: 'medium', calculator: CA },
  { n: 25, itemType: MC, domain: 'sp', technique: 'g8-statistics-probability', difficulty: 'medium', calculator: CA },
  { n: 26, itemType: MC, domain: 'g', technique: 'g8-geometry', difficulty: 'medium', calculator: CA },
  { n: 27, itemType: MC, domain: 'f', technique: 'g8-functions', difficulty: 'medium', calculator: CA },
  { n: 28, itemType: MC, domain: 'ee', technique: 'g8-expressions-equations', difficulty: 'medium', calculator: CA },
  { n: 29, itemType: MC, domain: 'f', technique: 'g8-functions', difficulty: 'medium', calculator: CA },
  { n: 30, itemType: MC, domain: 'g', technique: 'g8-geometry', difficulty: 'medium', calculator: CA },
  { n: 31, itemType: MC, domain: 'f', technique: 'g8-functions', difficulty: 'medium', calculator: CA },
  { n: 32, itemType: MC, domain: 'g', technique: 'g8-geometry', difficulty: 'medium', calculator: CA },
  { n: 33, itemType: MC, domain: 'sp', technique: 'g8-statistics-probability', difficulty: 'medium', calculator: CA },
  { n: 34, itemType: MC, domain: 'f', technique: 'g8-functions', difficulty: 'medium', calculator: CA },
  { n: 35, itemType: MC, domain: 'g', technique: 'g8-geometry', difficulty: 'medium', calculator: CA },
  { n: 36, itemType: MC, domain: 'ee', technique: 'g8-expressions-equations', difficulty: 'medium', calculator: CA },
  { n: 37, itemType: MC, domain: 'sp', technique: 'g8-statistics-probability', difficulty: 'medium', calculator: CA },
  { n: 38, itemType: MC, domain: 'sp', technique: 'g8-statistics-probability', difficulty: 'medium', calculator: CA },
  { n: 39, itemType: MC, domain: 'g', technique: 'g8-geometry', difficulty: 'medium', calculator: CA },
  { n: 40, itemType: MC, domain: 'f', technique: 'g8-functions', difficulty: 'medium', calculator: CA },
  { n: 41, itemType: MC, domain: 'g', technique: 'g8-geometry', difficulty: 'medium', calculator: CA },
  { n: 42, itemType: MC, domain: 'ee', technique: 'g8-expressions-equations', difficulty: 'medium', calculator: CA },
  { n: 43, itemType: MC, domain: 'g', technique: 'g8-geometry', difficulty: 'medium', calculator: CA },
  { n: 44, itemType: MC, domain: 'ee', technique: 'g8-expressions-equations', difficulty: 'medium', calculator: CA },
  { n: 45, itemType: MC, domain: 'f', technique: 'g8-functions', difficulty: 'medium', calculator: CA },
];

export const EXAM_SPECS: ExamSpec[] = [
  {
    subject: 'math1-eoc',
    title: 'Math 1 EOC — Full Practice Exam',
    description:
      'A full-length practice exam mirroring the structure of the released NC Math 1 EOC form — same item-type mix, domain distribution, and two-section calculator policy. Every item is freshly generated and original, so no two exams are the same.',
    domains: { algebra: 'Algebra', functions: 'Functions', statistics: 'Statistics', geometry: 'Geometry' },
    blueprint: MATH1_BLUEPRINT,
    suggestedMinutes: 150,
  },
  {
    subject: 'math3-eoc',
    title: 'Math 3 EOC — Full Practice Exam',
    description:
      'A full-length practice exam mirroring the structure of the released NC Math 3 EOC form — heavier geometry (circle theorems, quadrilaterals, volume), sampling-methodology statistics, and rational/polynomial algebra. Every item is freshly generated and original.',
    domains: { algebra: 'Algebra', functions: 'Functions', geometry: 'Geometry', statistics: 'Statistics' },
    blueprint: MATH3_BLUEPRINT,
    suggestedMinutes: 150,
  },
  {
    subject: 'math6-eog',
    title: 'Math 6 EOG — Full Practice Exam',
    description:
      'A full-length practice exam mirroring the structure of the released NC Grade 6 Math EOG — ratios, expressions, the number system, geometry, and statistics in the same item-type mix and calculator split. Every item is freshly generated and original.',
    domains: { rp: 'Ratios & Proportions', ee: 'Expressions & Equations', ns: 'The Number System', g: 'Geometry', sp: 'Statistics & Probability' },
    blueprint: MATH6_BLUEPRINT,
    suggestedMinutes: 120,
  },
  {
    subject: 'math7-eog',
    title: 'Math 7 EOG — Full Practice Exam',
    description:
      'A full-length practice exam mirroring the structure of the released NC Grade 7 Math EOG — proportional reasoning, expressions and equations, geometry, statistics, and probability. Every item is freshly generated and original.',
    domains: { rp: 'Ratios & Proportions', sp: 'Statistics & Probability', ee: 'Expressions & Equations', g: 'Geometry', ns: 'The Number System' },
    blueprint: MATH7_BLUEPRINT,
    suggestedMinutes: 120,
  },
  {
    subject: 'math8-eog',
    title: 'Math 8 EOG — Full Practice Exam',
    description:
      'A full-length practice exam mirroring the structure of the released NC Grade 8 Math EOG — functions, geometry (transformations, Pythagorean theorem, volume), expressions and equations, and scatterplot statistics. Every item is freshly generated and original.',
    domains: { f: 'Functions', g: 'Geometry', ee: 'Expressions & Equations', sp: 'Statistics & Probability', ns: 'The Number System' },
    blueprint: MATH8_BLUEPRINT,
    suggestedMinutes: 120,
  },
];
