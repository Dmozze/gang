// Game UI utilities for rendering cards, chips, and game elements

const SUIT_SYMBOLS = {
  hearts: '♥',
  diamonds: '♦',
  clubs: '♣',
  spades: '♠'
};

const VALUE_NAMES = {
  2: '2', 3: '3', 4: '4', 5: '5', 6: '6', 7: '7', 8: '8', 9: '9', 10: '10',
  11: 'J', 12: 'Q', 13: 'K', 14: 'A'
};

const CHIP_LABELS = {
  white: 'Белые',
  yellow: 'Жёлтые',
  orange: 'Оранж.',
  red: 'Красные'
};

/**
 * Create a card DOM element
 * @param {Object} card - Card object with suit and value
 * @param {boolean} faceDown - Whether to show card back
 * @returns {HTMLElement}
 */
function createCardElement(card, faceDown = false) {
  const cardEl = document.createElement('div');
  cardEl.className = 'card';

  if (faceDown) {
    cardEl.classList.add('card-back');
    cardEl.textContent = '🂠';
    return cardEl;
  }

  cardEl.classList.add(card.suit);

  const valueEl = document.createElement('div');
  valueEl.className = 'card-value';
  valueEl.textContent = VALUE_NAMES[card.value];

  const suitEl = document.createElement('div');
  suitEl.className = 'card-suit';
  suitEl.textContent = SUIT_SYMBOLS[card.suit];

  cardEl.appendChild(valueEl);
  cardEl.appendChild(suitEl);

  return cardEl;
}

/**
 * Render cards to a container
 * @param {HTMLElement} container - Container element
 * @param {Array} cards - Array of card objects
 * @param {boolean} faceDown - Whether to show cards face down
 */
function renderCards(container, cards, faceDown = false) {
  container.innerHTML = '';
  cards.forEach(card => {
    container.appendChild(createCardElement(card, faceDown));
  });
}

/**
 * Create a chip DOM element
 * @param {string} color - Chip color (white, yellow, orange, red)
 * @param {number|null} value - Chip value (star count) or null
 * @returns {HTMLElement}
 */
function createChipElement(color, value) {
  const chipEl = document.createElement('div');
  chipEl.className = `player-chip chip-${color}`;
  chipEl.textContent = value !== null ? value : '?';
  return chipEl;
}

/**
 * Create a chip selection button
 * @param {string} color - Chip color
 * @param {number} value - Chip value (1-4)
 * @param {boolean} disabled - Whether chip is disabled
 * @param {Function} onClick - Click handler
 * @returns {HTMLElement}
 */
function createChipButton(color, value, disabled, onClick) {
  const btn = document.createElement('button');
  btn.className = `chip-btn chip-${color}`;
  btn.dataset.color = color;
  btn.dataset.value = value;

  if (disabled) {
    btn.classList.add('disabled');
    btn.disabled = true;
  }

  const valueSpan = document.createElement('div');
  valueSpan.textContent = value;

  const labelSpan = document.createElement('div');
  labelSpan.className = 'chip-label';
  labelSpan.textContent = CHIP_LABELS[color];

  btn.appendChild(valueSpan);
  btn.appendChild(labelSpan);

  if (!disabled) {
    btn.addEventListener('click', () => onClick(color, value));
  }

  return btn;
}

/**
 * Render chip selection UI
 * @param {HTMLElement} container - Container for chip buttons
 * @param {number} roundIndex - Current round (0-3)
 * @param {Object} playerChips - Player's current chip selections
 * @param {Function} onChipSelect - Callback when chip is selected
 */
function renderChipSelection(container, roundIndex, playerChips, onChipSelect) {
  container.innerHTML = '';

  const chipColors = ['white', 'yellow', 'orange', 'red'];
  const currentColor = chipColors[roundIndex];

  // Create buttons for values 1-4
  for (let value = 1; value <= 4; value++) {
    const disabled = roundIndex > 0 && playerChips[chipColors[roundIndex - 1]] === null;
    const btn = createChipButton(currentColor, value, disabled, onChipSelect);
    container.appendChild(btn);
  }
}

/**
 * Update player display in game
 * @param {HTMLElement} container - Players container
 * @param {Array} players - Array of player objects
 * @param {number} playerCount - Total number of players
 */
