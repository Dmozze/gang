// Client -> Server events
export const C2S = {
  CREATE_ROOM: 'room:create',
  JOIN_ROOM: 'room:join',
  START_GAME: 'room:start',
  SELECT_CHIP: 'game:selectChip',
  CONFIRM_CHIPS: 'game:confirmChips',
  READY_NEXT: 'game:readyNext',
} as const;

// Server -> Client events
export const S2C = {
  ROOM_CREATED: 'room:created',
  ROOM_JOINED: 'room:joined',
  PLAYER_JOINED: 'room:playerJoined',
  PLAYER_LEFT: 'room:playerLeft',
  ERROR: 'error',

  GAME_STARTED: 'game:started',
  HEIST_STARTED: 'game:heistStarted',
  HOLE_CARDS: 'game:holeCards',
  ROUND_STARTED: 'game:roundStarted',
  CHIP_UPDATED: 'game:chipUpdated',
  CHIPS_CONFIRMED: 'game:chipsConfirmed',

  SHOWDOWN_REVEAL: 'game:showdownReveal',
  HEIST_RESULT: 'game:heistResult',
  GAME_OVER: 'game:gameOver',
} as const;

export type RoomPhase =
  | 'lobby'
  | 'dealing'
  | 'chip_selection'
  | 'showdown'
  | 'heist_result'
  | 'game_over';
