import {
  Card, ChipColor, GameState, Player,
  ROUND_CHIP_COLORS, HandResult,
} from './types';
import { createDeck, shuffle, deal } from './deck';
import { evaluateBestHand, compareHands } from './hand-evaluator';

export function createPlayer(name: string): Player {
  return {
    name,
    holeCards: [],
    chips: { white: null, yellow: null, orange: null, red: null },
  };
}

export function createGameState(playerNames: string[]): GameState {
  const players = playerNames.map(createPlayer);
  return {
    players,
    deck: [],
    communityCards: [],
    discardPile: [],
    vaultCount: 0,
    alarmCount: 0,
    currentHeist: 0,
  };
}

/**
 * Start a new heist: shuffle deck, clear community cards and player hands.
 */
export function startHeist(state: GameState): void {
  state.deck = shuffle(createDeck());
  state.communityCards = [];
  state.discardPile = [];
  for (const p of state.players) {
    p.holeCards = [];
    p.chips = { white: null, yellow: null, orange: null, red: null };
  }
  state.currentHeist++;
}

/**
 * Deal 2 hole cards to each player.
 */
export function dealHoleCards(state: GameState): void {
  for (const player of state.players) {
    const { dealt, remaining } = deal(state.deck, 2);
    player.holeCards = dealt;
    state.deck = remaining;
  }
}

/**
 * Reveal community cards (3 for flop, 1 for turn, 1 for river).
 */
export function revealCommunityCards(state: GameState, count: number): Card[] {
  const { dealt, remaining } = deal(state.deck, count);
  state.communityCards.push(...dealt);
  state.deck = remaining;
  return dealt;
}

/**
 * Get available chip star values for the current round's color.
 * Returns stars that are not currently assigned to any player for this color.
 */
export function getAvailableChips(state: GameState, color: ChipColor): number[] {
  const totalChips = Array.from({ length: state.players.length }, (_, i) => i + 1);
  const taken = new Set(
    state.players.map(p => p.chips[color]).filter((v): v is number => v !== null)
  );
  return totalChips.filter(s => !taken.has(s));
}

/**
 * Assign a chip to a player. If another player has it, remove it from them.
 */
export function assignChip(state: GameState, playerIndex: number, color: ChipColor, stars: number): void {
  // Remove from any other player
  for (let i = 0; i < state.players.length; i++) {
    if (state.players[i].chips[color] === stars) {
      state.players[i].chips[color] = null;
    }
  }
  // Remove current player's chip of this color (return to center)
  state.players[playerIndex].chips[color] = null;
  // Assign
  state.players[playerIndex].chips[color] = stars;
}

/**
 * Return a player's chip of given color to the center.
 */
export function returnChip(state: GameState, playerIndex: number, color: ChipColor): void {
  state.players[playerIndex].chips[color] = null;
}

/**
 * Check if all players have a chip of the given color.
 */
export function allPlayersHaveChip(state: GameState, color: ChipColor): boolean {
  return state.players.every(p => p.chips[color] !== null);
}

/**
 * Evaluate a player's best hand using their hole cards + community cards.
 */
export function evaluatePlayerHand(player: Player, communityCards: Card[]): HandResult {
  const allCards = [...player.holeCards, ...communityCards];
  return evaluateBestHand(allCards);
}

/**
 * Perform showdown: check if red chip ordering matches hand strength ordering.
 * Returns { success, results } where results is the ordered reveal.
 */
export function performShowdown(state: GameState): {
  success: boolean;
  reveals: { player: Player; hand: HandResult; redChip: number }[];
} {
  // Build list of players sorted by red chip stars (ascending)
  const playersWithChips = state.players.map(p => ({
    player: p,
    redChip: p.chips.red!,
    hand: evaluatePlayerHand(p, state.communityCards),
  }));

  playersWithChips.sort((a, b) => a.redChip - b.redChip);

  // Check ordering: each revealed hand must be >= previous
  let success = true;
  for (let i = 1; i < playersWithChips.length; i++) {
    const cmp = compareHands(playersWithChips[i].hand, playersWithChips[i - 1].hand);
    if (cmp < 0) {
      success = false;
      break;
    }
  }

  return { success, reveals: playersWithChips };
}

/**
 * Check if the game is over.
 */
export function checkGameEnd(state: GameState): 'win' | 'lose' | 'continue' {
  if (state.vaultCount >= 3) return 'win';
  if (state.alarmCount >= 3) return 'lose';
  return 'continue';
}

/**
 * Get the chip color for a given round (0-indexed).
 */
export function getChipColorForRound(roundIndex: number): ChipColor {
  return ROUND_CHIP_COLORS[roundIndex];
}
