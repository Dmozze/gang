import * as readline from 'readline';
import {
  GameState, ChipColor, CHIP_COLOR_NAMES, ROUND_NAMES, HAND_RANK_NAMES,
  ROUND_CHIP_COLORS, HandResult,
} from './types';
import { cardsToString, cardToString } from './deck';
import {
  createGameState, startHeist, dealHoleCards, revealCommunityCards,
  getAvailableChips, assignChip, returnChip, allPlayersHaveChip,
  performShowdown, checkGameEnd, evaluatePlayerHand,
} from './game';

// ─── CLI Helpers ──────────────────────────────────────────────

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

function ask(prompt: string): Promise<string> {
  return new Promise(resolve => {
    rl.question(prompt, answer => resolve(answer.trim()));
  });
}

async function askNumber(prompt: string, min: number, max: number): Promise<number> {
  while (true) {
    const input = await ask(prompt);
    const num = parseInt(input, 10);
    if (!isNaN(num) && num >= min && num <= max) return num;
    print(`  Введите число от ${min} до ${max}.`);
  }
}

function print(msg: string = ''): void {
  console.log(msg);
}

function clearScreen(): void {
  process.stdout.write('\x1B[2J\x1B[0f');
}

function separator(char = '─', len = 50): string {
  return char.repeat(len);
}

function starsString(count: number): string {
  return '★'.repeat(count) + '☆'.repeat(0);
}

// Color helpers (ANSI)
const C = {
  reset: '\x1b[0m',
  bold: '\x1b[1m',
  dim: '\x1b[2m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m',
  white: '\x1b[37m',
  bgRed: '\x1b[41m',
  bgGreen: '\x1b[42m',
  bgYellow: '\x1b[43m',
};

function chipColorAnsi(color: ChipColor): string {
  switch (color) {
    case 'white': return C.white;
    case 'yellow': return C.yellow;
    case 'orange': return '\x1b[38;5;208m'; // orange
    case 'red': return C.red;
  }
}

// ─── Display Functions ──────────────────────────────────────────

function displayGameStatus(state: GameState): void {
  const vaults = '🟡'.repeat(state.vaultCount) + '⬜'.repeat(3 - state.vaultCount);
  const alarms = '🔴'.repeat(state.alarmCount) + '⬜'.repeat(3 - state.alarmCount);
  print(`  Хранилища: ${vaults}  Тревоги: ${alarms}`);
}

function displayCommunityCards(state: GameState): void {
  if (state.communityCards.length === 0) {
    print('  Общие карты: (нет)');
  } else {
    print(`  Общие карты: [ ${cardsToString(state.communityCards)} ]`);
  }
}

function displayChipAssignments(state: GameState, color: ChipColor): void {
  const colorName = CHIP_COLOR_NAMES[color];
  const ansi = chipColorAnsi(color);
  print(`  ${ansi}${C.bold}${colorName} фишки:${C.reset}`);
  for (const p of state.players) {
    const chip = p.chips[color];
    if (chip !== null) {
      print(`    ${p.name}: ${ansi}${starsString(chip)}${C.reset} (${chip})`);
    } else {
      print(`    ${p.name}: ${C.dim}—${C.reset}`);
    }
  }

  const available = getAvailableChips(state, color);
  if (available.length > 0) {
    print(`  В центре: ${available.map(s => `${ansi}${starsString(s)}${C.reset}(${s})`).join('  ')}`);
  }
}

function displayAllChipHistory(state: GameState, upToRound: number): void {
  print('  История фишек:');
  for (const p of state.players) {
    const chips: string[] = [];
    for (let r = 0; r <= upToRound; r++) {
      const color = ROUND_CHIP_COLORS[r];
      const val = p.chips[color];
      const ansi = chipColorAnsi(color);
      chips.push(val !== null ? `${ansi}${val}${C.reset}` : `${C.dim}-${C.reset}`);
    }
    print(`    ${p.name}: [${chips.join(', ')}]`);
  }
}

// ─── Game Flow ──────────────────────────────────────────

async function setupGame(): Promise<GameState> {
  clearScreen();
  print(`${C.bold}${C.cyan}`);
  print('  ╔══════════════════════════════════════════╗');
  print('  ║          T H E   G A N G                 ║');
  print('  ║    Кооперативная игра в покер             ║');
  print('  ╚══════════════════════════════════════════╝');
  print(`${C.reset}`);
  print();

  const playerCount = await askNumber('  Количество игроков (2-6): ', 2, 6);
  const names: string[] = [];
  for (let i = 0; i < playerCount; i++) {
    const name = await ask(`  Имя игрока ${i + 1}: `);
    names.push(name || `Игрок ${i + 1}`);
  }

  return createGameState(names);
}

