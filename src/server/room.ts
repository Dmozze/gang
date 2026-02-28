import { Server } from 'socket.io';
import {
  GameState, ChipColor, ROUND_CHIP_COLORS, ROUND_NAMES, CHIP_COLOR_NAMES,
  Card, HandResult,
} from '../types';
import { cardToString, cardsToString } from '../deck';
import {
  createGameState, startHeist, dealHoleCards, revealCommunityCards,
  assignChip, returnChip, allPlayersHaveChip, getAvailableChips,
  performShowdown, checkGameEnd, evaluatePlayerHand,
} from '../game';
import { S2C, RoomPhase } from '../protocol';

interface PlayerInfo {
  socketId: string;
  name: string;
  index: number;
}

export class Room {
  code: string;
  players: Map<string, PlayerInfo> = new Map(); // socketId -> info
  hostSocketId: string;
  gameState: GameState | null = null;
  phase: RoomPhase = 'lobby';
  currentRound = 0;
  chipsConfirmed = new Set<string>();
  readyPlayers = new Set<string>();
  private io: Server | null = null;

  constructor(code: string, hostSocketId: string, hostName: string) {
    this.code = code;
    this.hostSocketId = hostSocketId;
    this.players.set(hostSocketId, { socketId: hostSocketId, name: hostName, index: 0 });
  }

  setIO(io: Server): void {
    this.io = io;
  }

  addPlayer(socketId: string, name: string): boolean {
    if (this.players.size >= 6) return false;
    if (this.phase !== 'lobby') return false;
    this.players.set(socketId, { socketId, name, index: this.players.size });
    return true;
  }

  removePlayer(socketId: string): string | null {
    const player = this.players.get(socketId);
    if (!player) return null;
    const name = player.name;
    this.players.delete(socketId);

    if (socketId === this.hostSocketId && this.players.size > 0) {
      this.hostSocketId = this.players.keys().next().value!;
    }

    // Rebuild indices
    let idx = 0;
    for (const [, p] of this.players) {
      p.index = idx++;
    }

    return name;
  }

  getPlayerNames(): string[] {
    return [...this.players.values()].sort((a, b) => a.index - b.index).map(p => p.name);
  }

  getPlayerBySocket(socketId: string): PlayerInfo | undefined {
    return this.players.get(socketId);
  }

  // ─── Game Flow ─────────────────────────────

  startGame(): void {
    const names = this.getPlayerNames();
    this.gameState = createGameState(names);
    this.emit(S2C.GAME_STARTED, { playerCount: names.length, playerNames: names });
    this.startNextHeist();
  }

  startNextHeist(): void {
    if (!this.gameState) return;
    startHeist(this.gameState);
    dealHoleCards(this.gameState);

    this.phase = 'dealing';
    this.currentRound = 0;
    this.chipsConfirmed.clear();
    this.readyPlayers.clear();

    this.emit(S2C.HEIST_STARTED, {
      heistNumber: this.gameState.currentHeist,
      vaultCount: this.gameState.vaultCount,
      alarmCount: this.gameState.alarmCount,
    });

    // Send private hole cards to each player
    for (const [socketId, info] of this.players) {
      const player = this.gameState.players[info.index];
      this.emitTo(socketId, S2C.HOLE_CARDS, { cards: player.holeCards });
    }

    // Start first chip selection (preflop - no community cards yet)
    this.startChipSelection();
  }

  private startChipSelection(): void {
    this.phase = 'chip_selection';
    this.chipsConfirmed.clear();

    const chipColor = ROUND_CHIP_COLORS[this.currentRound];

    this.emit(S2C.ROUND_STARTED, {
      roundIndex: this.currentRound,
      roundName: ROUND_NAMES[this.currentRound],
      chipColor,
      communityCards: this.gameState!.communityCards,
      players: this.getPublicPlayerState(),
    });
  }

  handleChipSelect(socketId: string, chipValue: number): void {
    if (this.phase !== 'chip_selection') return;
    if (!this.gameState) return;

    const player = this.players.get(socketId);
    if (!player) return;

    const chipColor = ROUND_CHIP_COLORS[this.currentRound];
    if (chipValue < 1 || chipValue > this.players.size) return;

    assignChip(this.gameState, player.index, chipColor, chipValue);

    // Clear confirmations when chips change
    this.chipsConfirmed.clear();

    this.emit(S2C.CHIP_UPDATED, {
      players: this.getPublicPlayerState(),
      chipColor,
      availableChips: getAvailableChips(this.gameState, chipColor),
      allPlaced: allPlayersHaveChip(this.gameState, chipColor),
    });
  }

