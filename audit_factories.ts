// Re-derivation audit — the "customer never finds a wrong answer" layer.
//
// verify_answers.ts checks FORM (choices unique, GR input round-trips).
// This audit checks TRUTH: for every factory with a registered oracle, the
// answer key is recomputed independently from the rendered question data —
// a separate code path from the factory's own arithmetic. The genModelIdentify
// bug (answer text disagreeing with the generated table) is the canonical
// failure this suite exists to catch.
//
// Oracle contract: given the generated template, independently derive the
// expected answer and (for MC) a predicate telling whether any OTHER choice
// also satisfies the question. Comparison uses the same checkAnswer students
// are graded by. Exit 1 on any mismatch.
//
// Run: pnpm exec tsx audit_factories.ts   (part of verify:full)

import type { ProblemFactory, ProblemTemplate, Difficulty } from './src/lib/problemGenerator';
import { math1Factories } from './src/lib/problems/math1';
import { math3Factories } from './src/lib/problems/math3';
import { math6Factories } from './src/lib/problems/math6';
import { math7Factories } from './src/lib/problems/math7';
import { math8Factories } from './src/lib/problems/math8';
import { mulberry32 } from './src/lib/problems/math1/rng';
import { checkAnswer } from './src/lib/answerChecker';

interface OracleResult {
  expected: string;
  alsoMatches?: (choice: string) => boolean;
}
type Oracle = (t: ProblemTemplate) => OracleResult | { error: string };

// ── parsing helpers ─────────────────────────────────────────────────────────

/** Strip LaTeX thousands separators and commas: "1{,}200" / "1,200" -> 1200. */
function plain(s: string): string {
  return s.replace(/\{,\}/g, '').replace(/,/g, '');
}

/** Parse the standard 2-column array table into numeric pairs (skips header). */
function parseTable(question: string): [number, number][] {
  const body = question
    .replace(/\\begin\{array\}\{[^}]*\}/, '')
    .replace(/\\end\{array\}/, '')
    .replace(/\\text\{[^}]*\}/g, '')
    .replace(/\\hline/g, '');
  const rows: [number, number][] = [];
  for (const row of body.split('\\\\')) {
    const cells = row.split('&').map((c) => c.trim());
    if (cells.length !== 2) continue;
    const x = parseFloat(plain(cells[0]).replace(/\\?\$/g, '').replace(/\\%/g, ''));
    const y = parseFloat(plain(cells[1]).replace(/\\?\$/g, '').replace(/\\%/g, ''));
    if (Number.isFinite(x) && Number.isFinite(y)) rows.push([x, y]);
  }
  return rows;
}

function mean(xs: number[]): number {
  return xs.reduce((s, v) => s + v, 0) / xs.length;
}
function median(xs: number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}
function pearson(xs: number[], ys: number[]): number {
  const mx = mean(xs), my = mean(ys);
  let sxy = 0, sxx = 0, syy = 0;
  for (let i = 0; i < xs.length; i++) {
    sxy += (xs[i] - mx) * (ys[i] - my);
    sxx += (xs[i] - mx) ** 2;
    syy += (ys[i] - my) ** 2;
  }
  return sxy / Math.sqrt(sxx * syy);
}
function leastSquares(xs: number[], ys: number[]): { slope: number; intercept: number } {
  const mx = mean(xs), my = mean(ys);
  let sxy = 0, sxx = 0;
  for (let i = 0; i < xs.length; i++) {
    sxy += (xs[i] - mx) * (ys[i] - my);
    sxx += (xs[i] - mx) ** 2;
  }
  const slope = sxy / sxx;
  return { slope, intercept: my - slope * mx };
}

/** num() equivalent for building expected strings (kept local to stay independent). */
function fmt(n: number): string {
  if (Object.is(n, -0)) n = 0;
  const r = Math.round(n * 1e6) / 1e6;
  return Number.isInteger(r) ? String(r) : String(parseFloat(r.toFixed(6)));
}

const err = (error: string) => ({ error });

// ── math1 oracles ───────────────────────────────────────────────────────────

