// Exam blueprints — slot-by-slot structure of a full-length practice exam,
// mirroring the released NC Math 1 EOC form (see DOCS/eoc/MATH1_2026_ANALYSIS.md).
// Every generated item is ORIGINAL (fresh parameters from our own factories);
// the blueprint only copies the form's structure: item-type mix, domain
// distribution, DOK-based difficulty, and the two calculator sections.

import type { Difficulty } from '../problemGenerator';
import type { Math1Technique } from '../problemGenerator';

export type ExamDomain = 'algebra' | 'functions' | 'statistics' | 'geometry';

export const DOMAIN_LABELS: Record<ExamDomain, string> = {
  algebra: 'Algebra',
  functions: 'Functions',
  statistics: 'Statistics',
  geometry: 'Geometry',
};

export interface ExamSlot {
  /** Item number on the form (1-based). */
  n: number;
  /** Released item type. DD/TD items are adapted to MC by the factories. */
  itemType: 'MC' | 'GR';
  domain: ExamDomain;
  /** Factory pool the item is sampled from. */
  technique: Exclude<Math1Technique, 'mixed-m1'>;
  difficulty: Difficulty;
  calculator: 'inactive' | 'active';
  /** Pin a specific factory by function name (visual items). */
  factoryName?: string;
}

// DOK 1 → easy, DOK 2 → medium, DOK 3 → hard (per the analysis table).
// Calculator Inactive: items 1–15. Calculator Active: items 16–50.
export const MATH1_BLUEPRINT: ExamSlot[] = [
  { n: 1, itemType: 'MC', domain: 'algebra', technique: 'm1-linear-equations', difficulty: 'medium', calculator: 'inactive', factoryName: 'genInequalityGraph' },
  { n: 2, itemType: 'MC', domain: 'functions', technique: 'm1-exponentials', difficulty: 'medium', calculator: 'inactive' },
  { n: 3, itemType: 'GR', domain: 'algebra', technique: 'm1-quadratics-polynomials', difficulty: 'easy', calculator: 'inactive' },
  { n: 4, itemType: 'GR', domain: 'algebra', technique: 'm1-systems', difficulty: 'easy', calculator: 'inactive' },
  { n: 5, itemType: 'MC', domain: 'algebra', technique: 'm1-systems', difficulty: 'medium', calculator: 'inactive' },
  { n: 6, itemType: 'MC', domain: 'functions', technique: 'm1-functions', difficulty: 'medium', calculator: 'inactive' },
  { n: 7, itemType: 'GR', domain: 'functions', technique: 'm1-functions', difficulty: 'easy', calculator: 'inactive' },
  { n: 8, itemType: 'GR', domain: 'functions', technique: 'm1-functions', difficulty: 'easy', calculator: 'inactive' },
  { n: 9, itemType: 'MC', domain: 'algebra', technique: 'm1-linear-equations', difficulty: 'easy', calculator: 'inactive' },
  { n: 10, itemType: 'GR', domain: 'functions', technique: 'm1-functions', difficulty: 'medium', calculator: 'inactive' },
  { n: 11, itemType: 'GR', domain: 'functions', technique: 'm1-quadratics-polynomials', difficulty: 'medium', calculator: 'inactive' },
  { n: 12, itemType: 'MC', domain: 'algebra', technique: 'm1-systems', difficulty: 'hard', calculator: 'inactive' },
  { n: 13, itemType: 'MC', domain: 'functions', technique: 'm1-functions', difficulty: 'easy', calculator: 'inactive' },
  { n: 14, itemType: 'GR', domain: 'geometry', technique: 'm1-exponents-geometry', difficulty: 'medium', calculator: 'inactive' },
  { n: 15, itemType: 'GR', domain: 'algebra', technique: 'm1-exponents-geometry', difficulty: 'easy', calculator: 'inactive' },
  { n: 16, itemType: 'MC', domain: 'algebra', technique: 'm1-quadratics-polynomials', difficulty: 'easy', calculator: 'active' },
  { n: 17, itemType: 'MC', domain: 'algebra', technique: 'm1-quadratics-polynomials', difficulty: 'medium', calculator: 'active' },
  { n: 18, itemType: 'MC', domain: 'algebra', technique: 'm1-exponentials', difficulty: 'medium', calculator: 'active' },
  { n: 19, itemType: 'GR', domain: 'algebra', technique: 'm1-linear-equations', difficulty: 'medium', calculator: 'active' },
  { n: 20, itemType: 'GR', domain: 'algebra', technique: 'm1-linear-equations', difficulty: 'medium', calculator: 'active' },
  { n: 21, itemType: 'MC', domain: 'statistics', technique: 'm1-statistics', difficulty: 'medium', calculator: 'active' },
  { n: 22, itemType: 'MC', domain: 'statistics', technique: 'm1-statistics', difficulty: 'easy', calculator: 'active' },
  { n: 23, itemType: 'GR', domain: 'algebra', technique: 'm1-linear-equations', difficulty: 'easy', calculator: 'active' },
  { n: 24, itemType: 'GR', domain: 'functions', technique: 'm1-exponentials', difficulty: 'easy', calculator: 'active' },
  { n: 25, itemType: 'MC', domain: 'algebra', technique: 'm1-systems', difficulty: 'medium', calculator: 'active' },
  { n: 26, itemType: 'MC', domain: 'algebra', technique: 'm1-quadratics-polynomials', difficulty: 'hard', calculator: 'active' },
  { n: 27, itemType: 'MC', domain: 'functions', technique: 'm1-functions', difficulty: 'medium', calculator: 'active' },
  { n: 28, itemType: 'MC', domain: 'statistics', technique: 'm1-statistics', difficulty: 'medium', calculator: 'active' },
  { n: 29, itemType: 'MC', domain: 'statistics', technique: 'm1-statistics', difficulty: 'easy', calculator: 'active' },
  { n: 30, itemType: 'MC', domain: 'statistics', technique: 'm1-statistics', difficulty: 'medium', calculator: 'active' },
  { n: 31, itemType: 'MC', domain: 'functions', technique: 'm1-functions', difficulty: 'medium', calculator: 'active' },
  { n: 32, itemType: 'MC', domain: 'geometry', technique: 'm1-exponents-geometry', difficulty: 'medium', calculator: 'active' },
  { n: 33, itemType: 'MC', domain: 'statistics', technique: 'm1-statistics', difficulty: 'medium', calculator: 'active' },
  { n: 34, itemType: 'GR', domain: 'geometry', technique: 'm1-exponents-geometry', difficulty: 'hard', calculator: 'active' },
  { n: 35, itemType: 'GR', domain: 'algebra', technique: 'm1-exponents-geometry', difficulty: 'easy', calculator: 'active' },
  { n: 36, itemType: 'MC', domain: 'functions', technique: 'm1-statistics', difficulty: 'medium', calculator: 'active' },
  { n: 37, itemType: 'MC', domain: 'functions', technique: 'm1-exponentials', difficulty: 'medium', calculator: 'active' },
  { n: 38, itemType: 'MC', domain: 'geometry', technique: 'm1-exponents-geometry', difficulty: 'medium', calculator: 'active' },
  { n: 39, itemType: 'GR', domain: 'functions', technique: 'm1-quadratics-polynomials', difficulty: 'medium', calculator: 'active' },
  { n: 40, itemType: 'GR', domain: 'functions', technique: 'm1-exponentials', difficulty: 'easy', calculator: 'active' },
  { n: 41, itemType: 'MC', domain: 'geometry', technique: 'm1-exponents-geometry', difficulty: 'medium', calculator: 'active' },
  { n: 42, itemType: 'MC', domain: 'functions', technique: 'm1-functions', difficulty: 'hard', calculator: 'active', factoryName: 'genDotPattern' },
  { n: 43, itemType: 'MC', domain: 'functions', technique: 'm1-functions', difficulty: 'medium', calculator: 'active' },
  { n: 44, itemType: 'MC', domain: 'functions', technique: 'm1-statistics', difficulty: 'medium', calculator: 'active' },
  { n: 45, itemType: 'MC', domain: 'algebra', technique: 'm1-quadratics-polynomials', difficulty: 'medium', calculator: 'active' },
  { n: 46, itemType: 'MC', domain: 'algebra', technique: 'm1-quadratics-polynomials', difficulty: 'medium', calculator: 'active' },
  { n: 47, itemType: 'MC', domain: 'algebra', technique: 'm1-exponentials', difficulty: 'easy', calculator: 'active' },
  { n: 48, itemType: 'MC', domain: 'statistics', technique: 'm1-statistics', difficulty: 'medium', calculator: 'active' },
  { n: 49, itemType: 'MC', domain: 'statistics', technique: 'm1-statistics', difficulty: 'medium', calculator: 'active' },
  { n: 50, itemType: 'MC', domain: 'statistics', technique: 'm1-statistics', difficulty: 'medium', calculator: 'active' },
];

export interface ExamSpec {
  subject: 'math1-eoc';
  title: string;
  blueprint: ExamSlot[];
  /** Suggested minutes (pacing aid — not an official testing-time claim). */
  suggestedMinutes: number;
}

export const EXAM_SPECS: ExamSpec[] = [
  {
    subject: 'math1-eoc',
    title: 'Math 1 EOC — Full Practice Exam',
    blueprint: MATH1_BLUEPRINT,
    suggestedMinutes: 150,
  },
];
