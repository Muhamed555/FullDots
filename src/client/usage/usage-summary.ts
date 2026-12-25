// The arithmetic of the Usage page: which days, and what adds up to what.
import { costText, type Cost, type DailySpend } from '../../shared/costs';
import type { DotSpend } from '../../shared/types';

export type Breakdown = 'dot' | 'model' | 'day';

export interface UsageSum {
  key: string;
  input: number;
  /** The part of the input the provider had cached. */
  cached: number;
  output: number;
  tokens: number;
  turns: number;
  cost: Cost;
}

/** The last `count` UTC days, the oldest first. */
export const lastDays = (count: number, now = Date.now()): string[] =>
  Array.from({ length: count }, (_, index) =>
    new Date(now - (count - 1 - index) * 86_400_000).toISOString().slice(0, 10),
  );

const none = (key: string): UsageSum => ({
  key,
  input: 0,
  cached: 0,
  output: 0,
  tokens: 0,
  turns: 0,
  cost: { amount: null, unpricedTokens: 0, unreportedTurns: 0 },
});

/**
 * Adds up what was used, by day, Dot or model. The totals of a day hold every token; which model used
 * them is known only since FullDots keeps it, so tokens without a price stay counted as such.
 */
export function sumUsage(
  dots: DotSpend[],
  daily: DailySpend[],
  days: string[],
  by: Breakdown | 'all',
): UsageSum[] {
  const shown = new Set(days);
  const sums = new Map<string, UsageSum>();
  const at = (key: string) => {
    if (!sums.has(key)) sums.set(key, none(key));
    return sums.get(key)!;
  };
  if (by === 'all') at('all');
  if (by === 'day') days.forEach(at);
  const known = new Set(dots.map((dot) => dot.dotId));
  if (by !== 'model')
    for (const dot of dots)
      for (const used of dot.days) {
        if (!shown.has(used.day)) continue;
        const sum = at(
          by === 'dot' ? dot.dotId : by === 'day' ? used.day : 'all',
        );
        const tokens = used.inputTokens + used.outputTokens;
        sum.input += used.inputTokens;
        sum.output += used.outputTokens;
        sum.tokens += tokens;
        sum.turns += used.turns;
        sum.cost.unpricedTokens += tokens;
        sum.cost.unreportedTurns += used.unreportedTurns;
      }
  for (const used of daily) {
    if (!shown.has(used.day) || !known.has(used.dotId)) continue;
    const sum = at(
      by === 'model'
        ? `${used.providerName} · ${used.model}`
        : by === 'dot'
          ? used.dotId
          : by === 'day'
            ? used.day
            : 'all',
    );
    const tokens = used.input + used.output;
    sum.cached += used.cachedInput;
    if (by === 'model') {
      sum.input += used.input;
      sum.output += used.output;
      sum.tokens += tokens;
      sum.cost.unpricedTokens += tokens;
    }
    if (used.cost === null) continue;
    sum.cost.amount = (sum.cost.amount ?? 0) + used.cost;
    sum.cost.unpricedTokens = Math.max(0, sum.cost.unpricedTokens - tokens);
  }
  const list = [...sums.values()];
  return by === 'day' ? list : list.sort((a, b) => b.tokens - a.tokens);
}

/** Dollars in the words the rest of the app uses; nothing used is no cost. */
export const sumCostText = (sum: UsageSum): string =>
  sum.tokens || sum.cost.unreportedTurns ? costText(sum.cost) : 'no cost';