const ORACLES: Record<string, Oracle> = {
  // Table → linear vs exponential, correct rate must match the data.
  genModelIdentify: (t) => {
    const rows = parseTable(t.question);
    if (rows.length !== 5) return err(`parsed ${rows.length} rows`);
    const prices = rows.map((r) => r[1]);
    const diffs = prices.slice(1).map((p, i) => p - prices[i]);
    const ratios = prices.slice(1).map((p, i) => p / prices[i]);
    const constDiff = Math.max(...diffs) - Math.min(...diffs) < 0.011;
    const constRatio = Math.max(...ratios) - Math.min(...ratios) < 0.005;
    if (constDiff === constRatio) return err('ambiguous table');
    if (constDiff) {
      const d = diffs[0];
      return {
        expected: `a linear model in which the price increases by $${d.toFixed(2)} each period`,
        alsoMatches: (c) => {
          const m = c.match(/\$(\d+\.\d{2})/);
          if (!m || !c.includes('linear')) return false;
          const claimed = parseFloat(m[1]);
          return diffs.every((dd) => Math.abs(dd - claimed) <= 0.011);
        },
      };
    }
    const pct = Math.round((ratios[0] - 1) * 100);
    return {
      expected: `an exponential model in which the price increases by ${pct}% each period`,
      alsoMatches: (c) => {
        const m = c.match(/(\d+)%/);
        if (!m || !c.includes('exponential')) return false;
        const claimed = 1 + parseInt(m[1]) / 100;
        return ratios.every((r) => Math.abs(r - claimed) <= 0.006);
      },
    };
  },

  // f(x) = a(factor)^x → growth rate percent.
  genGrowthRate: (t) => {
    const m = t.question.match(/\((\d+\.\d{2})\)\^x/);
    if (!m) return err('factor not found');
    const pct = Math.round((parseFloat(m[1]) - 1) * 100);
    return {
      expected: `${pct}%`,
      alsoMatches: (c) => parseFloat(c) === pct,
    };
  },

  // c(x) = a(b)^x evaluated at x0 — GR dollars.cents.
  genDecayEval: (t) => {
    const m = t.question.match(/c\((\d+)\) = (\d+)\((\d+\.\d{2})\)\^\{(\d+)\}/);
    if (!m) return err('pattern not found');
    const val = parseInt(m[2]) * Math.pow(parseFloat(m[3]), parseInt(m[4]));
    return { expected: val.toFixed(2) };
  },

  // f(x0) = m(x0) + b
  genEvalLinear: (t) => {
    const m = t.question.match(/f\((\d+)\) = (\d+)\((\d+)\) \+ (\d+)/);
    if (!m) return err('pattern not found');
    return { expected: fmt(parseInt(m[2]) * parseInt(m[3]) + parseInt(m[4])) };
  },

  // f(x) = B^x + kx, x0 from context.
  genEvalExpMix: (t) => {
    const q = t.question.match(/f\(x\) = (\d)\^x \+ (\d)x/);
    const c = (t.context ?? '').match(/f\((\d+)\)\?/);
    if (!q || !c) return err('pattern not found');
    const x0 = parseInt(c[1]);
    return { expected: fmt(Math.pow(parseInt(q[1]), x0) + parseInt(q[2]) * x0) };
  },

  // y = mx + b — slope is the per-unit rate of $m.
  genSlopeMeaning: (t) => {
    const m = t.question.match(/y = (\d+)x \+ (\d+)/);
    if (!m) return err('pattern not found');
    const rate = `$${m[1]}.`;
    return {
      expected: t.answer, // prose context varies; key check is uniqueness below
      alsoMatches: (c) => c.includes(rate) && !c.includes('flat fee'),
    };
  },

  // y = mx + b — y-intercept is the flat fee $b.
  genInterceptMeaning: (t) => {
    const m = t.question.match(/y = (\d+)x \+ (\d+)/);
    if (!m) return err('pattern not found');
    const fee = `flat fee of $${m[2]}.`;
    if (!t.answer.includes(fee)) return err(`answer does not state flat fee $${m[2]}`);
    return {
      expected: t.answer,
      alsoMatches: (c) => c.includes(fee),
    };
  },

  // Pearson r from a 5-point table, nearest thousandth.
  genCorrelationValue: (t) => {
    const rows = parseTable(t.question);
    if (rows.length !== 5) return err(`parsed ${rows.length} rows`);
    const r = pearson(rows.map((p) => p[0]), rows.map((p) => p[1]));
    const rr = Math.round(r * 1000) / 1000;
    return {
      expected: fmt(rr),
      alsoMatches: (c) => Math.abs(parseFloat(c) - r) <= 0.0015,
    };
  },

  // 10-point table → strong/weak × positive/negative description.
  genDescribeCorrelation: (t) => {
    const rows = parseTable(t.question);
    if (rows.length !== 10) return err(`parsed ${rows.length} rows`);
    const r = pearson(rows.map((p) => p[0]), rows.map((p) => p[1]));
    const strength = Math.abs(r) >= 0.8 ? 'strong' : 'weak';
    const direction = r >= 0 ? 'positive' : 'negative';
    return {
      expected: `There is a ${strength} ${direction} relationship.`,
      alsoMatches: (c) => {
        if (!c.startsWith('There is a')) return false;
        const neg = c.includes('negative');
        const strong = c.includes('strong');
        return neg === r < 0 && strong === Math.abs(r) >= 0.8 && !c.includes('no apparent');
      },
    };
  },

  // Least-squares prediction at x0, nearest hundred.
  genBestFitPredict: (t) => {
    const rows = parseTable(t.question);
    if (rows.length !== 8) return err(`parsed ${rows.length} rows`);
    const cm = (t.context ?? '').match(/x = ([\d,]+)/);
    if (!cm) return err('x0 not found in context');
    const x0 = parseInt(cm[1].replace(/,/g, ''));
    const { slope, intercept } = leastSquares(rows.map((p) => p[0]), rows.map((p) => p[1]));
    const pred = Math.round((slope * x0 + intercept) / 100) * 100;
    return {
      expected: pred.toLocaleString('en-US'),
      alsoMatches: (c) => Math.abs(parseInt(c.replace(/,/g, '')) - pred) < 50,
    };
  },

  // Point closest/farthest from the best-fit line (residual argmin/argmax).
  genResidualPick: (t) => {
    const rows = parseTable(t.question);
    if (rows.length !== 5) return err(`parsed ${rows.length} rows`);
    const mode = (t.context ?? '').includes('farthest') ? 'farthest' : 'closest';
    const { slope, intercept } = leastSquares(rows.map((p) => p[0]), rows.map((p) => p[1]));
    const residuals = rows.map(([x, y]) => Math.abs(y - (slope * x + intercept)));
    const target = mode === 'closest' ? residuals.indexOf(Math.min(...residuals)) : residuals.indexOf(Math.max(...residuals));
    const pt = (i: number) => `(${rows[i][0].toLocaleString('en-US')}, ${rows[i][1].toLocaleString('en-US')})`;
    return {
      expected: pt(target),
      alsoMatches: (c) => {
        const m = c.match(/\(([\d,]+), ([\d,]+)\)/);
        if (!m) return false;
        const i = rows.findIndex(([x, y]) => x === parseInt(m[1].replace(/,/g, '')) && y === parseInt(m[2].replace(/,/g, '')));
        return i === target;
      },
    };
  },

  // Adding an outlier: mean/median deltas recomputed from the context list.
  genOutlierEffect: (t) => {
    const cm = (t.context ?? '').match(/shown: ([\d, ]+)\. How would adding a data point of (\d+)/);
    if (!cm) return err('data not found in context');
    const data = cm[1].split(',').map((s) => parseInt(s.trim()));
    const extra = parseInt(cm[2]);
    const dMean = Math.round((mean([...data, extra]) - mean(data)) * 100) / 100;
    const dMed = Math.round((median([...data, extra]) - median(data)) * 100) / 100;
    const meanTxt = dMean === 0 ? 'remain the same' : `increase by ${fmt(dMean)}`;
    const medTxt = dMed === 0 ? 'remain the same' : `increase by ${fmt(dMed)}`;
    return { expected: `The mean would ${meanTxt}, and the median would ${medTxt}.` };
  },

  // Average rate of change between two context values.
  genAvgRateChange: (t) => {
    const cm = (t.context ?? '').match(/is (\d+(?:\.\d+)?), .*? is (\d+(?:\.\d+)?); when it is (\d+(?:\.\d+)?), it is (\d+(?:\.\d+)?)\./);
    if (!cm) return err('values not found in context');
    const [, x1, y1, x2, y2] = cm.map(Number);
    const r = Math.round(((y2 - y1) / (x2 - x1)) * 100) / 100;
    return {
      expected: fmt(r),
      alsoMatches: (c) => Math.abs(parseFloat(c) - (y2 - y1) / (x2 - x1)) < 0.005,
    };
  },

  // ── batch 2 ───────────────────────────────────────────────────────────────

  // Arithmetic table → f(n) = dn + a; every row must satisfy the choice.
  genTableRule: (t) => {
    const rows = parseTable(t.question);
    if (rows.length < 3) return err(`parsed ${rows.length} rows`);
    const d = (rows[1][1] - rows[0][1]) / (rows[1][0] - rows[0][0]);
    const a = rows[0][1] - d * rows[0][0];
    const fits = (c: string) => {
      const m = c.match(/f\(n\) = (-?\d*)n(?: \+ (-?\d+))?/);
      if (!m) return false;
      const dc = m[1] === '' || m[1] === undefined ? 1 : parseInt(m[1]);
      const ac = m[2] ? parseInt(m[2]) : 0;
      return rows.every(([n, v]) => Math.abs(dc * n + ac - v) < 1e-9);
    };
    return {
      expected: `f(n) = ${fmt(d)}n + ${fmt(a)}`,
      alsoMatches: fits,
    };
  },

  // x^2 - C = R → positive root sqrt(C + R).
  genSqrtSolve: (t) => {
    const m = t.question.match(/x\^2 - (\d+) = (-?\d+)/);
    if (!m) return err('equation not found');
    const x = Math.sqrt(parseInt(m[1]) + parseInt(m[2]));
    return { expected: fmt(Math.round(x * 1e6) / 1e6) };
  },

  // 2x2 linear system → x- or y-value of the solution (context says which).
  genSolveSystem: (t) => {
    const coeff = (s: string) => (s === '' ? 1 : s === '-' ? -1 : parseInt(s));
    const lines = [...t.question.matchAll(/(-?\d*)x ([+-]) (\d*)y = (-?\d+)/g)];
    if (lines.length !== 2) return err(`parsed ${lines.length} equations`);
    const [a, b, c] = [coeff(lines[0][1]), (lines[0][2] === '-' ? -1 : 1) * coeff(lines[0][3]), parseInt(lines[0][4])];
    const [d, e, f] = [coeff(lines[1][1]), (lines[1][2] === '-' ? -1 : 1) * coeff(lines[1][3]), parseInt(lines[1][4])];
    const D = a * e - b * d;
    if (D === 0) return err('degenerate system');
    const y = (a * f - c * d) / D;
    const x = (c * e - b * f) / D;
    const askY = !(t.context ?? '').includes('x-value');
    return { expected: fmt(Math.round((askY ? y : x) * 1e6) / 1e6) };
  },

  // Cubic P(x) = Ax^3 + Bx^2 + C (no x term) → sum of zeros = -B/A (Vieta).
  genVietaSum: (t) => {
    const m = t.question.match(/P\(x\) = (-?\d+)x\^3 ([+-]) (\d*)x\^2 ([+-]) (\d+)/);
    if (!m) return err('polynomial not found');
    const A = parseInt(m[1]);
    const B = (m[2] === '-' ? -1 : 1) * (m[3] === '' ? 1 : parseInt(m[3]));
    return { expected: fmt(Math.round((-B / A) * 1e6) / 1e6) };
  },

  // B^{Kx ± S} = V → x = (log_B(V) ∓ S)/K, nearest hundredth.
  genExpSolveGR: (t) => {
    const m = t.question.match(/(\d+)\^\{(?:(\d*)x)? ?([+-]) ?(\d+)\} = (\d+)/);
    if (!m) return err('equation not found');
    const B = parseInt(m[1]);
    const k = m[2] === undefined || m[2] === '' ? 1 : parseInt(m[2]);
    const s = (m[3] === '-' ? -1 : 1) * parseInt(m[4]);
    const x = (Math.log(parseInt(m[5])) / Math.log(B) - s) / k;
    return { expected: (Math.round(x * 100) / 100).toFixed(2) };
  },

  // V = B^{x} or V = B^{x - S} → nearest ten-thousandth.
  genExpSolveMC: (t) => {
    const m = t.question.match(/(\d+) = (\d+)\^\{x(?: - (\d+))?\}/);
    if (!m) return err('equation not found');
    const x = (m[3] ? parseInt(m[3]) : 0) + Math.log(parseInt(m[1])) / Math.log(parseInt(m[2]));
    const expected = x.toFixed(4);
    return {
      expected,
      alsoMatches: (c) => Math.abs(parseFloat(c) - x) < 0.00005,
    };
  },

  // x^2 + y^2 [+ Dx] [+ Ey] + F = 0 → r = sqrt((D/2)^2 + (E/2)^2 - F).
  genCircleRadius: (t) => {
    const m = t.question.match(/x\^2 \+ y\^2(?: ([+-]) (\d+)x)?(?: ([+-]) (\d+)y)?(?: ([+-]) (\d+))? = 0/);
    if (!m) return err('circle equation not found');
    const D = m[1] ? (m[1] === '-' ? -1 : 1) * parseInt(m[2]) : 0;
    const E = m[3] ? (m[3] === '-' ? -1 : 1) * parseInt(m[4]) : 0;
    const F = m[5] ? (m[5] === '-' ? -1 : 1) * parseInt(m[6]) : 0;
    const r2 = (D / 2) ** 2 + (E / 2) ** 2 - F;
    if (r2 <= 0) return err('no real circle');
    return { expected: fmt(Math.round(Math.sqrt(r2) * 1e6) / 1e6) };
  },

  // Linear table → slope between any two rows.
  genSlopeFromTable: (t) => {
    const rows = parseTable(t.question);
    if (rows.length < 2) return err(`parsed ${rows.length} rows`);
    const slope = (rows[1][1] - rows[0][1]) / (rows[1][0] - rows[0][0]);
    for (let i = 2; i < rows.length; i++) {
      const s2 = (rows[i][1] - rows[0][1]) / (rows[i][0] - rows[0][0]);
      if (Math.abs(s2 - slope) > 1e-9) return err('table is not linear');
    }
    return { expected: fmt(Math.round(slope * 1e6) / 1e6) };
  },

  // Linear table → y-intercept.
  genYInterceptFromTable: (t) => {
    const rows = parseTable(t.question);
    if (rows.length < 2) return err(`parsed ${rows.length} rows`);
    const slope = (rows[1][1] - rows[0][1]) / (rows[1][0] - rows[0][0]);
    const b = rows[0][1] - slope * rows[0][0];
    return { expected: fmt(Math.round(b * 1e6) / 1e6) };
  },

  // Cost table (per-ticket + fixed fee) → the fee is the y-intercept.
  genFeeFromTable: (t) => {
    const rows = parseTable(t.question);
    if (rows.length < 2) return err(`parsed ${rows.length} rows`);
    const slope = (rows[1][1] - rows[0][1]) / (rows[1][0] - rows[0][0]);
    const b = rows[0][1] - slope * rows[0][0];
    return { expected: fmt(Math.round(b * 1e6) / 1e6) };
  },

  // (a/b) mile in (c/d) hour → rate × H hours.
  genUnitRateFractions: (t) => {
    const m = (t.context ?? '').match(/travels (\d+)\/(\d+) mile in (\d+)\/(\d+) hour.*?in (\d+) hours/);
    if (!m) return err('rates not found in context');
    const rate = (parseInt(m[1]) / parseInt(m[2])) / (parseInt(m[3]) / parseInt(m[4]));
    return { expected: fmt(Math.round(rate * parseInt(m[5]) * 1e6) / 1e6) };
  },

  // N × A − B money arithmetic, exact cents.
  genDecimalOps: (t) => {
    const m = t.question.match(/(\d+) \\times (\d+\.\d{2}) - (\d+\.\d{2})/);
    if (!m) return err('expression not found');
    const v = Math.round((parseInt(m[1]) * parseFloat(m[2]) - parseFloat(m[3])) * 100) / 100;
    return { expected: v.toFixed(2) };
  },

  // ── batch 3 ───────────────────────────────────────────────────────────────

  // A(Bx ± C) = D(Ex ± F) → expand and solve.
  genSolveBothSides: (t) => {
    const m = t.question.match(/(\d+)\((\d*)x ([+-]) (\d+)\) = (\d+)\((\d*)x ([+-]) (\d+)\)/);
    if (!m) return err('equation not found');
    const A = parseInt(m[1]), B = m[2] === '' ? 1 : parseInt(m[2]), C = (m[3] === '-' ? -1 : 1) * parseInt(m[4]);
    const D = parseInt(m[5]), E = m[6] === '' ? 1 : parseInt(m[6]), F = (m[7] === '-' ? -1 : 1) * parseInt(m[8]);
    const x = (D * F - A * C) / (A * B - D * E);
    return { expected: fmt(Math.round(x * 1e6) / 1e6) };
  },

  // 2L + 2(L - k) = P → L = (P + 2k)/4.
  genPerimeterWord: (t) => {
    const m = t.question.match(/2L \+ 2\(L - (\d+)\) = (\d+)/);
    if (!m) return err('equation not found');
    const L = (parseInt(m[2]) + 2 * parseInt(m[1])) / 4;
    return { expected: fmt(L) };
  },

  // Ax + B = C or A(x ± B) = C.
  genSolveSimple: (t) => {
    let m = t.question.match(/(\d+)x ([+-]) (\d+) = (-?\d+)/);
    if (m) {
      const x = (parseInt(m[4]) - (m[2] === '-' ? -1 : 1) * parseInt(m[3])) / parseInt(m[1]);
      return { expected: fmt(Math.round(x * 1e6) / 1e6) };
    }
    m = t.question.match(/(\d+)\(x ([+-]) (\d+)\) = (-?\d+)/);
    if (!m) return err('equation not found');
    const x = (parseInt(m[4]) / parseInt(m[1]) - (m[2] === '-' ? -1 : 1) * parseInt(m[3]));
    return { expected: fmt(Math.round(x * 1e6) / 1e6) };
  },

  // F + Rx ≤ B → floor((B - F)/R).
  genBudgetMax: (t) => {
    const m = t.question.match(/([\d.]+) \+ ([\d.]+)x \\leq ([\d.]+)/);
    if (!m) return err('inequality not found');
    const v = (parseFloat(m[3]) - parseFloat(m[1])) / parseFloat(m[2]);
    return { expected: fmt(Math.floor(v + 1e-9)) };
  },

  // P = 2(ax + b) + 2x → (2a+2)x + 2b.
  genPerimeterExpression: (t) => {
    const m = t.question.match(/P = 2\((\d*)x \+ (\d+)\) \+ 2x/);
    if (!m) return err('expression not found');
    const a = m[1] === '' ? 1 : parseInt(m[1]);
    const b = parseInt(m[2]);
    const expected = `${2 * a + 2}x + ${2 * b}`;
    const fits = (c: string) => {
      const cm = c.match(/^(\d+)x \+ (\d+)$/);
      return !!cm && parseInt(cm[1]) === 2 * a + 2 && parseInt(cm[2]) === 2 * b;
    };
    return { expected, alsoMatches: fits };
  },

  // a_{n+1} = a_n ± d, a_1 = v → a_n = dn + (v - d).
  genRecursiveExplicit: (t) => {
    const m = t.question.match(/a_\{n\+1\} = a_n ([+-]) (\d+), \\quad a_1 = (-?\d+)/);
    if (!m) return err('recursion not found');
    const d = (m[1] === '-' ? -1 : 1) * parseInt(m[2]);
    const v = parseInt(m[3]);
    const b = v - d;
    const dStr = d === 1 ? '' : d === -1 ? '-' : String(d);
    const expected = `a_n = ${dStr}n ${b >= 0 ? '+' : '-'} ${Math.abs(b)}`;
    const fits = (c: string) => {
      const cm = c.match(/a_n = (-?\d*)n ([+-]) (\d+)/);
      if (!cm) return false;
      const dc = cm[1] === '' ? 1 : cm[1] === '-' ? -1 : parseInt(cm[1]);
      const bc = (cm[2] === '-' ? -1 : 1) * parseInt(cm[3]);
      return dc === d && bc === b;
    };
    return { expected, alsoMatches: fits };
  },

  // m(x) = g(x) - h(x) from context coefficients.
  genSavingsDiff: (t) => {
    const m = (t.context ?? '').match(/g\(x\) = ([\d.]+)x \+ ([\d.]+).*h\(x\) = ([\d.]+)x \+ ([\d.]+)/);
    if (!m) return err('functions not found in context');
    const p = Math.round((parseFloat(m[1]) - parseFloat(m[3])) * 100) / 100;
    const q = Math.round((parseFloat(m[2]) - parseFloat(m[4])) * 100) / 100;
    const expected = `m(x) = ${p.toFixed(2)}x + ${q.toFixed(2)}`;
    const fits = (c: string) => {
      const cm = c.match(/m\(x\) = ([\d.]+)x \+ ([\d.]+)/);
      return !!cm && Math.abs(parseFloat(cm[1]) - p) < 1e-9 && Math.abs(parseFloat(cm[2]) - q) < 1e-9;
    };
    return { expected, alsoMatches: fits };
  },

  // Cost table (fee + hourly) → initial fee is the y-intercept.
  genInitialFee: (t) => {
    const rows = parseTable(t.question);
    if (rows.length < 2) return err(`parsed ${rows.length} rows`);
    const slope = (rows[1][1] - rows[0][1]) / (rows[1][0] - rows[0][0]);
    const b = rows[0][1] - slope * rows[0][0];
    return { expected: fmt(Math.round(b * 1e6) / 1e6) };
  },

  // f(x) = -ax^2 + bx → jump distance is the nonzero root b/a.
  genProjectileRoots: (t) => {
    const m = t.question.match(/f\(x\) = -(\d*)x\^2 \+ (\d+)x/);
    if (!m) return err('function not found');
    const a = m[1] === '' ? 1 : parseInt(m[1]);
    return { expected: fmt(parseInt(m[2]) / a) };
  },

  // h(x) = -16x^2 + bx + c → max height c + b^2/64.
  genVertexMax: (t) => {
    const m = t.question.match(/h\(x\) = -16x\^2 \+ (\d+)x \+ (\d+)/);
    if (!m) return err('function not found');
    const b = parseInt(m[1]), c = parseInt(m[2]);
    return { expected: fmt(c + (b * b) / 64) };
  },

  // ── batch 4: m3 rational expressions ─────────────────────────────────────

  // f(x) = N(x)/quadratic → positive root of the denominator.
  genDiscontinuityPos: (t) => {
    const m = t.question.match(/x\^2 ([+-]) (\d*)x ([+-]) (\d+)}/);
    if (!m) return err('denominator not found');
    const b = (m[1] === '-' ? -1 : 1) * (m[2] === '' ? 1 : parseInt(m[2]));
    const c = (m[3] === '-' ? -1 : 1) * parseInt(m[4]);
    const disc = b * b - 4 * c;
    if (disc < 0) return err('no real roots');
    const roots = [(-b + Math.sqrt(disc)) / 2, (-b - Math.sqrt(disc)) / 2];
    const pos = roots.filter((r) => r > 0);
    if (pos.length !== 1) return err(`expected 1 positive root, got ${pos.length}`);
    return {
      expected: `x = ${fmt(pos[0])}`,
      alsoMatches: (ch) => {
        const cm = ch.match(/x = (-?\d+)/);
        return !!cm && parseInt(cm[1]) > 0 && roots.some((r) => Math.abs(r - parseInt(cm[1])) < 1e-9);
      },
    };
  },

  // (x-a)/(x+a) - (x+a)/(x-a) = -4ax/(x^2 - a^2).
  genSubtractRationals: (t) => {
    const m = t.question.match(/\\frac\{x - (\d+)\}\{x \+ (\d+)\} - \\frac\{x \+ \d+\}\{x - \d+\}/);
    if (!m || m[1] !== m[2]) return err('pattern not found');
    const a = parseInt(m[1]);
    return { expected: `\\frac{-${4 * a}x}{x^2 - ${a * a}}` };
  },

  // x/(x-a) + 1/(x-b) = c/(x^2-(a+b)x+ab) → exactly one non-extraneous root.
  genRationalEquation: (t) => {
    const m = t.question.match(/\\frac\{x\}\{x - (\d+)\} \+ \\frac\{1\}\{x - (\d+)\} = \\frac\{(-?\d+)\}\{x\^2 - (\d+)x \+ (\d+)\}/);
    if (!m) return err('equation not found');
    const a = parseInt(m[1]), b = parseInt(m[2]), c = parseInt(m[3]);
    const D = (b - 1) * (b - 1) + 4 * (a + c);
    if (D < 0) return err('no real roots');
    const roots = [(b - 1 + Math.sqrt(D)) / 2, (b - 1 - Math.sqrt(D)) / 2];
    const distinct = Math.abs(roots[0] - roots[1]) < 1e-9 ? [roots[0]] : roots;
    const valid = distinct.filter((r) => Math.abs(r - a) > 1e-9 && Math.abs(r - b) > 1e-9);
    if (valid.length !== 1) return err(`ambiguous: ${valid.length} valid roots`);
    return { expected: fmt(Math.round(valid[0] * 1e6) / 1e6) };
  },

  // R = (x + a)/(bx ± c) → x = (a - R*c)/(R*b - 1).
  genRationalProportion: (t) => {
    const m = t.question.match(/([\d.]+) = \\frac\{x \+ (\d+)\}\{(\d+)x ([+-]) (\d+)\}/);
    if (!m) return err('equation not found');
    const R = parseFloat(m[1]), a = parseInt(m[2]), b = parseInt(m[3]);
    const c = (m[4] === '-' ? -1 : 1) * parseInt(m[5]);
    const x = (a - R * c) / (R * b - 1);
    return { expected: fmt(Math.round(x * 1e6) / 1e6) };
  },

  // f(x) = ax ± b, g(x) = N/(x ± c) → key must be a root of (ax+b)(x+c) = N.
  genSolveLinearRational: (t) => {
    const fm = t.question.match(/f\(x\) = (?:(\d*)x)?(?: ([+-]) (\d+))? \\qquad g\(x\) = \\frac\{(-?\d+)\}\{x ([+-]) (\d+)\}/);
    if (!fm || fm[1] === undefined && fm[3] === undefined) return err('functions not found');
    const a = fm[1] === undefined ? 0 : fm[1] === '' ? 1 : parseInt(fm[1]);
    const b = fm[3] === undefined ? 0 : (fm[2] === '-' ? -1 : 1) * parseInt(fm[3]);
    const N = parseInt(fm[4]);
    const c = (fm[5] === '-' ? -1 : 1) * parseInt(fm[6]);
    // (ax + b)(x + c) = N → a x^2 + (ac + b) x + (bc - N) = 0
    const A = a, B = a * c + b, C = b * c - N;
    const D = B * B - 4 * A * C;
    if (D < 0) return err('no real roots');
    const roots = A === 0 ? [-C / B] : [(-B + Math.sqrt(D)) / (2 * A), (-B - Math.sqrt(D)) / (2 * A)];
    const key = parseFloat(t.answer);
    if (!roots.some((r) => Math.abs(r - key) < 1e-6)) {
      return { expected: fmt(Math.round(roots[0] * 1e6) / 1e6) }; // key matches no root → mismatch FAIL
    }
    return {
      expected: t.answer,
      alsoMatches: (ch) => {
        const v = parseFloat(ch);
        return Number.isFinite(v) && roots.some((r) => Math.abs(r - v) < 1e-6);
      },
    };
  },

  // Intersection of h(x)=(x±p)/(x-q) with quadratic k(x): the key y must
  // satisfy k(x) = y at some x ≠ q where h(x) = y too.
  genIntersectionY: (t) => {
    const hm = t.question.match(/h\(x\) = \\frac\{x ([+-]) (\d+)\}\{x ([+-]) (\d+)\}/);
    const km = t.question.match(/k\(x\) = -x\^2 ([+-]) (\d+)x ([+-]) \\frac\{(\d+)\}\{(\d+)\}/);
    if (!hm || !km) return err('functions not found');
    const p = (hm[1] === '-' ? -1 : 1) * parseInt(hm[2]);
    const q = (hm[3] === '-' ? -1 : 1) * parseInt(hm[4]); // denominator x + q → pole at -q
    const B = (km[1] === '-' ? -1 : 1) * parseInt(km[2]);
    const C = (km[3] === '-' ? -1 : 1) * (parseInt(km[4]) / parseInt(km[5]));
    const h = (x: number) => (x + p) / (x + q);
    const k = (x: number) => -(x * x) + B * x + C;
    const yKey = parseFloat(t.answer);
    // solve k(x) = yKey → -x^2 + Bx + (C - yKey) = 0
    const disc = B * B + 4 * (C - yKey);
    if (disc < 0) return { expected: '(no intersection)' };
    const xs = [(B + Math.sqrt(disc)) / 2, (B - Math.sqrt(disc)) / 2];
    const ok = xs.some((x) => Math.abs(x + q) > 1e-9 && Math.abs(h(x) - yKey) < 0.005);
    return { expected: ok ? t.answer : '(key is not an intersection)' };
  },

  // ── batch 5: g7/g8 statistics & geometry ─────────────────────────────────

  // Two 5-value columns: find the unique choice whose claims about means and
  // MADs are all true — computed from the table, not from the key.
  genMeanMADTable: (t) => {
    const rows = parseTable(t.question);
    if (rows.length !== 5) return err(`parsed ${rows.length} rows`);
    const A = rows.map((r) => r[0]), B = rows.map((r) => r[1]);
    const mad = (xs: number[]) => mean(xs.map((v) => Math.abs(v - mean(xs))));
    const mA = mean(A), mB = mean(B), dA = mad(A), dB = mad(B);
    const truth = (c: string) => {
      const claims: boolean[] = [];
      if (c.includes('means are equal')) claims.push(Math.abs(mA - mB) < 0.01);
      if (/Class A has a greater mean(?! absolute)/.test(c)) claims.push(mA > mB + 0.01);
      if (/Class B has a greater mean(?! absolute)/.test(c)) claims.push(mB > mA + 0.01);
      if (c.includes('MADs are equal')) claims.push(Math.abs(dA - dB) < 0.01);
      if (c.includes('Class A has a greater mean absolute deviation')) claims.push(dA > dB + 0.01);
      if (c.includes('Class B has a greater mean absolute deviation')) claims.push(dB > dA + 0.01);
      return claims.length > 0 && claims.every(Boolean);
    };
    const trueChoices = (t.choices ?? []).filter(truth);
    if (trueChoices.length !== 1) return err(`${trueChoices.length} true statements`);
    return { expected: trueChoices[0], alsoMatches: truth };
  },

  // Two 5-value columns: unique choice with true mean/median claims.
  genMeanMedianTable: (t) => {
    const rows = parseTable(t.question);
    if (rows.length !== 5) return err(`parsed ${rows.length} rows`);
    const A = rows.map((r) => r[0]), B = rows.map((r) => r[1]);
    const mA = mean(A), mB = mean(B), medA = median(A), medB = median(B);
    const truth = (c: string) => {
      const claims: boolean[] = [];
      if (c.includes('means are equal')) claims.push(Math.abs(mA - mB) < 0.01);
      if (/Team A has a greater mean\b/.test(c)) claims.push(mA > mB + 0.01);
      if (/Team B has a greater mean\b/.test(c)) claims.push(mB > mA + 0.01);
      if (c.includes('medians are equal')) claims.push(Math.abs(medA - medB) < 0.01);
      // median claims appear both as "Team X has a greater median" and as
      // "Team X has a greater mean and a greater median" (shared subject)
      if (/Team A has a greater median/.test(c) || /Team A has a greater mean[^,]*and a greater median/.test(c)) claims.push(medA > medB + 0.01);
      if (/Team B has a greater median/.test(c) || /Team B has a greater mean[^,]*and a greater median/.test(c)) claims.push(medB > medA + 0.01);
      // if the choice quotes the means, they must be the real ones
      const vm = c.match(/\(([\d.]+) vs ([\d.]+)\)/);
      if (vm) claims.push(Math.abs(parseFloat(vm[1]) - Math.round(mA * 10) / 10) < 0.05
        && Math.abs(parseFloat(vm[2]) - Math.round(mB * 10) / 10) < 0.05);
      return claims.length > 0 && claims.every(Boolean);
    };
    const trueChoices = (t.choices ?? []).filter(truth);
    if (trueChoices.length !== 1) return err(`${trueChoices.length} true statements`);
    return { expected: trueChoices[0], alsoMatches: truth };
  },

  // Two-way table: the unique choice whose count matches the named category.
  genTwoWayTable: (t) => {
    const cells = [...t.question.matchAll(/& (\d+) & (\d+) & (\d+)/g)].map((m) => m.slice(1).map(Number));
    if (cells.length < 3) return err(`parsed ${cells.length} data rows`);
    const [both, bOnly, bTotal] = cells[0];
    const [aOnly, neither] = cells[1];
    const [aTotal, , grand] = cells[2];
    if (both + bOnly !== bTotal || both + aOnly !== aTotal) return err('table does not add up');
    const valueOf = (phrase: string): number | null => {
      if (phrase === 'both sports') return both;
      if (phrase === 'neither sport') return neither;
      if (phrase === 'Sport A') return aTotal;
      if (phrase === 'Sport B') return bTotal;
      return null;
    };
    const truth = (c: string) => {
      const cm = c.match(/^(\d+) students play (.+)$/);
      if (!cm) return false;
      const v = valueOf(cm[2]);
      return v !== null && parseInt(cm[1]) === v;
    };
    const trueChoices = (t.choices ?? []).filter(truth);
    if (trueChoices.length !== 1) return err(`${trueChoices.length} true statements`);
    void grand;
    return { expected: trueChoices[0], alsoMatches: truth };
  },

  // Exterior angle: (ax+b) + (cx+d) = (ex+f) → angle = e*x + f.
  genExteriorAngle: (t) => {
    const m = t.question.match(/\((\d+)x \+ (\d+)\) \+ \((\d+)x \+ (\d+)\) = \((\d+)x ([+-]) (\d+)\)/);
    if (!m) return err('equation not found');
    const a = parseInt(m[1]), b = parseInt(m[2]), c = parseInt(m[3]), d = parseInt(m[4]);
    const e = parseInt(m[5]), f = (m[6] === '-' ? -1 : 1) * parseInt(m[7]);
    const x = (f - b - d) / (a + c - e);
    const angle = e * x + f;
    return {
      expected: fmt(Math.round(angle * 100) / 100),
      alsoMatches: (ch) => Math.abs(parseFloat(ch) - angle) < 0.01,
    };
  },

  // Ladder: sqrt(h^2 - b^2), nearest whole unit.
  genPythagoreanLadder: (t) => {
    const m = t.question.match(/\\sqrt\{(\d+)\^2 - (\d+)\^2\}/);
    if (!m) return err('expression not found');
    const v = Math.sqrt(parseInt(m[1]) ** 2 - parseInt(m[2]) ** 2);
    return {
      expected: fmt(Math.round(v)),
      alsoMatches: (ch) => Math.abs(parseFloat(ch) - v) < 0.5,
    };
  },

  // Cone: V = (1/3)(3.14) r^2 h, nearest whole unit.
  genConeVolume: (t) => {
    const m = t.question.match(/V = \\frac\{1\}\{3\}\(3\.14\)\((\d+)\)\^2\((\d+)\)/);
    if (!m) return err('formula not found');
    const r = parseInt(m[1]), h = parseInt(m[2]);
    const v = (3.14 * r * r * h) / 3; // same op order as the factory (FP-exact match)
    return {
      expected: fmt(Math.round(v)),
      alsoMatches: (ch) => Math.abs(parseFloat(ch) - v) < 0.5,
    };
  },

  // ── batch 6: g6/g7/g8 geometry ───────────────────────────────────────────

  // Quadrilateral vertices in context → shoelace area.
  genTrapezoidArea: (t) => {
    const pts = [...(t.context ?? '').matchAll(/\((-?\d+), (-?\d+)\)/g)].map((m) => [parseInt(m[1]), parseInt(m[2])]);
    if (pts.length !== 4) return err(`parsed ${pts.length} points`);
    let s = 0;
    for (let i = 0; i < 4; i++) {
      const [x1, y1] = pts[i], [x2, y2] = pts[(i + 1) % 4];
      s += x1 * y2 - x2 * y1;
    }
    const area = Math.abs(s) / 2;
    return {
      expected: fmt(area),
      alsoMatches: (ch) => Math.abs(parseFloat(ch) - area) < 1e-9,
    };
  },

  // Cylinder: V = (3.14) r^2 h, nearest tenth (factory op order).
  genCylinderVolume: (t) => {
    const m = t.question.match(/V = \(3\.14\)\((\d+(?:\.\d+)?)\)\^2\((\d+(?:\.\d+)?)\)/);
    if (!m) return err('formula not found');
    const v = 3.14 * parseFloat(m[1]) * parseFloat(m[1]) * parseFloat(m[2]);
    const tenth = Math.round(v * 10) / 10;
    return {
      expected: tenth.toFixed(1),
      alsoMatches: (ch) => Math.abs(parseFloat(ch) - v) < 0.05,
    };
  },

  // Complementary: x + (kx ± c) = 90 → x = (90 ∓ c)/(1 + k).
  genComplementaryAngles: (t) => {
    const m = t.question.match(/x \+ \((\d+)x ([+-]) (\d+)\) = 90/);
    if (!m) return err('equation not found');
    const c = (m[2] === '-' ? -1 : 1) * parseInt(m[3]);
    const x = (90 - c) / (1 + parseInt(m[1]));
    return { expected: fmt(Math.round(x * 1e6) / 1e6) };
  },

  // Cube: s^3 - v remaining capacity.
  genCubeVolume: (t) => {
    const m = t.question.match(/(\d+)\^3 - (\d+)/);
    if (!m) return err('expression not found');
    return { expected: fmt(parseInt(m[1]) ** 3 - parseInt(m[2])) };
  },

  // Prism surface: dimensions live in the stemSvg text labels ("N cm").
  genPrismSurface: (t) => {
    const dims = [...((t as any).stemSvg ?? '').matchAll(/<text[^>]*>(\d+) cm<\/text>/g)].map((m) => parseInt(m[1]));
    if (dims.length !== 3) return err(`parsed dims ${JSON.stringify(dims)}`);
    const [l, w, h] = dims;
    const sa = 2 * (l * w + l * h + w * h);
    return {
      expected: fmt(sa),
      alsoMatches: (ch) => Math.abs(parseFloat(ch) - sa) < 1e-9,
    };
  },

  // Distance: read the rendered sqrt expression directly.
  genDistanceExact: (t) => {
    const m = t.question.match(/\\sqrt\{\((-?\d+) - \((-?\d+)\)\)\^2 \+ \((-?\d+) - \((-?\d+)\)\)\^2\}/);
    if (!m) return err('expression not found');
    const dx = parseInt(m[1]) - parseInt(m[2]);
    const dy = parseInt(m[3]) - parseInt(m[4]);
    return { expected: fmt(Math.round(Math.sqrt(dx * dx + dy * dy) * 1e6) / 1e6) };
  },

  // ── batch 7: g6 statistics/number system + g7 probability ────────────────

  // Mean of the dollar amounts listed in context, to the cent (integer cents).
  genMeanDeposits: (t) => {
    const amounts = [...(t.context ?? '').matchAll(/\$(\d+)\.(\d{2})/g)].map((m) => parseInt(m[1]) * 100 + parseInt(m[2]));
    if (amounts.length < 2) return err(`parsed ${amounts.length} amounts`);
    const sumCents = amounts.reduce((s, a) => s + a, 0);
    if (sumCents % 4 === 2) return err('half-cent tie'); // factory must avoid these
    const v = Math.round(sumCents / 4) / 100;
    return { expected: v.toFixed(2) };
  },

  // 5 scores + target average → x >= 6*target - sum.
  genLowestScoreSix: (t) => {
    const m = (t.context ?? '').match(/scores on 5 quizzes: ([\d, ]+)\..*?at least (\d+)/);
    if (!m) return err('scores not found in context');
    const sum = m[1].split(',').reduce((s, v) => s + parseInt(v.trim()), 0);
    const x = 6 * parseInt(m[2]) - sum;
    return {
      expected: fmt(x),
      alsoMatches: (c) => parseInt(c) === x, // asks for the LOWEST such score
    };
  },

  // N ÷ d exact division.
  genLongDivision: (t) => {
    const m = t.question.match(/(\d+) \\div (\d+)/);
    if (!m) return err('expression not found');
    const v = parseInt(m[1]) / parseInt(m[2]);
    return { expected: fmt(Math.round(v * 1e6) / 1e6) };
  },

  // (w n1/d1) ÷ (n2/d2) mixed-number division.
  genMixedDivFraction: (t) => {
    const m = t.question.match(/(\d+) \\frac\{(\d+)\}\{(\d+)\} \\div \\frac\{(\d+)\}\{(\d+)\}/);
    if (!m) return err('expression not found');
    const dividend = parseInt(m[1]) + parseInt(m[2]) / parseInt(m[3]);
    const divisor = parseInt(m[4]) / parseInt(m[5]);
    return { expected: fmt(Math.round((dividend / divisor) * 1e6) / 1e6) };
  },

  // Cube event AND coin flip: count cube outcomes / 6 × 1/2, reduced.
  genCubeCoinCompound: (t) => {
    const ctx = t.context ?? '';
    let cubeOutcomes = 0;
    if (ctx.includes('an even number')) cubeOutcomes = 3;
    else if (ctx.includes('an odd number')) cubeOutcomes = 3;
    else {
      const gt = ctx.match(/greater than (\d+)/);
      const lt = ctx.match(/less than (\d+)/);
      const or2 = ctx.match(/rolling a (\d) OR a (\d)/);
      if (gt) cubeOutcomes = 6 - parseInt(gt[1]);
      else if (lt) cubeOutcomes = parseInt(lt[1]) - 1;
      else if (or2) cubeOutcomes = or2[1] === or2[2] ? 1 : 2;
      else return err('cube event not found');
    }
    // cubeOutcomes/6 × 1/2 = cubeOutcomes/12, reduce
    const g = (a: number, b: number): number => (b === 0 ? a : g(b, a % b));
    const n = cubeOutcomes, d = 12;
    const gg = g(n, d);
    return { expected: `${n / gg}/${d / gg}` };
  },

  // P(not) = 1 - n/d, reduced.
  genProbComplement: (t) => {
    const m = t.question.match(/1 - (\d+)\/(\d+)/);
    if (!m) return err('expression not found');
    const n = parseInt(m[1]), d = parseInt(m[2]);
    const g = (a: number, b: number): number => (b === 0 ? a : g(b, a % b));
    const num2 = d - n;
    const gg = g(num2, d);
    return { expected: `${num2 / gg}/${d / gg}` };
  },

  // ── batch 8: g7/g8 expressions & equations ───────────────────────────────

  // x·10^a = M·(b·10^c) → x = M·b·10^(c−a).
  genSciNotationSolve: (t) => {
    const m = t.question.match(/x \\times 10\^\{(-?\d+)\} = (\d+) \\times \((\d+) \\times 10\^\{(-?\d+)\}\)/);
    if (!m) return err('equation not found');
    const x = parseInt(m[2]) * parseInt(m[3]) * Math.pow(10, parseInt(m[4]) - parseInt(m[1]));
    return { expected: fmt(x) };
  },

  // B^p · B^q / B^r = B^(p+q−r).
  genExponentChain: (t) => {
    const m = t.question.match(/\\frac\{(\d+)\^\{(\d+)\} \\cdot (\d+)\^\{(\d+)\}\}\{(\d+)\^\{(\d+)\}\}/);
    if (!m) return err('expression not found');
    if (!(m[1] === m[3] && m[3] === m[5])) return err('bases differ');
    const v = Math.pow(parseInt(m[1]), parseInt(m[2]) + parseInt(m[4]) - parseInt(m[6]));
    return { expected: fmt(v) };
  },

  // ½(ax + b) = cx + d − ex → x = (d − b/2)/(a/2 − (c−e)); identity = bug.
  genSolveDistributeFraction: (t) => {
    const m = t.question.match(/\\frac\{1\}\{2\}\((\d+)x \+ (\d+)\) = (\d+)x(?: ([+-]) (\d+))? - (\d*)x/);
    if (!m) return err('equation not found');
    const a = parseInt(m[1]), b = parseInt(m[2]), c = parseInt(m[3]);
    const d = m[5] === undefined ? 0 : (m[4] === '-' ? -1 : 1) * parseInt(m[5]);
    const e = m[6] === '' ? 1 : parseInt(m[6]);
    const denom = a / 2 - (c - e);
    if (denom === 0) return err('identity or contradiction — factory bug');
    return { expected: fmt(Math.round(((d - b / 2) / denom) * 1e6) / 1e6) };
  },

  // Ax + B(x − C) − Dx + E → (A+B−D)x + (E − BC).
  genCombineLikeTerms: (t) => {
    const m = t.question.match(/(\d+)x \+ (\d+)\(x - (\d+)\) - (\d+)x \+ (\d+)/);
    if (!m) return err('expression not found');
    const coef = parseInt(m[1]) + parseInt(m[2]) - parseInt(m[4]);
    const konst = parseInt(m[5]) - parseInt(m[2]) * parseInt(m[3]);
    const expected = coef === 0 ? fmt(konst) : `${coef}x ${konst >= 0 ? '+' : '-'} ${Math.abs(konst)}`;
    const fits = (c: string) => {
      if (coef === 0) return c === fmt(konst);
      const cm = c.match(/(-?\d+)x ([+-]) (\d+)/);
      if (!cm) return false;
      return parseInt(cm[1]) === coef && (cm[2] === '-' ? -1 : 1) * parseInt(cm[3]) === konst;
    };
    return { expected, alsoMatches: fits };
  },

  // (ax − by)/(cz − d) evaluated at context values, as a reduced LaTeX fraction.
  genEvaluateExpression: (t) => {
    const qm = t.question.match(/\\frac\{(\d+)x - (\d+)y\}\{(\d+)z - (\d+)\}/);
    const cm = (t.context ?? '').match(/x = (-?\d+), y = (-?\d+), and z = (-?\d+)/);
    if (!qm || !cm) return err('expression or values not found');
    const [, x, y, z] = cm.map(Number);
    const num = parseInt(qm[1]) * x - parseInt(qm[2]) * y;
    const den = parseInt(qm[3]) * z - parseInt(qm[4]);
    if (den === 0) return err('zero denominator');
    const gcd = (p: number, q: number): number => (q === 0 ? p : gcd(q, p % q));
    const g = gcd(Math.abs(num), Math.abs(den));
    let n = num / g, d = den / g;
    if (d < 0) { n = -n; d = -d; }
    const expected = d === 1 ? fmt(n) : `${n < 0 ? '-' : ''}\\frac{${Math.abs(n)}}{${d}}`;
    return { expected };
  },

  // Mean of signed temperatures from context.
  genSignedMean: (t) => {
    const temps = [...(t.context ?? '').matchAll(/(-?\d+)°F/g)].map((m) => parseInt(m[1]));
    if (temps.length < 2) return err(`parsed ${temps.length} temps`);
    const v = temps.reduce((s, x) => s + x, 0) / temps.length;
    return { expected: fmt(Math.round(v * 1e6) / 1e6) };
  },

  // ── batch 9: m1 exponents/geometry + m3 polynomials ──────────────────────

  // Power tower: product of all numeric exponents.
  genPowerTower: (t) => {
    const exps = [...t.question.matchAll(/\^\{(\d+)\}/g)].map((m) => parseInt(m[1]));
    if (exps.length < 2) return err(`parsed ${exps.length} exponents`);
    return { expected: fmt(exps.reduce((s, e) => s * e, 1)) };
  },

  // Midpoint: Q = 2M − P, coordinates from context.
  genMidpointEndpoint: (t) => {
    const m = (t.context ?? '').match(/P is located at \((-?\d+), (-?\d+)\) and M is located at \((-?\d+), (-?\d+)\)/);
    if (!m) return err('points not found in context');
    const qx = 2 * parseInt(m[3]) - parseInt(m[1]);
    const qy = 2 * parseInt(m[4]) - parseInt(m[2]);
    return {
      expected: `(${qx}, ${qy})`,
      alsoMatches: (c) => c === `(${qx}, ${qy})`,
    };
  },

  // Parallel line: the correct pair of points has the same slope.
  genParallelPoints: (t) => {
    let slope = NaN;
    let m = t.question.match(/y = (\d+) - (\d+)x/);
    if (m) slope = -parseInt(m[2]);
    else {
      m = t.question.match(/y = (\d+)x ([+-]) (\d+)/);
      if (m) slope = parseInt(m[1]);
    }
    if (!Number.isFinite(slope)) return err('line not found');
    const pairSlope = (c: string) => {
      const cm = c.match(/\((-?\d+(?:\.\d+)?), (-?\d+(?:\.\d+)?)\) \\text\{ and \} \((-?\d+(?:\.\d+)?), (-?\d+(?:\.\d+)?)\)/);
      if (!cm) return null;
      const [x1, y1, x2, y2] = cm.slice(1).map(Number);
      return (y2 - y1) / (x2 - x1);
    };
    const matches = (t.choices ?? []).filter((c) => {
      const s = pairSlope(c);
      return s !== null && Math.abs(s - slope) < 1e-9;
    });
    if (matches.length !== 1) return err(`${matches.length} parallel pairs`);
    return { expected: matches[0], alsoMatches: (c) => { const s = pairSlope(c); return s !== null && Math.abs(s - slope) < 1e-9; } };
  },

  // Perpendicular to y = sx + c through (x0, y0) → b = y0 + x0/s.
  genPerpIntercept: (t) => {
    const pm = (t.context ?? '').match(/point \((-?\d+), (-?\d+)\)/);
    const qm = t.question.match(/\\perp \\ y = (?:(\\frac\{(\d+)\}\{(\d+)\})|(\d+))?x/);
    if (!pm || !qm) return err('point or line not found');
    const s = qm[2] ? parseInt(qm[2]) / parseInt(qm[3]) : qm[4] ? parseInt(qm[4]) : 1;
    const b = parseInt(pm[2]) + parseInt(pm[1]) / s;
    return { expected: fmt(Math.round(b * 1e6) / 1e6) };
  },

  // Difference of squares: Ax^2 − By^2 with A,B perfect squares.
  genDiffSquares: (t) => {
    const m = t.question.match(/(?:(\d+)x|x)\^2 - (\d+)y\^2/);
    if (!m) return err('expression not found');
    const A = m[1] ? parseInt(m[1]) : 1;
    const B = parseInt(m[2]);
    const a = Math.sqrt(A), b = Math.sqrt(B);
    if (!Number.isInteger(a) || !Number.isInteger(b)) return err('not perfect squares');
    const aS = a === 1 ? 'x' : `${a}x`;
    const expected = `(${aS} - ${b}y)(${aS} + ${b}y)`;
    const fits = (c: string) => {
      const cm = c.match(/\((\d*)x ([+-]) (\d+)y\)\((\d*)x ([+-]) (\d+)y\)/);
      if (!cm) return false;
      const p = cm[1] === '' ? 1 : parseInt(cm[1]);
      const r = cm[4] === '' ? 1 : parseInt(cm[4]);
      const s1 = cm[2] === '-' ? -1 : 1, s2 = cm[5] === '-' ? -1 : 1;
      const q = parseInt(cm[3]), sCoef = parseInt(cm[6]);
      return p * r === A && s1 * s2 * q * sCoef === -B && s2 * p * sCoef + s1 * q * r === 0;
    };
    return { expected, alsoMatches: fits };
  },

  // Polynomial division with zero remainder.
  genPolyDivision: (t) => {
    const m = t.question.match(/\((\d+)x\^2 ([+-]) (\d+)x ([+-]) (\d+)\) \\div \((\d+)x ([+-]) (\d+)\)/);
    if (!m) return err('expression not found');
    const A = parseInt(m[1]);
    const B = (m[2] === '-' ? -1 : 1) * parseInt(m[3]);
    const C = (m[4] === '-' ? -1 : 1) * parseInt(m[5]);
    const D = parseInt(m[6]);
    const E = (m[7] === '-' ? -1 : 1) * parseInt(m[8]);
    const q = A / D;
    const r = (B - E * q) / D;
    if (Math.abs(C - E * r) > 1e-9) return err('nonzero remainder');
    const expected = `${fmt(q)}x ${r >= 0 ? '+' : '-'} ${fmt(Math.abs(r))}`;
    const fits = (c: string) => {
      const cm = c.match(/(-?\d+)x ([+-]) (\d+)/);
      if (!cm) return false;
      return parseInt(cm[1]) === q && (cm[2] === '-' ? -1 : 1) * parseInt(cm[3]) === r;
    };
    return { expected, alsoMatches: fits };
  },
};