async function viewHoleCards(state: GameState): Promise<void> {
  print();
  print(`  ${C.bold}Просмотр карманных карт${C.reset}`);
  print(`  ${C.dim}Передавайте терминал каждому игроку по очереди.${C.reset}`);

  for (const player of state.players) {
    print();
    await ask(`  ${player.name}, нажмите Enter чтобы посмотреть свои карты...`);
    print(`  ${C.bold}${player.name}${C.reset}, ваши карты: ${C.bold}[ ${cardsToString(player.holeCards)} ]${C.reset}`);
    await ask(`  Нажмите Enter чтобы скрыть...`);
    // Print several blank lines to hide cards from next player
    for (let i = 0; i < 20; i++) print();
  }
}

async function chipSelectionPhase(state: GameState, color: ChipColor): Promise<void> {
  const colorName = CHIP_COLOR_NAMES[color];
  print();
  print(`  ${chipColorAnsi(color)}${C.bold}Выбор ${colorName.toLowerCase()} фишек${C.reset}`);
  print(`  ${C.dim}Фишки показывают вашу оценку силы руки (больше звёзд = сильнее).${C.reset}`);
  print(`  ${C.dim}Можно забрать фишку у другого игрока или вернуть свою.${C.reset}`);
  print();

  // Initial assignment: go through each player
  for (let i = 0; i < state.players.length; i++) {
    displayChipAssignments(state, color);
    print();
    const player = state.players[i];
    const available = getAvailableChips(state, color);
    const otherPlayers = state.players.filter((_, idx) => idx !== i && state.players[idx].chips[color] !== null);

    // Build list of valid choices
    const validChoices = new Set<number>();
    for (let s = 1; s <= state.players.length; s++) validChoices.add(s);

    const chip = await askNumber(
      `  ${player.name}, выберите фишку (1-${state.players.length}): `,
      1, state.players.length
    );
    assignChip(state, i, color, chip);
    print();
  }

  // Swap phase
  while (true) {
    print(separator());
    displayChipAssignments(state, color);
    print();

    if (!allPlayersHaveChip(state, color)) {
      print(`  ${C.yellow}Не у всех игроков есть фишка! Продолжите выбор.${C.reset}`);
      for (let i = 0; i < state.players.length; i++) {
        if (state.players[i].chips[color] === null) {
          const available = getAvailableChips(state, color);
          if (available.length === 0) {
            print(`  ${state.players[i].name}: нет доступных фишек, заберите у другого игрока.`);
            const chip = await askNumber(
              `  ${state.players[i].name}, выберите фишку (1-${state.players.length}): `,
              1, state.players.length
            );
            assignChip(state, i, color, chip);
          } else {
            const chip = await askNumber(
              `  ${state.players[i].name}, выберите фишку (${available.join('/')}): `,
              1, state.players.length
            );
            assignChip(state, i, color, chip);
          }
        }
      }
      continue;
    }

    const answer = await ask('  Кто-то хочет поменять фишку? (номер игрока или "нет"): ');
    if (answer.toLowerCase() === 'нет' || answer.toLowerCase() === 'n' || answer === '') {
      break;
    }

    const playerIdx = parseInt(answer, 10) - 1;
    if (playerIdx >= 0 && playerIdx < state.players.length) {
      const player = state.players[playerIdx];
      print(`  ${player.name}, текущая фишка: ${player.chips[color]}`);
      const choice = await ask(`  Выберите новую фишку (1-${state.players.length}) или "0" чтобы вернуть: `);
      const num = parseInt(choice, 10);
      if (num === 0) {
        returnChip(state, playerIdx, color);
      } else if (num >= 1 && num <= state.players.length) {
        assignChip(state, playerIdx, color, num);
      }
    } else {
      print('  Неверный номер игрока.');
    }
  }
}

async function showdownPhase(state: GameState): Promise<boolean> {
  print();
  print(`  ${C.bold}${C.red}═══ ВСКРЫТИЕ (Showdown) ═══${C.reset}`);
  print();
  displayCommunityCards(state);
  print();

  const { success, reveals } = performShowdown(state);

  print(`  Вскрытие карт (от самой слабой к самой сильной фишке):`);
  print();

  let prevHand: HandResult | null = null;

  for (const { player, hand, redChip } of reveals) {
    const chipStr = `${chipColorAnsi('red')}★${redChip}${C.reset}`;
    print(`  ${chipStr} ${C.bold}${player.name}${C.reset}`);
    print(`     Карманные: [ ${cardsToString(player.holeCards)} ]`);
    print(`     Лучшая рука: ${C.bold}${hand.name}${C.reset} — [ ${cardsToString(hand.cards)} ]`);

    if (prevHand) {
      const cmp = compareHandResults(hand, prevHand);
      if (cmp < 0) {
        print(`     ${C.red}✗ СЛАБЕЕ предыдущей руки!${C.reset}`);
      } else if (cmp === 0) {
        print(`     ${C.yellow}= Ничья с предыдущей рукой${C.reset}`);
      } else {
        print(`     ${C.green}✓ Сильнее или равна${C.reset}`);
      }
    } else {
      print(`     ${C.green}✓ Первое вскрытие${C.reset}`);
    }
    prevHand = hand;
    print();

    await ask('  Нажмите Enter для продолжения...');
  }

  return success;
}

