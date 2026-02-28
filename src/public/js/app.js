// Main application controller

// Socket.IO connection
const socket = io();

// Application state
const state = {
  roomCode: null,
  playerName: null,
  players: [],
  gameState: null,
  currentRound: 0,
  selectedChip: null,
  myChips: { white: null, yellow: null, orange: null, red: null }
};

// Initialize app when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
  initLobbyUI();
  initEventListeners();
  initSocketListeners();
  showScreen('screen-home');
});

// ============================================================================
// UI Event Listeners
// ============================================================================

function initEventListeners() {
  // Home screen
  document.getElementById('btn-create-room').addEventListener('click', createRoom);
  document.getElementById('btn-join-room').addEventListener('click', () => {
    showScreen('screen-join');
    resetJoinForm();
  });

  // Join screen
  document.getElementById('btn-join-submit').addEventListener('click', joinRoom);
  document.getElementById('btn-join-back').addEventListener('click', () => {
    showScreen('screen-home');
  });

  // Lobby screen
  document.getElementById('btn-start-game').addEventListener('click', startGame);
  document.getElementById('btn-leave-lobby').addEventListener('click', leaveLobby);

  // Game screen
  document.getElementById('btn-confirm-chips').addEventListener('click', confirmChips);

  // Showdown screen
  document.getElementById('btn-continue-heist').addEventListener('click', continueAfterShowdown);

  // Result screen
  document.getElementById('btn-next-heist').addEventListener('click', readyForNextHeist);

  // Game over screen
  document.getElementById('btn-new-game').addEventListener('click', () => {
    location.reload(); // Simple refresh to start over
  });
}

// ============================================================================
// Room Management
// ============================================================================

function createRoom() {
  const playerName = prompt('Введите ваше имя:', 'Игрок 1');
  if (!playerName) return;

  state.playerName = playerName;
  socket.emit('room:create', { playerName });
}

function joinRoom() {
  const roomCode = document.getElementById('input-room-code').value.trim().toUpperCase();
  const playerName = document.getElementById('input-player-name-join').value.trim() || 'Игрок';

  if (roomCode.length !== 4) {
    showJoinError('Введите 4-значный код комнаты');
    return;
  }

  state.playerName = playerName;
  state.roomCode = roomCode;
  socket.emit('room:join', { roomCode, playerName });
}

function startGame() {
  socket.emit('room:start');
}

function leaveLobby() {
  location.reload();
}

// ============================================================================
// Game Actions
// ============================================================================

function selectChip(color, value) {
  state.selectedChip = { color, value };
  highlightSelectedChip(color);

  // Send chip selection immediately to server
  socket.emit('game:selectChip', { chipValue: value });

  document.getElementById('btn-confirm-chips').disabled = false;
}

function confirmChips() {
  if (!state.selectedChip) return;

  const { color, value } = state.selectedChip;
  state.myChips[color] = value;

  socket.emit('game:confirmChips');

  // Disable confirm button after sending
  document.getElementById('btn-confirm-chips').disabled = true;
  toggleChipSelection(false);
}

function continueAfterShowdown() {
  socket.emit('game:readyNext');
}

function readyForNextHeist() {
  socket.emit('game:readyNext');
}

// ============================================================================
// Socket.IO Event Listeners
// ============================================================================

function initSocketListeners() {
  // Room events
  socket.on('room:created', handleRoomCreated);
  socket.on('room:joined', handleRoomJoined);
  socket.on('room:playerJoined', handlePlayerJoined);
  socket.on('room:playerLeft', handlePlayerLeft);
  socket.on('error', handleError);

  // Game events
  socket.on('game:started', handleGameStarted);
  socket.on('game:heistStarted', handleHeistStarted);
  socket.on('game:holeCards', handleHoleCards);
  socket.on('game:roundStarted', handleRoundStarted);
  socket.on('game:chipUpdated', handleChipUpdated);
  socket.on('game:chipsConfirmed', handleChipsConfirmed);
  socket.on('game:showdownReveal', handleShowdownReveal);
  socket.on('game:heistResult', handleHeistResult);
  socket.on('game:gameOver', handleGameOver);
}

// ============================================================================
// Socket Event Handlers
// ============================================================================

function handleRoomCreated(data) {
  state.roomCode = data.roomCode;
  state.players = data.players;
  updateLobbyRoomCode(data.roomCode);
  updateLobbyPlayers(data.players);
  showScreen('screen-lobby');
}

function handleRoomJoined(data) {
  state.players = data.players;
  updateLobbyRoomCode(state.roomCode);
  updateLobbyPlayers(data.players);
  showScreen('screen-lobby');
  clearJoinError();
}

function handlePlayerJoined(data) {
  state.players = data.players;
  updateLobbyPlayers(data.players);
}

function handlePlayerLeft(data) {
  state.players = data.players;
  updateLobbyPlayers(data.players);
}

function handleError(data) {
  alert(data.message);
  if (data.message.includes('комната') || data.message.includes('Комната')) {
    showJoinError(data.message);
  }
}

function handleGameStarted(data) {
  state.gameState = {
    playerNames: data.playerNames,
    currentHeist: 1,
    vaultCount: 0,
    alarmCount: 0,
    communityCards: []
  };
  showScreen('screen-game');
}

