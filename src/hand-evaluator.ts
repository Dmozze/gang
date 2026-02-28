import { Card, HandRank, HandResult, HAND_RANK_NAMES } from './types';

/**
 * Generate all combinations of k elements from an array.
 */
function combinations<T>(arr: T[], k: number): T[][] {
  if (k === 0) return [[]];
  if (arr.length < k) return [];
  const [first, ...rest] = arr;
  const withFirst = combinations(rest, k - 1).map(c => [first, ...c]);
  const withoutFirst = combinations(rest, k);
  return [...withFirst, ...withoutFirst];
}

/**
 * Evaluate a 5-card poker hand.
 */
function evaluateFiveCards(cards: Card[]): HandResult {
  const sorted = [...cards].sort((a, b) => b.value - a.value);
  const values = sorted.map(c => c.value);

  // Check flush
  const isFlush = sorted.every(c => c.suit === sorted[0].suit);

  // Check straight
  let isStraight = false;
  let straightHigh = 0;

  const uniqueValues = [...new Set(values)];
  if (uniqueValues.length === 5) {
    if (values[0] - values[4] === 4) {
      isStraight = true;
      straightHigh = values[0];
    }
    // Ace-low straight: A-2-3-4-5
    if (values[0] === 14 && values[1] === 5 && values[2] === 4 && values[3] === 3 && values[4] === 2) {
      isStraight = true;
      straightHigh = 5;
    }
  }

  // Count value frequencies
  const freq = new Map<number, number>();
  for (const v of values) {
    freq.set(v, (freq.get(v) || 0) + 1);
  }

  // Sort by frequency desc, then by value desc
  const freqEntries = [...freq.entries()].sort((a, b) => {
    if (b[1] !== a[1]) return b[1] - a[1];
    return b[0] - a[0];
  });

  // Royal Flush
  if (isStraight && isFlush && straightHigh === 14) {
    return {
      rank: HandRank.RoyalFlush,
      values: [],
      cards: sorted,
      name: HAND_RANK_NAMES[HandRank.RoyalFlush],
    };
  }

  // Straight Flush
  if (isStraight && isFlush) {
    return {
      rank: HandRank.StraightFlush,
      values: [straightHigh],
      cards: sorted,
      name: HAND_RANK_NAMES[HandRank.StraightFlush],
    };
  }

  // Four of a Kind
  if (freqEntries[0][1] === 4) {
    const quadVal = freqEntries[0][0];
    const kicker = freqEntries[1][0];
    return {
      rank: HandRank.FourOfAKind,
      values: [quadVal, kicker],
      cards: sorted,
      name: HAND_RANK_NAMES[HandRank.FourOfAKind],
    };
  }

  // Full House
  if (freqEntries[0][1] === 3 && freqEntries.length >= 2 && freqEntries[1][1] === 2) {
    return {
      rank: HandRank.FullHouse,
      values: [freqEntries[0][0], freqEntries[1][0]],
      cards: sorted,
      name: HAND_RANK_NAMES[HandRank.FullHouse],
    };
  }

  // Flush
  if (isFlush) {
    return {
      rank: HandRank.Flush,
      values: values,
      cards: sorted,
      name: HAND_RANK_NAMES[HandRank.Flush],
    };
  }

  // Straight
  if (isStraight) {
    return {
      rank: HandRank.Straight,
      values: [straightHigh],
      cards: sorted,
      name: HAND_RANK_NAMES[HandRank.Straight],
    };
  }

  // Three of a Kind
  if (freqEntries[0][1] === 3) {
    const tripleVal = freqEntries[0][0];
    const kickers = freqEntries.slice(1).map(e => e[0]).sort((a, b) => b - a);
    return {
      rank: HandRank.ThreeOfAKind,
      values: [tripleVal, ...kickers],
      cards: sorted,
      name: HAND_RANK_NAMES[HandRank.ThreeOfAKind],
    };
  }

  // Two Pair
  if (freqEntries[0][1] === 2 && freqEntries.length >= 2 && freqEntries[1][1] === 2) {
    const highPair = Math.max(freqEntries[0][0], freqEntries[1][0]);
    const lowPair = Math.min(freqEntries[0][0], freqEntries[1][0]);
    const kicker = freqEntries[2][0];
    return {
      rank: HandRank.TwoPair,
      values: [highPair, lowPair, kicker],
      cards: sorted,
      name: HAND_RANK_NAMES[HandRank.TwoPair],
    };
  }

  // Pair
  if (freqEntries[0][1] === 2) {
    const pairVal = freqEntries[0][0];
    const kickers = freqEntries.slice(1).map(e => e[0]).sort((a, b) => b - a);
    return {
      rank: HandRank.Pair,
      values: [pairVal, ...kickers],
      cards: sorted,
      name: HAND_RANK_NAMES[HandRank.Pair],
    };
  }

  // High Card
  return {
    rank: HandRank.HighCard,
    values: values,
    cards: sorted,
    name: HAND_RANK_NAMES[HandRank.HighCard],
  };
}

/**
 * Compare two hand results. Returns >0 if a is stronger, <0 if b is stronger, 0 if tie.
 */
export function compareHands(a: HandResult, b: HandResult): number {
  if (a.rank !== b.rank) return a.rank - b.rank;
  for (let i = 0; i < Math.max(a.values.length, b.values.length); i++) {
    const av = a.values[i] ?? 0;
    const bv = b.values[i] ?? 0;
    if (av !== bv) return av - bv;
  }
  return 0; // true tie
}

/**
 * Evaluate the best possible 5-card hand from the given cards (typically 7: 2 hole + 5 community).
 */
export function evaluateBestHand(cards: Card[]): HandResult {
  if (cards.length < 5) {
    throw new Error(`Need at least 5 cards, got ${cards.length}`);
  }

  if (cards.length === 5) {
    return evaluateFiveCards(cards);
  }

  const combos = combinations(cards, 5);
  let best: HandResult | null = null;

  for (const combo of combos) {
    const result = evaluateFiveCards(combo);
    if (!best || compareHands(result, best) > 0) {
      best = result;
    }
  }

  return best!;
}
