// Lobby UI utilities

/**
 * Update lobby with room code
 * @param {string} roomCode - 4-letter room code
 */
function updateLobbyRoomCode(roomCode) {
  document.getElementById('lobby-room-code').textContent = roomCode;
}

/**
 * Update players list in lobby
 * @param {Array} players - Array of player names
 * @param {number} minPlayers - Minimum players to start (default 2)
 */
function updateLobbyPlayers(players, minPlayers = 2) {
  const playersList = document.getElementById('lobby-players');
  const startButton = document.getElementById('btn-start-game');

  // Clear current list
  playersList.innerHTML = '';

  // Add each player
  players.forEach(playerName => {
    const li = document.createElement('li');
    li.textContent = playerName;
    playersList.appendChild(li);
  });

  // Enable/disable start button
  const canStart = players.length >= minPlayers;
  startButton.disabled = !canStart;

  // Update info message
  const infoEl = document.querySelector('.lobby-info');
  if (canStart) {
    infoEl.textContent = `Все готовы! (${players.length} ${getPlayerWord(players.length)})`;
  } else {
    infoEl.textContent = `Ожидание игроков... (минимум ${minPlayers} игрока)`;
  }
}

/**
 * Get proper Russian word for player count
 * @param {number} count - Number of players
 * @returns {string} - Proper word form
 */
function getPlayerWord(count) {
  if (count === 1) return 'игрок';
  if (count >= 2 && count <= 4) return 'игрока';
  return 'игроков';
}

/**
 * Show error message in join screen
 * @param {string} message - Error message
 */
function showJoinError(message) {
  const errorEl = document.getElementById('join-error');
  errorEl.textContent = message;
  errorEl.style.display = 'block';
}

/**
 * Clear join error message
 */
function clearJoinError() {
  const errorEl = document.getElementById('join-error');
  errorEl.textContent = '';
  errorEl.style.display = 'none';
}

/**
 * Reset join form
 */
function resetJoinForm() {
  document.getElementById('input-room-code').value = '';
  document.getElementById('input-player-name-join').value = '';
  clearJoinError();
}

/**
 * Format room code input (uppercase, max 4 chars)
 * @param {HTMLInputElement} input - Input element
 */
function formatRoomCodeInput(input) {
  input.addEventListener('input', (e) => {
    e.target.value = e.target.value.toUpperCase().slice(0, 4);
  });
}

/**
 * Initialize lobby UI event listeners
 */
function initLobbyUI() {
  // Format room code input
  const roomCodeInput = document.getElementById('input-room-code');
  if (roomCodeInput) {
    formatRoomCodeInput(roomCodeInput);
  }
}