function compareHandResults(a: HandResult, b: HandResult): number {
  if (a.rank !== b.rank) return a.rank - b.rank;
  for (let i = 0; i < Math.max(a.values.length, b.values.length); i++) {
    const av = a.values[i] ?? 0;
    const bv = b.values[i] ?? 0;
    if (av !== bv) return av - bv;
  }
  return 0;
}

async function playHeist(state: GameState): Promise<void> {
  startHeist(state);

  print();
  print(`${C.bold}${C.cyan}${separator('═')}${C.reset}`);
  print(`${C.bold}  ОГРАБЛЕНИЕ ${state.currentHeist}${C.reset}`);
  print(`${C.cyan}${separator('═')}${C.reset}`);
  displayGameStatus(state);
  print();

  for (let round = 0; round < 4; round++) {
    print(`${C.bold}${separator('─')}${C.reset}`);
    print(`${C.bold}  ${ROUND_NAMES[round]}${C.reset}`);
    print(`${separator('─')}`);

    if (round === 0) {
      // Preflop: deal hole cards
      dealHoleCards(state);
      await viewHoleCards(state);
    } else if (round === 1) {
      // Flop: reveal 3 community cards
      const revealed = revealCommunityCards(state, 3);
      print(`  Открыты 3 общие карты: [ ${cardsToString(revealed)} ]`);
    } else {
      // Turn/River: reveal 1 community card
      const revealed = revealCommunityCards(state, 1);
      print(`  Открыта общая карта: [ ${cardsToString(revealed)} ]`);
    }

    print();
    displayCommunityCards(state);

    // Show chip history
    if (round > 0) {
      displayAllChipHistory(state, round - 1);
    }

    // Chip selection
    const chipColor = ROUND_CHIP_COLORS[round];
    await chipSelectionPhase(state, chipColor);

    // Show full chip history after selection
    displayAllChipHistory(state, round);
    print();
  }

  // Showdown
  const success = await showdownPhase(state);

  if (success) {
    state.vaultCount++;
    print(`  ${C.bgGreen}${C.bold} ОГРАБЛЕНИЕ УСПЕШНО! ${C.reset} 🟡 Карта хранилища перевёрнута!`);
  } else {
    state.alarmCount++;
    print(`  ${C.bgRed}${C.bold} ОГРАБЛЕНИЕ ПРОВАЛЕНО! ${C.reset} 🔴 Карта тревоги перевёрнута!`);
  }

  print();
  displayGameStatus(state);
  await ask('  Нажмите Enter для продолжения...');
}

async function main(): Promise<void> {
  const state = await setupGame();

  print();
  print(`  ${C.bold}Игра начинается!${C.reset}`);
  print(`  Игроки: ${state.players.map(p => p.name).join(', ')}`);
  print(`  Побеждайте вместе: 3 успешных ограбления для победы!`);
  print(`  Проигрыш: 3 провала.`);
  print();

  let maxHeists = 5; // max heists in a game

  for (let h = 0; h < maxHeists; h++) {
    await playHeist(state);

    const result = checkGameEnd(state);
    if (result === 'win') {
      print();
      print(`${C.bold}${C.green}`);
      print('  ╔══════════════════════════════════════════╗');
      print('  ║             ПОБЕДА!                      ║');
      print('  ║     Банда успешно ограбила хранилище!     ║');
      print('  ╚══════════════════════════════════════════╝');
      print(`${C.reset}`);
      break;
    }
    if (result === 'lose') {
      print();
      print(`${C.bold}${C.red}`);
      print('  ╔══════════════════════════════════════════╗');
      print('  ║            ПОРАЖЕНИЕ!                    ║');
      print('  ║       Банда поймана полицией!             ║');
      print('  ╚══════════════════════════════════════════╝');
      print(`${C.reset}`);
      break;
    }
  }

  // Final check if no win/lose after max heists
  const finalResult = checkGameEnd(state);
  if (finalResult === 'continue') {
    if (state.vaultCount > state.alarmCount) {
      print(`  ${C.green}Игра окончена. Результат: ${state.vaultCount} успехов, ${state.alarmCount} провалов.${C.reset}`);
    } else {
      print(`  ${C.red}Игра окончена. Результат: ${state.vaultCount} успехов, ${state.alarmCount} провалов.${C.reset}`);
    }
  }

  print();
  print(`  Спасибо за игру в The Gang!`);
  rl.close();
}

main().catch(err => {
  console.error('Ошибка:', err);
  rl.close();
  process.exit(1);
});
