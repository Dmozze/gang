export type Suit = 'hearts' | 'diamonds' | 'clubs' | 'spades';

export type CardValue = 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14;

export interface Card {
  suit: Suit;
  value: CardValue;
}

export enum HandRank {
  HighCard = 0,
  Pair = 1,
  TwoPair = 2,
  ThreeOfAKind = 3,
  Straight = 4,
  Flush = 5,
  FullHouse = 6,
  FourOfAKind = 7,
  StraightFlush = 8,
  RoyalFlush = 9,
}

export const HAND_RANK_NAMES: Record<HandRank, string> = {
  [HandRank.HighCard]: 'Старшая карта',
  [HandRank.Pair]: 'Пара',
  [HandRank.TwoPair]: 'Две пары',
  [HandRank.ThreeOfAKind]: 'Тройка',
  [HandRank.Straight]: 'Стрит',
  [HandRank.Flush]: 'Флеш',
  [HandRank.FullHouse]: 'Фулл-хаус',
  [HandRank.FourOfAKind]: 'Каре',
  [HandRank.StraightFlush]: 'Стрит-флеш',
  [HandRank.RoyalFlush]: 'Роял-флеш',
};

export interface HandResult {
  rank: HandRank;
  values: number[];
  cards: Card[];
  name: string;
}

export type ChipColor = 'white' | 'yellow' | 'orange' | 'red';

export const CHIP_COLOR_NAMES: Record<ChipColor, string> = {
  white: 'Белые',
  yellow: 'Жёлтые',
  orange: 'Оранжевые',
  red: 'Красные',
};

export const ROUND_CHIP_COLORS: ChipColor[] = ['white', 'yellow', 'orange', 'red'];

export const ROUND_NAMES = [
  'Раунд 1 (Префлоп)',
  'Раунд 2 (Флоп)',
  'Раунд 3 (Тёрн)',
  'Раунд 4 (Ривер)',
];

export interface Player {
  name: string;
  holeCards: Card[];
  chips: Record<ChipColor, number | null>; // star value or null
}

export interface GameState {
  players: Player[];
  deck: Card[];
  communityCards: Card[];
  discardPile: Card[];
  vaultCount: number;
  alarmCount: number;
  currentHeist: number;
}