  handleConfirmChips(socketId: string): void {
    if (this.phase !== 'chip_selection') return;
    if (!this.gameState) return;

    const chipColor = ROUND_CHIP_COLORS[this.currentRound];
    if (!allPlayersHaveChip(this.gameState, chipColor)) return;

    this.chipsConfirmed.add(socketId);

    if (this.chipsConfirmed.size >= this.players.size) {
      this.advanceAfterChips();
    } else {
      this.emit(S2C.CHIP_UPDATED, {
        players: this.getPublicPlayerState(),
        chipColor,
        availableChips: getAvailableChips(this.gameState, chipColor),
        allPlaced: true,
        confirmedCount: this.chipsConfirmed.size,
        totalPlayers: this.players.size,
      });
    }
  }

  private advanceAfterChips(): void {
    if (!this.gameState) return;

    const chipColor = ROUND_CHIP_COLORS[this.currentRound];
    this.emit(S2C.CHIPS_CONFIRMED, {
      chipColor,
      players: this.getPublicPlayerState(),
    });

    if (this.currentRound < 3) {
      // Reveal community cards for next round
      this.currentRound++;
      const count = this.currentRound === 1 ? 3 : 1;
      const newCards = revealCommunityCards(this.gameState, count);

      // Small delay then start next chip selection
      setTimeout(() => {
        this.startChipSelection();
      }, 1000);
    } else {
      // All 4 rounds done -> showdown
      setTimeout(() => {
        this.runShowdown();
      }, 1000);
    }
  }

  private runShowdown(): void {
    if (!this.gameState) return;
    this.phase = 'showdown';

    const { success, reveals } = performShowdown(this.gameState);

    // Emit reveals one by one with delays
    reveals.forEach((reveal, idx) => {
      setTimeout(() => {
        this.emit(S2C.SHOWDOWN_REVEAL, {
          playerName: reveal.player.name,
          holeCards: reveal.player.holeCards,
          hand: {
            rank: reveal.hand.rank,
            name: reveal.hand.name,
            cards: reveal.hand.cards,
            values: reveal.hand.values,
          },
          redChip: reveal.redChip,
          revealIndex: idx,
          totalReveals: reveals.length,
          isLast: idx === reveals.length - 1,
        });

        // After last reveal, emit result
        if (idx === reveals.length - 1) {
          setTimeout(() => {
            if (success) {
              this.gameState!.vaultCount++;
            } else {
              this.gameState!.alarmCount++;
            }

            this.phase = 'heist_result';
            this.readyPlayers.clear();

            this.emit(S2C.HEIST_RESULT, {
              success,
              vaultCount: this.gameState!.vaultCount,
              alarmCount: this.gameState!.alarmCount,
              heistNumber: this.gameState!.currentHeist,
            });

            const gameEnd = checkGameEnd(this.gameState!);
            if (gameEnd !== 'continue') {
              setTimeout(() => {
                this.phase = 'game_over';
                this.emit(S2C.GAME_OVER, {
                  result: gameEnd,
                  vaultCount: this.gameState!.vaultCount,
                  alarmCount: this.gameState!.alarmCount,
                });
              }, 2000);
            }
          }, 2000);
        }
      }, idx * 3000);
    });
  }

  handleReadyNext(socketId: string): void {
    if (this.phase !== 'heist_result') return;
    this.readyPlayers.add(socketId);

    if (this.readyPlayers.size >= this.players.size) {
      const gameEnd = checkGameEnd(this.gameState!);
      if (gameEnd === 'continue') {
        this.startNextHeist();
      }
    }
  }

  // ─── Helpers ─────────────────────────────

  getPublicPlayerState(): any[] {
    if (!this.gameState) return [];
    return this.gameState.players.map((p, i) => ({
      name: p.name,
      chips: { ...p.chips },
      holeCardCount: p.holeCards.length,
    }));
  }

  private emit(event: string, data: any): void {
    this.io?.to(this.code).emit(event, data);
  }

  private emitTo(socketId: string, event: string, data: any): void {
    this.io?.to(socketId).emit(event, data);
  }
}