// ── batch 10 oracles (registered after the main map; two share a name) ──────

// Annulus: area = π(R² − r²) from the two diameters in context.
ORACLES['genAnnulus'] = (t) => {
  const m = (t.context ?? '').match(/diameter of (\d+) meters.*?diameter of (\d+) meters/);
  if (!m) return err('diameters not found');
  const R = parseInt(m[1]) / 2, r = parseInt(m[2]) / 2;
  const coef = R * R - r * r;
  return {
    expected: `${fmt(coef)}\\pi`,
    alsoMatches: (c) => c === `${fmt(coef)}\\pi`,
  };
};

// Inscribed angle θ → minor arc = 2θ.
ORACLES['genArcFromInscribed'] = (t) => {
  const m = t.question.match(/\\angle MPR = (\d+)\^\\circ/);
  if (!m) return err('angle not found');
  return { expected: fmt(2 * parseInt(m[1])) };
};

// Central angle θ → inscribed angle = θ/2.
ORACLES['genInscribedFromCentral'] = (t) => {
  const m = t.question.match(/\\angle GOF = (\d+)\^\\circ/);
  if (!m) return err('angle not found');
  return { expected: fmt(parseInt(m[1]) / 2) };
};

// g8: unique choice-table whose slope exceeds the threshold.
ORACLES['genCompareSlopes'] = (t) => {
  const m = t.question.match(/m > (\d+)/);
  if (!m) return err('threshold not found');
  const threshold = parseInt(m[1]);
  const slopeOf = (c: string) => {
    const rows = parseTable(c);
    if (rows.length < 2) return null;
    return (rows[1][1] - rows[0][1]) / (rows[1][0] - rows[0][0]);
  };
  const truth = (c: string) => { const s = slopeOf(c); return s !== null && s > threshold; };
  const trueChoices = (t.choices ?? []).filter(truth);
  if (trueChoices.length !== 1) return err(`${trueChoices.length} tables above threshold`);
  return { expected: trueChoices[0], alsoMatches: truth };
};