function handleHeistStarted(data) {
  const { heistNumber, vaultCount, alarmCount } = data;

  updateGameHeader(heistNumber, 0, vaultCount, alarmCount);

  // Clear previous round data
  state.currentRound = 0;
  state.myChips = { white: null, yellow: null, orange: null, red: null };

  // Clear community cards (they'll be revealed during rounds)
  const communityContainer = document.getElementById('community-cards-container');
  communityContainer.innerHTML = '';
}

function handleHoleCards(data) {
  const { cards } = data;
  const holeCardsContainer = document.getElementById('hole-cards-container');
  renderCards(holeCardsContainer, cards);
}

function handleRoundStarted(data) {
  const { roundIndex, communityCards, chipColor, players } = data;

  state.currentRound = roundIndex;

  // Update state
  if (state.gameState) {
    state.gameState.communityCards = communityCards;
  }

  // Update header (keep current vault/alarm from state)
  updateGameHeader(
    state.gameState?.currentHeist || 1,
    roundIndex,
    state.gameState?.vaultCount || 0,
    state.gameState?.alarmCount || 0
  );

  // Update community cards
  const communityContainer = document.getElementById('community-cards-container');
  renderCards(communityContainer, communityCards);

  // Update players display
  if (players) {
    const playersContainer = document.getElementById('players-container');
    updatePlayersDisplay(playersContainer, players, players.length);
  }

  // Show chip selection for this round
  const chipOptions = document.getElementById('chip-options');
  renderChipSelection(chipOptions, roundIndex, state.myChips, selectChip);
  toggleChipSelection(true);

  // Reset selection
  state.selectedChip = null;
  document.getElementById('btn-confirm-chips').disabled = true;
}

function handleChipUpdated(data) {
  const { players, chipColor, allPlaced, confirmedCount, totalPlayers } = data;

  // Update players display
  if (players) {
    const playersContainer = document.getElementById('players-container');
    updatePlayersDisplay(playersContainer, players, players.length);
  }

  // Show status message
  if (confirmedCount !== undefined && totalPlayers !== undefined) {
    console.log(`Подтверждено: ${confirmedCount}/${totalPlayers}`);
  }
}

function handleChipsConfirmed(data) {
  const { chipColor, players } = data;

  // Update players display
  if (players) {
    const playersContainer = document.getElementById('players-container');
    updatePlayersDisplay(playersContainer, players, players.length);
  }

  // Hide chip selection, show waiting
  toggleChipSelection(false);
}

function handleShowdownReveal(data) {
  const { playerName, holeCards, hand, revealIndex, isLast } = data;

  // Show showdown screen on first reveal
  if (revealIndex === 0) {
    showScreen('screen-showdown');

    // Render community cards
    const communityContainer = document.getElementById('showdown-community-cards');
    renderCards(communityContainer, state.gameState?.communityCards || []);

    // Clear previous showdown data
    const showdownPlayers = document.getElementById('showdown-players');
    showdownPlayers.innerHTML = '';
  }

  // Add this player's reveal
  const showdownPlayers = document.getElementById('showdown-players');
  const playerData = { name: playerName, holeCards };
  const playerEl = createShowdownPlayer(playerData, [], hand);
  showdownPlayers.appendChild(playerEl);
}

function handleHeistResult(data) {
  const { success, vaultCount, alarmCount, heistNumber } = data;

  showScreen('screen-result');

  // Update result display
  const resultIcon = document.getElementById('result-icon');
  const resultMessage = document.getElementById('result-message');
  const resultTitle = document.getElementById('result-title');

  if (success) {
    resultIcon.textContent = '✅';
    resultTitle.textContent = 'Успех!';
    resultTitle.style.color = 'var(--success)';
    resultMessage.textContent = `Ограбление ${heistNumber} прошло успешно!`;
  } else {
    resultIcon.textContent = '❌';
    resultTitle.textContent = 'Провал!';
    resultTitle.style.color = 'var(--danger)';
    resultMessage.textContent = `Ограбление ${heistNumber} провалилось!`;
  }

  document.getElementById('result-vault').textContent = vaultCount;
  document.getElementById('result-alarm').textContent = alarmCount;

  // Update state
  if (state.gameState) {
    state.gameState.vaultCount = vaultCount;
    state.gameState.alarmCount = alarmCount;
  }
}

function handleGameOver(data) {
  const { result, vaultCount, alarmCount } = data;

  showScreen('screen-gameover');

  // Update game over display
  const gameoverIcon = document.getElementById('gameover-icon');
  const gameoverMessage = document.getElementById('gameover-message');

  if (result === 'victory') {
    gameoverIcon.textContent = '🏆';
    gameoverMessage.textContent = 'Поздравляем! Вы успешно завершили все ограбления!';
  } else {
    gameoverIcon.textContent = '💀';
    gameoverMessage.textContent = 'Игра окончена. Банда поймана!';
  }

  document.getElementById('gameover-successes').textContent = vaultCount;
  document.getElementById('gameover-failures').textContent = alarmCount;
  document.getElementById('gameover-vault').textContent = vaultCount;
}