function updatePlayersDisplay(container, players, playerCount) {
  container.innerHTML = '';

  // Position players around the table
  const positions = [
    { top: '10%', left: '50%', transform: 'translateX(-50%)' }, // Top
    { top: '50%', right: '10%', transform: 'translateY(-50%)' }, // Right
    { bottom: '10%', left: '50%', transform: 'translateX(-50%)' }, // Bottom (local player)
    { top: '50%', left: '10%', transform: 'translateY(-50%)' } // Left
  ];

  players.forEach((player, index) => {
    const playerEl = document.createElement('div');
    playerEl.className = 'player-spot';

    const pos = positions[index] || positions[0];
    Object.assign(playerEl.style, pos);

    // Player name
    const nameEl = document.createElement('div');
    nameEl.className = 'player-name';
    nameEl.textContent = player.name;
    playerEl.appendChild(nameEl);

    // Player chips
    const chipsContainer = document.createElement('div');
    chipsContainer.className = 'player-chips';

    const chipColors = ['white', 'yellow', 'orange', 'red'];
    chipColors.forEach(color => {
      if (player.chips[color] !== undefined) {
        const chipEl = createChipElement(color, player.chips[color]);
        chipsContainer.appendChild(chipEl);
      }
    });

    playerEl.appendChild(chipsContainer);
    container.appendChild(playerEl);
  });
}

/**
 * Create showdown player display
 * @param {Object} player - Player object
 * @param {Array} communityCards - Community cards
 * @param {Object} handResult - Hand evaluation result
 * @returns {HTMLElement}
 */
function createShowdownPlayer(player, communityCards, handResult) {
  const playerEl = document.createElement('div');
  playerEl.className = 'showdown-player';

  // Player name
  const nameEl = document.createElement('div');
  nameEl.className = 'showdown-player-name';
  nameEl.textContent = player.name;
  playerEl.appendChild(nameEl);

  // Hand cards
  const handEl = document.createElement('div');
  handEl.className = 'showdown-hand';

  const cardsContainer = document.createElement('div');
  cardsContainer.className = 'cards-container';
  player.holeCards.forEach(card => {
    cardsContainer.appendChild(createCardElement(card));
  });
  handEl.appendChild(cardsContainer);

  playerEl.appendChild(handEl);

  // Hand rank
  if (handResult) {
    const rankEl = document.createElement('div');
    rankEl.className = 'showdown-hand-rank';
    rankEl.textContent = handResult.name;
    playerEl.appendChild(rankEl);
  }

  return playerEl;
}

/**
 * Show screen by ID, hide all others
 * @param {string} screenId - ID of screen to show
 */
function showScreen(screenId) {
  document.querySelectorAll('.screen').forEach(screen => {
    screen.classList.remove('active');
  });

  const targetScreen = document.getElementById(screenId);
  if (targetScreen) {
    targetScreen.classList.add('active');
  }
}

/**
 * Update game header
 * @param {number} heistNumber - Current heist number (1-5)
 * @param {number} roundIndex - Current round (0-3)
 * @param {number} vaultCount - Vault count
 * @param {number} alarmCount - Alarm count
 */
function updateGameHeader(heistNumber, roundIndex, vaultCount, alarmCount) {
  document.getElementById('heist-number').textContent = heistNumber;

  const roundNames = [
    'Раунд 1 (Префлоп)',
    'Раунд 2 (Флоп)',
    'Раунд 3 (Тёрн)',
    'Раунд 4 (Ривер)'
  ];
  document.getElementById('round-name').textContent = roundNames[roundIndex] || '';

  document.getElementById('vault-count').textContent = vaultCount;
  document.getElementById('alarm-count').textContent = alarmCount;
}

/**
 * Show or hide chip selection UI
 * @param {boolean} show - Whether to show chip selection
 */
function toggleChipSelection(show) {
  const chipSelection = document.getElementById('chip-selection');
  const waitingMessage = document.getElementById('waiting-message');

  if (show) {
    chipSelection.classList.remove('hidden');
    waitingMessage.classList.remove('visible');
  } else {
    chipSelection.classList.add('hidden');
    waitingMessage.classList.add('visible');
  }
}

/**
 * Highlight selected chip
 * @param {string} color - Selected chip color
 */
function highlightSelectedChip(color) {
  document.querySelectorAll('.chip-btn').forEach(btn => {
    btn.classList.remove('selected');
  });

  document.querySelectorAll(`.chip-btn[data-color="${color}"]`).forEach(btn => {
    btn.classList.add('selected');
  });
}