// g8: unique choice-table whose unit cost is below the threshold.
ORACLES['genCompareUnitCost'] = (t) => {
  const m = t.question.match(/unit cost\} < ([\d.]+)/);
  if (!m) return err('threshold not found');
  const threshold = parseFloat(m[1]);
  const costOf = (c: string) => {
    const rows = parseTable(c);
    if (rows.length < 1) return null;
    return rows[0][1] / rows[0][0];
  };
  const truth = (c: string) => { const s = costOf(c); return s !== null && s < threshold; };
  const trueChoices = (t.choices ?? []).filter(truth);
  if (trueChoices.length !== 1) return err(`${trueChoices.length} tables below threshold`);
  return { expected: trueChoices[0], alsoMatches: truth };
};

// m3: evaluate each candidate function's average rate on [a, b]; unique max.
ORACLES['math3-eoc/genRateCompare'] = (t) => {
  const im = (t.context ?? '').match(/interval (\d+) ≤ x ≤ (\d+)/);
  if (!im) return err('interval not found');
  const a = parseInt(im[1]), b = parseInt(im[2]);
  const evalFn = (c: string): number | null => {
    const body = c.replace(/^[a-z]\(x\) = /, '');
    let m2 = body.match(/^(\d+)x\^3 \+ (\d+)x ([+-]) (\d+)$/);
    if (m2) { const f = (x: number) => parseInt(m2![1]) * x ** 3 + parseInt(m2![2]) * x + (m2![3] === '-' ? -1 : 1) * parseInt(m2![4]); return (f(b) - f(a)) / (b - a); }
    m2 = body.match(/^x\^2 \+ (\d+)x \+ (\d+)$/);
    if (m2) { const f = (x: number) => x * x + parseInt(m2![1]) * x + parseInt(m2![2]); return (f(b) - f(a)) / (b - a); }
    m2 = body.match(/^(\d+)x \+ (\d+)$/);
    if (m2) return parseInt(m2[1]);
    m2 = body.match(/^(\d+)\^x$/);
    if (m2) { const B = parseInt(m2[1]); return (Math.pow(B, b) - Math.pow(B, a)) / (b - a); }
    return null;
  };
  const rates = (t.choices ?? []).map((c) => ({ c, r: evalFn(c) }));
  if (rates.some((x) => x.r === null)) return err('unparseable choice function');
  const max = Math.max(...rates.map((x) => x.r!));
  const winners = rates.filter((x) => Math.abs(x.r! - max) < 1e-9);
  if (winners.length !== 1) return err(`${winners.length} tied max rates`);
  return { expected: winners[0].c, alsoMatches: (c) => { const r = evalFn(c); return r !== null && Math.abs(r - max) < 1e-9; } };
};

// g7: read the graphed swimmer's rate off the stemSvg line, calibrated by the
// gridlines, and compare with the stated rate.
ORACLES['math7-eog/genRateCompare'] = (t) => {
  const cm = (t.context ?? '').match(/constant rate of (\d+) laps per minute/);
  const svg = (t as any).stemSvg as string | undefined;
  if (!cm || !svg) return err('context rate or svg not found');
  const stated = parseInt(cm[1]);
  // calibration: vertical gridlines (opacity 0.12, full-height) give x scale
  const vGrid = [...svg.matchAll(/<line x1="([\d.]+)" y1="[\d.]+" x2="([\d.]+)" y2="[\d.]+" [^>]*stroke-opacity="0\.12"\/>/g)]
    .map((m) => ({ x1: parseFloat(m[1]), y1: 0, x2: parseFloat(m[2]), y2: 0 }));
  void vGrid;
  // simpler: the data line is the only stroke-width 2.4 line
  const dl = svg.match(/<line x1="([\d.]+)" y1="([\d.]+)" x2="([\d.]+)" y2="([\d.]+)" stroke="currentColor" stroke-width="2\.4"/);
  if (!dl) return err('data line not found');
  const [px1, py1, px2, py2] = dl.slice(1).map(Number);
  // axis calibration from the SVG geometry: origin at (34, 206); derive scales
  // from gridline spacing: x gridlines 34 + k*47.2 per unit; y gridlines step 3 per 38.8px
  const xGrid = [...svg.matchAll(/<line x1="([\d.]+)" y1="12\.0" x2="[\d.]+" y2="206\.0" stroke="currentColor" stroke-width="1" stroke-opacity="0\.12"\/>/g)].map((m) => parseFloat(m[1])).sort((a, b) => a - b);
  const yGrid = [...svg.matchAll(/<line x1="34\.0" y1="([\d.]+)" x2="270\.0" y2="[\d.]+" stroke="currentColor" stroke-width="1" stroke-opacity="0\.12"\/>/g)].map((m) => parseFloat(m[1])).sort((a, b) => b - a);
  if (xGrid.length < 2 || yGrid.length < 2) return err('gridlines not found');
  const xStep = (xGrid[xGrid.length - 1] - xGrid[0]) / (xGrid.length - 1); // px per x unit
  const yLabels = [...svg.matchAll(/<text x="28\.0" y="[\d.]+"[^>]*>(\d+)<\/text>/g)].map((m) => parseInt(m[1])).sort((a, b) => a - b);
  const yValStep = yLabels.length >= 2 ? yLabels[1] - yLabels[0] : 3;
  const yPxStep = Math.abs(yGrid[0] - yGrid[1]); // px between gridlines
  const toData = (px: number, py: number): [number, number] => [
    (px - xGrid[0]) / xStep,
    ((yGrid[0] - py) / yPxStep) * yValStep, // yGrid[0] is the bottom (value 0) gridline
  ];
  const [xa, ya] = toData(px1, py1);
  const [xb, yb] = toData(px2, py2);
  const graphRate = (yb - ya) / (xb - xa);
  const diff = graphRate - stated;
  if (Math.abs(diff) < 0.05) return { expected: 'They swim at the same rate' };
  return {
    expected: diff > 0 ? 'The swimmer shown in the graph' : `The swimmer who swims ${stated} laps per minute`,
  };
};

// ── batch 11: g6 ratios + m1 exponentials ──────────────────────────────────

// Ratio a:b with A boys → girls = A·b/a.
ORACLES['genRatioFindPart'] = (t) => {
  const m = (t.context ?? '').match(/is (\d+) to (\d+)\. There are (\d+) boys/);
  if (!m) return err('ratio not found in context');
  const girls = (parseInt(m[3]) * parseInt(m[2])) / parseInt(m[1]);
  return { expected: fmt(girls) };
};

// Who answered p% correctly — compute each student's percentage.
ORACLES['genPercentFromScores'] = (t) => {
  const students = [...(t.context ?? '').matchAll(/(\w+) answered (\d+) out of (\d+)/g)]
    .map((m) => ({ name: m[1], pct: (100 * parseInt(m[2])) / parseInt(m[3]) }));
  const qm = t.question.match(/answered \} (\d+)\\%/);
  if (students.length === 0 || !qm) return err('students or target not found');
  const target = parseInt(qm[1]);
  const hits = students.filter((s) => Math.abs(s.pct - target) < 0.01);
  if (hits.length !== 1) return err(`${hits.length} students match ${target}%`);
  return {
    expected: `\\text{${hits[0].name}}`,
    alsoMatches: (c) => {
      const cm = c.match(/\\text\{(\w+)\}/);
      return !!cm && hits.some((h) => h.name === cm[1]);
    },
  };
};

// Proportional price: cost × targetLen / baseLen.
ORACLES['genProportionalPrice'] = (t) => {
  const cm = (t.context ?? '').match(/A (\d+)-inch [a-z ]+ costs \$(\d+)/);
  const qm = t.question.match(/(\d+)-inch/);
  if (!cm || !qm) return err('prices not found');
  const v = (parseInt(cm[2]) * parseInt(qm[1])) / parseInt(cm[1]);
  return {
    expected: `\\$${fmt(v)}`,
    alsoMatches: (c) => c === `\\$${fmt(v)}`,
  };
};

// Minimum positive integer x with B^x > Kx — brute force, independent method.
ORACLES['genExceedsPoint'] = (t) => {
  const m = t.question.match(/([\d.]+)\^x > (\d+)x/);
  if (!m) return err('inequality not found');
  const B = parseFloat(m[1]), K = parseInt(m[2]);
  for (let x = 1; x < 200; x++) {
    if (Math.pow(B, x) > K * x) {
      // sanity: x-1 must NOT satisfy (else key isn't minimal)
      if (x > 1 && Math.pow(B, x - 1) > K * (x - 1)) return err('not minimal');
      return { expected: fmt(x) };
    }
  }
  return err('no crossing below 200');
};

// ax + b = cx + d → x = (d − b)/(a − c). Handles bare x / -x and decimals.
ORACLES['genEqualLinear'] = (t) => {
  const m = t.question.match(/(-?\d*)x ([+-]) (\d+(?:\.\d+)?) = (-?\d*)x ([+-]) (\d+(?:\.\d+)?)/);
  if (!m) return err('equation not found');
  const coef = (s: string) => (s === '' ? 1 : s === '-' ? -1 : parseInt(s));
  const a = coef(m[1]), b = (m[2] === '-' ? -1 : 1) * parseFloat(m[3]);
  const c = coef(m[4]), d = (m[5] === '-' ? -1 : 1) * parseFloat(m[6]);
  if (a === c) return err('degenerate');
  const x = (d - b) / (a - c);
  return {
    expected: fmt(Math.round(x * 1e6) / 1e6),
    alsoMatches: (ch) => {
      const v = parseFloat(ch);
      return Number.isFinite(v) && Math.abs(a * v + b - (c * v + d)) < 1e-9;
    },
  };
};

// Line = decaying exponential, approximate intersection: bisection scan.
ORACLES['genIntersectionApprox'] = (t) => {
  const m = t.question.match(/(-?\d+)x ([+-]) (\d+) = (\d+)\(([\d.]+)\)\^x/);
  if (!m) return err('equation not found');
  const a = parseInt(m[1]), b = (m[2] === '-' ? -1 : 1) * parseInt(m[3]);
  const N = parseInt(m[4]), r = parseFloat(m[5]);
  const f = (x: number) => a * x + b - N * Math.pow(r, x);
  let root: number | null = null;
  let prevX = 0.001, prevF = f(prevX);
  for (let x = 0.01; x <= 20 && root === null; x += 0.01) {
    const fx = f(x);
    if (prevF * fx < 0) {
      let lo = prevX, hi = x;
      for (let i = 0; i < 60; i++) {
        const mid = (lo + hi) / 2;
        if (f(lo) * f(mid) <= 0) hi = mid; else lo = mid;
      }
      root = (lo + hi) / 2;
    }
    prevX = x; prevF = fx;
  }
  if (root === null) return err('no root found');
  const expected = root.toFixed(2);
  return {
    expected,
    alsoMatches: (c) => {
      const v = parseFloat(c);
      return Number.isFinite(v) && Math.abs(f(v)) < 0.08; // "approximately equal"
    },
  };
};

// ── batch 12: m3 polynomials ────────────────────────────────────────────────

// Parse "2x^2 - 11x + 15"-style polynomials into an exponent→coefficient map.
function parsePoly(s: string): Map<number, number> {
  const coeffs = new Map<number, number>();
  const cleaned = s.replace(/\s+/g, '');
  for (const term of cleaned.replace(/-/g, '+-').split('+')) {
    if (!term) continue;
    const m = term.match(/^(-?\d*\.?\d*)x(?:\^(\d+))?$/);
    if (m) {
      const c = m[1] === '' ? 1 : m[1] === '-' ? -1 : parseFloat(m[1]);
      const e = m[2] ? parseInt(m[2]) : 1;
      coeffs.set(e, (coeffs.get(e) ?? 0) + c);
    } else {
      const v = parseFloat(term);
      if (Number.isFinite(v)) coeffs.set(0, (coeffs.get(0) ?? 0) + v);
    }
  }
  return coeffs;
}
function evalPoly(P: Map<number, number>, x: number): number {
  let s = 0;
  for (const [e, c] of P) s += c * Math.pow(x, e);
  return s;
}

// Cubic ÷ (x ± d) with remainder: the correct choice is the unique expression
// numerically identical to the dividend/divisor at several test points.
ORACLES['genPolyDivisionRem'] = (t) => {
  const m = t.question.match(/\\frac\{([^}]+)\}\{x ([+-]) (\d+)\}/);
  if (!m) return err('division not found');
  const N = parsePoly(m[1]);
  const d = (m[2] === '-' ? -1 : 1) * parseInt(m[3]);
  const f = (x: number) => evalPoly(N, x) / (x + d);
  const evalChoice = (c: string): ((x: number) => number) => {
    const fm = c.match(/^(.*?)\s*([+-])\s*\\frac\{(-?\d+)\}\{x ([+-]) (\d+)\}$/);
    if (!fm) { const P = parsePoly(c); return (x) => evalPoly(P, x); }
    const P = parsePoly(fm[1]);
    const sign = fm[2] === '-' ? -1 : 1;
    const R = parseInt(fm[3]);
    const d2 = (fm[4] === '-' ? -1 : 1) * parseInt(fm[5]);
    return (x) => evalPoly(P, x) + (sign * R) / (x + d2);
  };
  const xs = [1, 2, 3, 5].filter((x) => Math.abs(x + d) > 1e-9);
  const truth = (c: string) => {
    const g = evalChoice(c);
    return xs.every((x) => Math.abs(g(x) - f(x)) < 1e-6);
  };
  const hits = (t.choices ?? []).filter(truth);
  if (hits.length !== 1) return err(`${hits.length} identical expressions`);
  return { expected: hits[0], alsoMatches: truth };
};

// Which linear factor divides f: a choice px ± q is a factor iff f(∓q/p) = 0.
ORACLES['genFactorPick'] = (t) => {
  const cm = (t.context ?? '').match(/f\(x\) = (.+?) and f\((-?\d+)\) = 0/);
  if (!cm) return err('polynomial not found in context');
  const F = parsePoly(cm[1]);
  const rootOf = (c: string): number | null => {
    const m = c.match(/(-?\d*)x ([+-]) (\d+) \\text\{ is a factor/);
    if (!m) return null;
    const p = m[1] === '' ? 1 : m[1] === '-' ? -1 : parseInt(m[1]);
    const q = (m[2] === '-' ? -1 : 1) * parseInt(m[3]);
    return -q / p;
  };
  const truth = (c: string) => {
    const r = rootOf(c);
    return r !== null && Math.abs(evalPoly(F, r)) < 1e-9;
  };
  const hits = (t.choices ?? []).filter(truth);
  if (hits.length !== 1) return err(`${hits.length} true factors`);
  return { expected: hits[0], alsoMatches: truth };
};

// f(x) = x^3 + Ax^2 + kx + C with factor (x ± d) → k = -(f(r) - kr)/r at root r.
ORACLES['genFactorFindK'] = (t) => {
  const cm = (t.context ?? '').match(/f\(x\) = (.+?), where k is an integer.*?\(x ([+-]) (\d+)\) is a factor/);
  if (!cm) return err('pattern not found in context');
  const r = (cm[2] === '-' ? 1 : -1) * parseInt(cm[3]); // factor (x - d) → root d
  const P = parsePoly(cm[1].replace(/[+-]?\s*kx/, '')); // strip the kx term
  const k = -evalPoly(P, r) / r;
  if (!Number.isInteger(Math.round(k * 1e6) / 1e6)) return err('k not integer');
  return {
    expected: fmt(Math.round(k * 1e6) / 1e6),
    alsoMatches: (c) => Math.abs(parseFloat(c) - k) < 1e-9,
  };
};

// h(x) = x^3 + bx^2 + ... with factor (x ± d) → b = -(h(r) - br^2)/r^2; the
// stated extra zero must also check out.
ORACLES['genFindB'] = (t) => {
  const cm = (t.context ?? '').match(/h\(x\) = (.+?) has \(x ([+-]) (\d+)\) as a factor and a zero at x = (-?\d+)/);
  if (!cm) return err('pattern not found in context');
  const r = (cm[2] === '-' ? 1 : -1) * parseInt(cm[3]);
  const z = parseInt(cm[4]);
  const P = parsePoly(cm[1].replace(/[+-]?\s*bx\^2/, '')); // strip the bx^2 term
  const b = -evalPoly(P, r) / (r * r);
  const H = parsePoly(cm[1].replace(/bx\^2/, `${fmt(b)}x^2`));
  if (Math.abs(evalPoly(H, z)) > 1e-6) return err('stated zero does not check out');
  return { expected: fmt(Math.round(b * 1e6) / 1e6) };
};

// Quartic with zeros a, b and double zero d: expand (x-a)(x-b)(x-d)^2 and find
// the unique choice proportional to it.
ORACLES['genBuildQuartic'] = (t) => {
  const cm = (t.context ?? '').match(/zeros at (-?[\d.]+) and (-?[\d.]+), and a double zero at (-?[\d.]+)/);
  if (!cm) return err('zeros not found in context');
  const [a, b, d] = cm.slice(1).map(Number);
  const mulRoot = (coeffs: number[], r: number): number[] => {
    const out = new Array(coeffs.length + 1).fill(0);
    for (let i = 0; i < coeffs.length; i++) {
      out[i + 1] += coeffs[i];
      out[i] -= r * coeffs[i];
    }
    return out;
  };
  let T = [1];
  for (const r of [a, b, d, d]) T = mulRoot(T, r); // ascending coefficients, leading 1
  const truth = (c: string) => {
    const P = parsePoly(c.replace(/^[a-z]\(x\) = /, ''));
    const lead = P.get(4);
    if (lead === undefined) return false;
    for (let e = 0; e <= 4; e++) {
      if (Math.abs((P.get(e) ?? 0) - lead * T[e]) > 1e-6) return false;
    }
    return true;
  };
  const hits = (t.choices ?? []).filter(truth);
  if (hits.length !== 1) return err(`${hits.length} matching quartics`);
  return { expected: hits[0], alsoMatches: truth };
};

// Box volume v = x(L-2x)(W-2x): the correct choice is the identical expansion.
ORACLES['genBoxVolume'] = (t) => {
  const cm = (t.context ?? '').match(/(\d+)-foot-by-(\d+)-foot/);
  if (!cm) return err('dimensions not found in context');
  const L = parseInt(cm[1]), W = parseInt(cm[2]);
  const target = (x: number) => x * (L - 2 * x) * (W - 2 * x);
  const truth = (c: string) => {
    const P = parsePoly(c.replace(/^v = /, ''));
    return [1, 2, 3].every((x) => Math.abs(evalPoly(P, x) - target(x)) < 1e-9);
  };
  const hits = (t.choices ?? []).filter(truth);
  if (hits.length !== 1) return err(`${hits.length} identical expansions`);
  return { expected: hits[0], alsoMatches: truth };
};

// ── batch 13: m3 geometry ───────────────────────────────────────────────────

// Regular hexagon area (3√3/2)s²; cost per square inch to the cent.
ORACLES['genHexagonCost'] = (t) => {
  const m = (t.context ?? '').match(/measures (\d+) inches.*?total of \$(\d+\.\d{2})/);
  if (!m) return err('values not found in context');
  const area = (3 * Math.sqrt(3) / 2) * parseInt(m[1]) ** 2;
  const v = parseFloat(m[2]) / area;
  const expected = `\\$${v.toFixed(2)}`;
  return {
    expected,
    alsoMatches: (c) => Math.abs(parseFloat(c.replace(/\\?\$/g, '')) - v) < 0.005,
  };
};

// Rhombus diagonals bisect at right angles: perimeter = 4·√(a² + b²).
ORACLES['genRhombusPerimeter'] = (t) => {
  const m = (t.context ?? '').match(/M to E is (\d+) units.*?P to E is (\d+) units/);
  if (!m) return err('distances not found in context');
  const p = 4 * Math.sqrt(parseInt(m[1]) ** 2 + parseInt(m[2]) ** 2);
  return {
    expected: fmt(p),
    alsoMatches: (c) => Math.abs(parseFloat(c) - p) < 1e-9,
  };
};

// θ = arc/radius in radians; circumference Cπ → r = C/2. Choices are kπ.
ORACLES['genArcRadians'] = (t) => {
  const m = (t.context ?? '').match(/circumference of circle Y is (\d+)π cm.*?arc XZ is (\d+)π cm/);
  if (!m) return err('values not found in context');
  const coef = (2 * parseInt(m[2])) / parseInt(m[1]); // θ/π
  const parseK = (c: string): number | null => {
    let cm = c.match(/\\frac\{(\d+)\}\{(\d+)\} \\pi/);
    if (cm) return parseInt(cm[1]) / parseInt(cm[2]);
    cm = c.match(/^(\d*)\\pi$/);
    if (cm) return cm[1] === '' ? 1 : parseInt(cm[1]);
    return null;
  };
  const truth = (c: string) => { const k = parseK(c); return k !== null && Math.abs(k - coef) < 1e-9; };
  const hits = (t.choices ?? []).filter(truth);
  if (hits.length !== 1) return err(`${hits.length} choices match θ = ${coef}π`);
  return { expected: hits[0], alsoMatches: truth };
};

// Circle from diameter endpoints: choice center must be the midpoint, r² must match.
ORACLES['genCircleFromDiameter'] = (t) => {
  const pts = [...(t.context ?? '').matchAll(/\((-?\d+), (-?\d+)\)/g)].map((m) => [parseInt(m[1]), parseInt(m[2])]);
  if (pts.length !== 2) return err(`parsed ${pts.length} endpoints`);
  const cx = (pts[0][0] + pts[1][0]) / 2, cy = (pts[0][1] + pts[1][1]) / 2;
  const r2 = ((pts[0][0] - pts[1][0]) ** 2 + (pts[0][1] - pts[1][1]) ** 2) / 4;
  const truth = (c: string) => {
    // x^2 + y^2 ± Dx ± Ey ± F = 0 (any term may be absent)
    const m = c.match(/^x\^2 \+ y\^2((?: [+-] \d+[xy]| [+-] \d+)*) = 0$/);
    if (!m) return false;
    let D = 0, E = 0, F = 0;
    for (const tm of m[1].matchAll(/([+-]) (\d+)([xy]?)/g)) {
      const v = (tm[1] === '-' ? -1 : 1) * parseInt(tm[2]);
      if (tm[3] === 'x') D = v; else if (tm[3] === 'y') E = v; else F = v;
    }
    return Math.abs(-D / 2 - cx) < 1e-9 && Math.abs(-E / 2 - cy) < 1e-9
      && Math.abs((D / 2) ** 2 + (E / 2) ** 2 - F - r2) < 1e-9;
  };
  const hits = (t.choices ?? []).filter(truth);
  if (hits.length !== 1) return err(`${hits.length} matching circle equations`);
  return { expected: hits[0], alsoMatches: truth };
};

// (Nx − a)² + b² = c² → x = (√(c² − b²) + a)/N.
ORACLES['genCircumcenter'] = (t) => {
  const m = t.question.match(/\((\d+)x - (\d+)\)\^2 \+ (\d+)\^2 = (\d+)\^2/);
  if (!m) return err('equation not found');
  const leg = Math.sqrt(parseInt(m[4]) ** 2 - parseInt(m[3]) ** 2);
  const x = (leg + parseInt(m[2])) / parseInt(m[1]);
  return {
    expected: fmt(Math.round(x * 1e6) / 1e6),
    alsoMatches: (c) => Math.abs(parseFloat(c) - x) < 1e-9,
  };
};

// θ = (s/r)·(180/π), rounded to the nearest degree.
ORACLES['genCentralAngleDeg'] = (t) => {
  const m = (t.context ?? '').match(/diameter of (\d+) meters.*?length of (\d+) meters/);
  if (!m) return err('values not found in context');
  const deg = (parseInt(m[2]) / (parseInt(m[1]) / 2)) * (180 / Math.PI);
  const expected = `${Math.round(deg)}^\\circ`;
  return {
    expected,
    alsoMatches: (c) => {
      const cm = c.match(/(\d+)\^\\circ/);
      return !!cm && Math.abs(parseInt(cm[1]) - deg) < 0.5;
    },
  };
};

// Volume × k → side × ∛k.
ORACLES['genVolumeScale'] = (t) => {
  const ctx = t.context ?? '';
  let k: number;
  if (ctx.includes('doubled')) k = 2;
  else if (ctx.includes('tripled')) k = 3;
  else {
    const m = ctx.match(/multiplied by (\d+)/);
    if (!m) return err('factor not found in context');
    k = parseInt(m[1]);
  }
  const expected = `\\sqrt[3]{${k}}`;
  return {
    expected,
    alsoMatches: (c) => {
      const cm = c.match(/\\sqrt\[3\]\{(\d+)\}/);
      return !!cm && parseInt(cm[1]) === k;
    },
  };
};

// Rectangle diagonals bisect: RZ = RT/2 → solve, then UZ = RT/2.
ORACLES['genRectangleDiagonals'] = (t) => {
  const m = (t.context ?? '').match(/RT equals (\d+)x \+ (\d+)\. The measure of segment RZ equals (\d+)x \+ (\d+)/);
  if (!m) return err('expressions not found in context');
  const [a, b, c, d] = m.slice(1).map(Number);
  const x = (b - 2 * d) / (2 * c - a);
  const uz = (a * x + b) / 2;
  return {
    expected: `${fmt(uz)} \\text{ units}`,
    alsoMatches: (ch) => Math.abs(parseFloat(ch) - uz) < 1e-9,
  };
};

// ── batch 14: m3 functions & transformations ───────────────────────────────

// Shared: evaluate a branch expression ("2x + 4" or "\frac{13}{x}").
const evalBranch = (expr: string, x: number): number => {
  const fm = expr.match(/^\\frac\{(-?\d+)\}\{x\}$/);
  if (fm) return parseInt(fm[1]) / x;
  return evalPoly(parsePoly(expr), x);
};
// Shared: parse "f(x) = \begin{cases} A & for x < T \\ B & for x >= T".
const parsePiecewise = (q: string) => {
  const m = q.match(/\\begin\{cases\} (.+?) & \\text\{for \} x < (-?\d+) \\\\ (.+?) & \\text\{for \} x \\geq -?\d+ \\end\{cases\}/);
  if (!m) return null;
  const T = parseInt(m[2]);
  return { below: m[1], above: m[3], T, at: (x: number) => evalBranch(x < T ? m[1] : m[3], x) };
};

// Piecewise GR: f(a) + f(b), exact fraction arithmetic.
ORACLES['genPiecewiseEvalGR'] = (t) => {
  const P = parsePiecewise(t.question);
  const am = (t.context ?? '').match(/f\((-?\d+)\) \+ f\((-?\d+)\)/);
  if (!P || !am) return err('piecewise or args not found');
  const va = P.at(parseInt(am[1])), vb = P.at(parseInt(am[2]));
  const v = va + vb;
  const r = Math.round(v);
  if (Math.abs(v - r) < 1e-9) return { expected: fmt(r) };
  // recover the exact fraction: smallest denominator d ≤ 1000 with v·d integral
  for (let d = 2; d <= 1000; d++) {
    const n = Math.round(v * d);
    if (Math.abs(v * d - n) < 1e-9) {
      const g = (a: number, b: number): number => (b === 0 ? a : g(b, a % b));
      const gg = g(Math.abs(n), d);
      const nn = n / gg, dd = d / gg;
      return { expected: dd === 1 ? fmt(nn) : `${nn < 0 ? '-' : ''}\\frac{${Math.abs(nn)}}{${dd}}` };
    }
  }
  return err(`could not recover fraction for ${v}`);
};

// Piecewise MC: single evaluation, branch chosen by the threshold.
ORACLES['genPiecewiseEvalMC'] = (t) => {
  const P = parsePiecewise(t.question);
  const am = (t.context ?? '').match(/value of f\((-?\d+)\)/);
  if (!P || !am) return err('piecewise or arg not found');
  const v = P.at(parseInt(am[1]));
  return {
    expected: fmt(Math.round(v * 1e6) / 1e6),
    alsoMatches: (c) => Math.abs(parseFloat(c) - v) < 1e-9,
  };
};

// 1/x translated: g(x) = 1/(x ± h) ± v; the correct choice is identical numerically.
ORACLES['genTranslateRecip'] = (t) => {
  const m = (t.context ?? '').match(/translated (\d+) units? (up|down) and (\d+) units? to the (left|right)/);
  if (!m) return err('translation not found in context');
  const v = (m[2] === 'up' ? 1 : -1) * parseInt(m[1]);
  const h = (m[4] === 'left' ? 1 : -1) * parseInt(m[3]); // g(x) = 1/(x + h) + v
  const target = (x: number) => 1 / (x + h) + v;
  const truth = (c: string) => {
    const cm = c.match(/\\frac\{1\}\{x ([+-]) (\d+)\} ([+-]) (\d+)/);
    if (!cm) return false;
    const hc = (cm[1] === '-' ? -1 : 1) * parseInt(cm[2]);
    const vc = (cm[3] === '-' ? -1 : 1) * parseInt(cm[4]);
    return [1, 2, 5].every((x) => Math.abs(1 / (x + hc) + vc - target(x)) < 1e-9);
  };
  const hits = (t.choices ?? []).filter(truth);
  if (hits.length !== 1) return err(`${hits.length} identical translations`);
  return { expected: hits[0], alsoMatches: truth };
};

// |x| translated: y = |x ∓ h| ± v; numeric identity.
ORACLES['genTranslateAbs'] = (t) => {
  const m = (t.context ?? '').match(/to the (right|left) (\d+) units? and (up|down) (\d+) units?/);
  if (!m) return err('translation not found in context');
  const h = (m[1] === 'right' ? 1 : -1) * parseInt(m[2]); // y = |x - h| + v
  const v = (m[3] === 'up' ? 1 : -1) * parseInt(m[4]);
  const target = (x: number) => Math.abs(x - h) + v;
  const truth = (c: string) => {
    const cm = c.match(/y = \|x ([+-]) (\d+)\| ([+-]) (\d+)/);
    if (!cm) return false;
    const hc = (cm[1] === '-' ? 1 : -1) * parseInt(cm[2]); // |x + a| → h = -a
    const vc = (cm[3] === '-' ? -1 : 1) * parseInt(cm[4]);
    return [-3, 0, 2, 7].every((x) => Math.abs(Math.abs(x - hc) + vc - target(x)) < 1e-9);
  };
  const hits = (t.choices ?? []).filter(truth);
  if (hits.length !== 1) return err(`${hits.length} identical translations`);
  return { expected: hits[0], alsoMatches: truth };
};

// Inverse of f(x) = (x - b)/d: choice g must satisfy g(f(x)) = x.
ORACLES['genInverseLinear'] = (t) => {
  const qm = t.question.match(/\\frac\{x - (\d+)\}\{(\d+)\}/);
  if (!qm) return err('function not found');
  const b = parseInt(qm[1]), d = parseInt(qm[2]);
  const f = (x: number) => (x - b) / d;
  const parseG = (c: string): ((x: number) => number) | null => {
    let m = c.match(/= (\d+)x ([+-]) (\d+)$/);
    if (m) { const D = parseInt(m[1]), M = (m[2] === '-' ? -1 : 1) * parseInt(m[3]); return (x) => D * x + M; }
    m = c.match(/= \\frac\{x ([+-]) (\d+)\}\{(\d+)\}$/);
    if (m) { const s = (m[1] === '-' ? -1 : 1) * parseInt(m[2]), dd = parseInt(m[3]); return (x) => (x + s) / dd; }
    return null;
  };
  const truth = (c: string) => {
    const g = parseG(c);
    return g !== null && Math.abs(g(f(3)) - 3) < 1e-9 && Math.abs(g(f(11)) - 11) < 1e-9;
  };
  const hits = (t.choices ?? []).filter(truth);
  if (hits.length !== 1) return err(`${hits.length} valid inverses`);
  return { expected: hits[0], alsoMatches: truth };
};

// Cubic end behavior / extrema: evaluate each statement from the polynomial.
ORACLES['genCubicBehavior'] = (t) => {
  const P = parsePoly(t.question.replace(/^f\(x\) = /, ''));
  const f = (x: number) => evalPoly(P, x);
  const a3 = P.get(3) ?? 0;
  // derivative 3a x^2 + 2b x + c
  const A = 3 * a3, B = 2 * (P.get(2) ?? 0), C = P.get(1) ?? 0;
  const disc = B * B - 4 * A * C;
  let maxPt: [number, number] | null = null;
  if (disc > 0 && A !== 0) {
    const r1 = (-B - Math.sqrt(disc)) / (2 * A), r2 = (-B + Math.sqrt(disc)) / (2 * A);
    const rMax = a3 > 0 ? r1 : r2; // smaller root is the max for positive lead
    maxPt = [rMax, f(rMax)];
  }
  const truth = (c: string): boolean => {
    if (c === 'As x → −∞, y → −∞') return a3 > 0;
    if (c === 'As x → −∞, y → ∞') return a3 < 0;
    if (c === 'As x → ∞, y → ∞') return a3 > 0;
    if (c === 'As x → ∞, y → −∞') return a3 < 0;
    const mm = c.match(/relative (maximum|minimum) at about \((-?\d+), (-?\d+)\)/);
    if (mm) {
      if (!maxPt) return false;
      const isMax = mm[1] === 'maximum';
      // maxPt holds the max; the min is the other critical point
      if (isMax) return Math.abs(parseInt(mm[2]) - maxPt[0]) < 0.5 && Math.abs(parseInt(mm[3]) - maxPt[1]) < 1;
      const r1 = (-B - Math.sqrt(disc)) / (2 * A), r2 = (-B + Math.sqrt(disc)) / (2 * A);
      const rMin = a3 > 0 ? r2 : r1;
      return Math.abs(parseInt(mm[2]) - rMin) < 0.5 && Math.abs(parseInt(mm[3]) - f(rMin)) < 1;
    }
    return false;
  };
  const hits = (t.choices ?? []).filter(truth);
  if (hits.length !== 1) return err(`${hits.length} true statements`);
  return { expected: hits[0], alsoMatches: truth };
};

// Shared: extract (px, py) polyline points + axis calibration from a stemSvg.
const parseGraphSvg = (svg: string) => {
  const pm = svg.match(/<path d="M([\d.,L -]+)"/);
  if (!pm) return null;
  const pts = [...pm[1].matchAll(/(-?[\d.]+),(-?[\d.]+)/g)].map((m) => [parseFloat(m[1]), parseFloat(m[2])] as [number, number]);
  const boldV = svg.match(/<line x1="([\d.]+)" y1="0" x2="[\d.]+" y2="240" stroke="currentColor" stroke-opacity="0\.6"/);
  const boldH = svg.match(/<line x1="0" y1="([\d.]+)" x2="240" y2="[\d.]+" stroke="currentColor" stroke-opacity="0\.6"/);
  const vGrid = [...svg.matchAll(/<line x1="([\d.]+)" y1="0" x2="[\d.]+" y2="240" stroke="currentColor" stroke-opacity="0\.12"/g)].map((m) => parseFloat(m[1])).sort((a, b) => a - b);
  const hGrid = [...svg.matchAll(/<line x1="0" y1="([\d.]+)" x2="240" y2="[\d.]+" stroke="currentColor" stroke-opacity="0\.12"/g)].map((m) => parseFloat(m[1])).sort((a, b) => a - b);
  if (vGrid.length < 2 || hGrid.length < 2) return null;
  const xStep = (vGrid[vGrid.length - 1] - vGrid[0]) / (vGrid.length - 1);
  const yStep = (hGrid[hGrid.length - 1] - hGrid[0]) / (hGrid.length - 1);
  const x0 = boldV ? parseFloat(boldV[1]) : 120;
  const y0 = boldH ? parseFloat(boldH[1]) : 120;
  return { pts, x0, y0, xStep, yStep };
};

// Quartic graph ID: x-intercepts of the drawn path must be the choice's roots.
ORACLES['genQuarticGraphId'] = (t) => {
  const svg = (t as any).stemSvg as string | undefined;
  if (!svg) return err('no stemSvg');
  const G = parseGraphSvg(svg);
  if (!G) return err('could not parse graph');
  // intercepts: path crossings/touches of the horizontal axis (touch = exact hit)
  const roots: number[] = [];
  let lastSign = 0, lastPx = 0, lastRel = 0;
  for (const [px, py] of G.pts) {
    const rel = py - G.y0; // negative = above axis (positive data y)
    const s = Math.abs(rel) < 0.3 ? 0 : Math.sign(rel);
    if (s === 0) {
      if (lastSign !== 0) { roots.push((px - G.x0) / G.xStep); lastSign = 0; }
      continue;
    }
    if (lastSign !== 0 && s !== lastSign) {
      roots.push((px - rel * (px - lastPx) / (rel - lastRel) - G.x0) / G.xStep);
    }
    lastSign = s; lastPx = px; lastRel = rel;
  }
  // dedupe roots closer than 0.1 units
  const deduped = roots.filter((r, i) => i === 0 || Math.abs(r - roots[i - 1]) > 0.1);
  if (deduped.length < 2) return err(`found ${deduped.length} intercepts`);
  const rootsOf = (c: string): number[] => {
    const P = parsePoly(c.replace(/^[a-z]\(x\) = /, ''));
    const f = (x: number) => evalPoly(P, x);
    const rs: number[] = [];
    let px = -10, pf = f(-10);
    for (let x = -9.98; x <= 10; x += 0.02) {
      const fx = f(x);
      if (pf * fx < 0) {
        let lo = px, hi = x;
        for (let i = 0; i < 50; i++) {
          const mid = (lo + hi) / 2;
          if (f(lo) * f(mid) <= 0) hi = mid; else lo = mid;
        }
        rs.push((lo + hi) / 2);
      }
      px = x; pf = fx;
    }
    return rs;
  };
  const truth = (c: string) => {
    const rs = rootsOf(c);
    if (rs.length !== deduped.length) return false;
    const sorted = [...rs].sort((a, b) => a - b);
    const gi = [...deduped].sort((a, b) => a - b);
    return gi.every((r, i) => Math.abs(r - sorted[i]) < 0.15);
  };
  const hits = (t.choices ?? []).filter(truth);
  if (hits.length !== 1) return err(`${hits.length} choices match graphed zeros`);
  return { expected: hits[0], alsoMatches: truth };
};

// Graph arithmetic: read f values off the drawn polyline, interpolate linearly.
ORACLES['genGraphArithmetic'] = (t) => {
  const svg = (t as any).stemSvg as string | undefined;
  const em = (t.context ?? '').match(/f\((-?\d+)\) \+ (\d+)f\((-?\d+)\) - f\((-?\d+)\)/);
  if (!svg || !em) return err('svg or expression not found');
  const G = parseGraphSvg(svg);
  if (!G) return err('could not parse graph');
  const at = (x: number): number => {
    const px = G.x0 + x * G.xStep;
    for (let i = 1; i < G.pts.length; i++) {
      const [px1, py1] = G.pts[i - 1], [px2, py2] = G.pts[i];
      if (px >= px1 && px <= px2) {
        const frac = px2 === px1 ? 0 : (px - px1) / (px2 - px1);
        return (G.y0 - (py1 + frac * (py2 - py1))) / G.yStep;
      }
    }
    return NaN;
  };
  const vs = [at(parseInt(em[1])), at(parseInt(em[3])), at(parseInt(em[4]))];
  if (vs.some((v) => !Number.isFinite(v) || Math.abs(v - Math.round(v)) > 0.08)) return err(`non-integer graph reads ${vs}`);
  const v = Math.round(vs[0]) + parseInt(em[2]) * Math.round(vs[1]) - Math.round(vs[2]);
  return { expected: fmt(v) };
};

// ── batch 15: m3 rational / exp-logs / statistics ──────────────────────────

// K/quadratic → discontinuities are the denominator roots; the key must be
// one, and NO other choice may be one (factory bug fixed: other root was a distractor).
ORACLES['genDiscontinuityFrac'] = (t) => {
  const m = t.question.match(/\\frac\{\d+\}\{([^}]+)\}/);
  if (!m) return err('denominator not found');
  const P = parsePoly(m[1]);
  const A = P.get(2) ?? 0, B = P.get(1) ?? 0, C = P.get(0) ?? 0;
  const disc = B * B - 4 * A * C;
  if (disc <= 0) return err('no real roots');
  const roots = [(-B + Math.sqrt(disc)) / (2 * A), (-B - Math.sqrt(disc)) / (2 * A)];
  const valOf = (c: string): number | null => {
    const cm = c.match(/^x = (-?)(?:\\frac\{(\d+)\}\{(\d+)\}|(\d+))$/);
    if (!cm) return null;
    const s = cm[1] === '-' ? -1 : 1;
    return cm[4] !== undefined ? s * parseInt(cm[4]) : (s * parseInt(cm[2])) / parseInt(cm[3]);
  };
  const truth = (c: string) => {
    const v = valOf(c);
    return v !== null && roots.some((r) => Math.abs(r - v) < 1e-9);
  };
  const hits = (t.choices ?? []).filter(truth);
  if (hits.length !== 1) return err(`${hits.length} choices are discontinuities`);
  return { expected: hits[0], alsoMatches: truth };
};

// Rational subtraction: the correct choice is numerically identical.
ORACLES['genRationalSimplify'] = (t) => {
  const m = t.question.match(/\\frac\{([^}]+)\}\{([^}]+)\} - \\left\( \\frac\{([^}]+)\}\{([^}]+)\} \+ \\frac\{([^}]+)\}\{([^}]+)\} \\right\)/);
  if (!m) return err('expression not found');
  const [N1, D1, N2, D2, N3, D3] = m.slice(1).map(parsePoly);
  const f = (x: number) =>
    evalPoly(N1, x) / evalPoly(D1, x) - (evalPoly(N2, x) / evalPoly(D2, x) + evalPoly(N3, x) / evalPoly(D3, x));
  const truth = (c: string) => {
    const cm = c.match(/^\\frac\{([^}]+)\}\{([^}]+)\}$/);
    if (!cm) return false;
    const N = parsePoly(cm[1]), D = parsePoly(cm[2]);
    return [1, 2, 3, 7].every((x) => Math.abs(evalPoly(N, x) / evalPoly(D, x) - f(x)) < 1e-6);
  };
  const hits = (t.choices ?? []).filter(truth);
  if (hits.length !== 1) return err(`${hits.length} identical expressions`);
  return { expected: hits[0], alsoMatches: truth };
};

// A(b)^t: initial value A, rate (b−1)·100% — the unique true statement wins.
ORACLES['genInterpretExp'] = (t) => {
  const m = (t.context ?? '').match(/expression (\d+)\(([\d.]+)\)\^t/);
  if (!m) return err('expression not found in context');
  const A = parseInt(m[1]);
  const ratePct = (parseFloat(m[2]) - 1) * 100;
  const truth = (c: string) => {
    const im = c.match(/initial value of the investment is \$(\d+)\./);
    if (im) return parseInt(im[1]) === A;
    const rm = c.match(/interest rate on the investment is ([\d.]+)%\./);
    if (rm) return Math.abs(parseFloat(rm[1]) - ratePct) < 0.05;
    return false;
  };
  const hits = (t.choices ?? []).filter(truth);
  if (hits.length !== 1) return err(`${hits.length} true statements`);
  return { expected: hits[0], alsoMatches: truth };
};

// Yearly multiplier k → weekly base k^(1/52); coefficient must stay p.
ORACLES['genWeeklyBase'] = (t) => {
  const ctx = t.context ?? '';
  const k = ctx.includes('doubles') ? 2 : ctx.includes('triples') ? 3 : ctx.includes('quadruples') ? 4 : NaN;
  if (!Number.isFinite(k)) return err('multiplier not found in context');
  const base = Math.pow(k, 1 / 52);
  const truth = (c: string) => {
    const cm = c.match(/^p \\cdot ([\d.]+)\^w$/);
    if (!cm) return false; // wrong coefficient or wrong form
    return Math.abs(parseFloat(cm[1]) - base) < 5e-5;
  };
  const hits = (t.choices ?? []).filter(truth);
  if (hits.length !== 1) return err(`${hits.length} matching bases`);
  return { expected: hits[0], alsoMatches: truth };
};

// Exponential graph ID: calibrate y from axis text labels, then check
// v(0) ≈ a + shift and v(1) ≈ a·b + shift against the drawn path.
ORACLES['genExpGraphId'] = (t) => {
  const svg = (t as any).stemSvg as string | undefined;
  if (!svg) return err('no stemSvg');
  const G = parseGraphSvg(svg);
  if (!G) return err('could not parse graph');
  // y scale from numeric axis labels left of the y-axis; zero line = bold axis
  // (label y is the text baseline, so it carries a constant offset — use the
  // bold axis for y=0 and labels only for px-per-unit)
  const labels = [...svg.matchAll(/<text x="([\d.]+)" y="([\d.]+)"[^>]*>(\d+(?:\.\d+)?)<\/text>/g)]
    .map((m) => ({ x: parseFloat(m[1]), y: parseFloat(m[2]), v: parseFloat(m[3]) }))
    .filter((l) => l.x <= G.x0 - 4 && l.y < 225); // left of axis, not the bottom x-axis row
  if (labels.length < 1) return err('y-axis labels not found');
  labels.sort((p, q) => p.v - q.v);
  const yStepPx = labels.length >= 2
    ? Math.abs((labels[labels.length - 1].y - labels[0].y) / (labels[labels.length - 1].v - labels[0].v))
    : (G.y0 - labels[0].y) / labels[0].v; // single label: measure against the axis
  const at = (x: number): number => {
    const px = G.x0 + x * G.xStep;
    for (let i = 1; i < G.pts.length; i++) {
      const [px1, py1] = G.pts[i - 1], [px2, py2] = G.pts[i];
      if (px >= px1 && px <= px2) {
        const fracP = px2 === px1 ? 0 : (px - px1) / (px2 - px1);
        return (G.y0 - (py1 + fracP * (py2 - py1))) / yStepPx;
      }
    }
    return NaN;
  };
  const v0 = at(0);
  if (!Number.isFinite(v0)) return err('graph does not cover x=0');
  // growth curves leave the canvas quickly — probe the nearest covered integer
  let x1 = 0, v1 = NaN;
  for (const cand of [1, -1, 2, -2]) {
    const v = at(cand);
    if (Number.isFinite(v)) { x1 = cand; v1 = v; break; }
  }
  if (!Number.isFinite(v1)) return err('graph covers only x=0');
  const truth = (c: string) => {
    const cm = c.match(/^f\(x\) = (?:(\d+))?\(([\d.]+)\)\^x(?: \+ (\d+))?$/);
    if (!cm) return false;
    const a = cm[1] ? parseInt(cm[1]) : 1;
    const b = parseFloat(cm[2]);
    const s = cm[3] ? parseInt(cm[3]) : 0;
    const tol0 = Math.max(0.3, 0.05 * Math.abs(a + s));
    const tol1 = Math.max(0.3, 0.05 * Math.abs(a * Math.pow(b, x1) + s));
    return Math.abs(v0 - (a + s)) < tol0 && Math.abs(v1 - (a * Math.pow(b, x1) + s)) < tol1;
  };
  const hits = (t.choices ?? []).filter(truth);
  if (hits.length !== 1) return err(`${hits.length} choices match the graph`);
  return { expected: hits[0], alsoMatches: truth };
};

// Paired-difference bar chart: weighted mean sign decides the better brand.
ORACLES['genPairedDiff'] = (t) => {
  const svg = (t as any).stemSvg as string | undefined;
  const bm = (t.context ?? '').match(/deciding between (.+?) and (.+?) \w+\./);
  if (!svg || !bm) return err('chart or brands not found');
  const rects = [...svg.matchAll(/<rect x="([\d.]+)" y="[\d.]+" width="25\.0" height="([\d.]+)"/g)]
    .map((m) => ({ cx: parseFloat(m[1]) + 12.5, h: parseFloat(m[2]) }));
  const labels = [...svg.matchAll(/<text x="([\d.]+)" y="166"[^>]*>(-?[\d.]+)<\/text>/g)]
    .map((m) => ({ cx: parseFloat(m[1]), v: parseFloat(m[2]) }));
  if (rects.length < 2 || rects.length !== labels.length) return err(`bars ${rects.length} vs labels ${labels.length}`);
  let sw = 0, swv = 0;
  for (const r of rects) {
    const lab = labels.find((l) => Math.abs(l.cx - r.cx) < 1);
    if (!lab) return err('bar without label');
    sw += r.h; swv += r.h * lab.v;
  }
  const meanDiff = swv / sw; // positive → first brand lasted longer
  if (Math.abs(meanDiff) < 0.02) return err('mean difference too close to 0');
  const winner = meanDiff > 0 ? bm[1] : bm[2];
  return { expected: `Choose ${winner} — it had a higher average time before failing.` };
};

// Population vs sample: population = all town residents, sample = the N surveyed.
ORACLES['genPopSample'] = (t) => {
  const m = (t.context ?? '').match(/survey of (\d+) people/);
  if (!m) return err('sample size not found');
  const truth = (c: string) =>
    c.includes('Population: all town residents') && c.includes(`Sample: the ${m[1]} people surveyed`);
  const hits = (t.choices ?? []).filter(truth);
  if (hits.length !== 1) return err(`${hits.length} correct identifications`);
  return { expected: hits[0], alsoMatches: truth };
};

// Random-sampling procedure: only the two known unbiased templates qualify.
ORACLES['genRandomProcedure'] = (t) => {
  const GOOD = [
    'every third student on an alphabetical list of all students',
    'random number generator from each homeroom',
  ];
  const truth = (c: string) => GOOD.some((g) => c.includes(g));
  const hits = (t.choices ?? []).filter(truth);
  if (hits.length !== 1) return err(`${hits.length} unbiased procedures`);
  return { expected: hits[0], alsoMatches: truth };
};

// Most unbiased method: random sample drawn from a list of ALL students.
ORACLES['genUnbiasedSample'] = (t) => {
  const truth = (c: string) => c.includes('random sample of students from a list of all students');
  const hits = (t.choices ?? []).filter(truth);
  if (hits.length !== 1) return err(`${hits.length} unbiased methods`);
  return { expected: hits[0], alsoMatches: truth };
};

// ── audit engine ────────────────────────────────────────────────────────────

const SUBJECT_MAPS: Record<string, Record<string, ProblemFactory[]>> = {
  'math1-eoc': math1Factories,
  'math3-eoc': math3Factories,
  'math6-eog': math6Factories,
  'math7-eog': math7Factories,
  'math8-eog': math8Factories,
};

const SEEDS = 25;
let failures = 0;
let instances = 0;
const covered: string[] = [];
const uncovered: string[] = [];
const seen = new Set<string>(); // intentional duplicate registrations (sampling weights) are audited once

for (const [subject, techs] of Object.entries(SUBJECT_MAPS)) {
  for (const [tech, factories] of Object.entries(techs)) {
    for (const factory of factories) {
      const name = factory.name || '(anon)';
      const oracle = ORACLES[`${subject}/${name}`] ?? ORACLES[name];
      const tag = `${subject}/${tech}/${name}`;
      if (seen.has(tag)) continue;
      seen.add(tag);
      if (!oracle) { uncovered.push(tag); continue; }
      covered.push(tag);
      for (const diff of ['easy', 'medium', 'hard'] as Difficulty[]) {
        for (let seed = 1; seed <= SEEDS; seed++) {
          let t: ProblemTemplate;
          try {
            t = factory(mulberry32(seed * 7919 + diff.length * 131), diff);
          } catch (e) {
            console.error(`FAIL ${tag} ${diff}#${seed}: factory threw ${(e as Error).message}`);
            failures++;
            continue;
          }
          instances++;
          const res = oracle(t);
          if ('error' in res) {
            console.error(`FAIL ${tag} ${diff}#${seed}: oracle could not parse — ${res.error}`);
            failures++;
            continue;
          }
          const match = t.itemType === 'MC'
            ? res.expected === t.answer || checkAnswer(res.expected, t.answer).correct
            : checkAnswer(res.expected, t.answer).correct;
          if (!match) {
            console.error(`FAIL ${tag} ${diff}#${seed}: key "${t.answer}" != re-derived "${res.expected}"`);
            failures++;
            continue;
          }
          if (t.itemType === 'MC' && t.choices && res.alsoMatches) {
            for (const c of t.choices) {
              if (c !== t.answer && res.alsoMatches(c)) {
                console.error(`FAIL ${tag} ${diff}#${seed}: distractor "${c}" also satisfies the question (key "${t.answer}")`);
                failures++;
              }
            }
          }
        }
      }
    }
  }
}

const uncoveredUnique = [...new Set(uncovered)];
console.log(`\n${instances} instances re-derived across ${covered.length} factory registrations — ${failures} failure(s)`);
console.log(`\nOracle coverage: ${new Set(covered).size} covered / ${new Set([...covered, ...uncovered]).size} unique factories`);
console.log('Not yet covered:');
for (const u of uncoveredUnique) console.log(`  ${u}`);
if (failures) process.exit(1);
