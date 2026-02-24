// ========== MAIN APP (Single Page) ==========
const socket = io();

const avatars = [
  { emoji: '😀', bg: '#ff6b6b' },
  { emoji: '😎', bg: '#feca57' },
  { emoji: '🤠', bg: '#48dbfb' },
  { emoji: '😺', bg: '#ff9ff3' },
  { emoji: '🐸', bg: '#3fb950' },
  { emoji: '🦊', bg: '#f0932b' },
  { emoji: '🐼', bg: '#c9d1d9' },
  { emoji: '🦁', bg: '#feca57' },
  { emoji: '🐙', bg: '#e056fd' },
  { emoji: '🤖', bg: '#58a6ff' },
  { emoji: '👻', bg: '#8892b0' },
  { emoji: '🎃', bg: '#f0932b' }
];

// ===== STATE =====
let selectedAvatar = 0;
let currentRoomId = null;
let playerName = '';
let isOwner = false;
let currentPlayers = [];
let isCurrentDrawer = false;

// ===== SECTIONS =====
const lobbySection = document.getElementById('lobbySection');
const gameSection = document.getElementById('gameSection');

function showLobby() {
  lobbySection.classList.remove('hidden');
  gameSection.classList.add('hidden');
}

function showGame() {
  lobbySection.classList.add('hidden');
  gameSection.classList.remove('hidden');
  initCanvas();
  initChat();
}

// ===== HELPERS =====
function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

function showError(msg) {
  const toast = document.createElement('div');
  toast.className = 'error-toast';
  toast.textContent = '❌ ' + msg;
  document.body.appendChild(toast);
  setTimeout(() => toast.remove(), 3000);
}

function showSuccess(msg) {
  const toast = document.createElement('div');
  toast.className = 'success-toast';
  toast.textContent = '✅ ' + msg;
  document.body.appendChild(toast);
  setTimeout(() => toast.remove(), 2000);
}

function formatHint(hint) {
  return hint.split('').map(ch => {
    if (ch === '_') return '_ ';
    if (ch === ' ') return '   ';
    return ch + ' ';
  }).join('');
}

// ===== LOBBY DOM =====
const mainMenu = document.getElementById('mainMenu');
const waitingRoom = document.getElementById('waitingRoom');
const avatarGrid = document.getElementById('avatarGrid');
const usernameInput = document.getElementById('username');
const langSelect = document.getElementById('langSelect');
const roomCodeInput = document.getElementById('roomCodeInput');
const playerListLobby = document.getElementById('playerListLobby');
const roomLink = document.getElementById('roomLink');
const settingsPanel = document.getElementById('settingsPanel');
const btnStart = document.getElementById('btnStart');

// Build avatar grid
avatars.forEach((av, i) => {
  const div = document.createElement('div');
  div.className = `avatar-option ${i === 0 ? 'selected' : ''}`;
  div.style.background = av.bg;
  div.textContent = av.emoji;
  div.addEventListener('click', () => {
    document.querySelectorAll('.avatar-option').forEach(el => el.classList.remove('selected'));
    div.classList.add('selected');
    selectedAvatar = i;
  });
  avatarGrid.appendChild(div);
});

function getPlayerData() {
  const name = usernameInput.value.trim();
  if (!name) {
    showError('Entre un pseudo !');
    return null;
  }
  playerName = name;
  return { name, avatar: selectedAvatar, language: langSelect.value };
}

function showWaitingRoom(roomId) {
  currentRoomId = roomId;
  mainMenu.classList.add('hidden');
  waitingRoom.classList.remove('hidden');
  roomLink.value = `${window.location.origin}?room=${roomId}`;
}

function updateLobbyPlayerList(players, ownerId) {
  playerListLobby.innerHTML = '';
  players.forEach(p => {
    const li = document.createElement('li');
    const av = avatars[p.avatar] || avatars[0];
    li.innerHTML = `
      <span class="avatar-small">${av.emoji}</span>
      <span>${escapeHtml(p.name)}</span>
      ${p.id === ownerId ? '<span class="crown">&#128081;</span>' : ''}
    `;
    playerListLobby.appendChild(li);
  });

  isOwner = ownerId === socket.id;
  settingsPanel.style.display = isOwner ? 'block' : 'none';
  btnStart.style.display = isOwner ? 'block' : 'none';
}

// ===== LOBBY BUTTONS =====
document.getElementById('btnPlay').addEventListener('click', () => {
  const data = getPlayerData();
  if (data) socket.emit('quickPlay', data);
});

document.getElementById('btnCreate').addEventListener('click', () => {
  const data = getPlayerData();
  if (data) socket.emit('createRoom', data);
});

document.getElementById('btnJoin').addEventListener('click', () => {
  const data = getPlayerData();
  if (!data) return;
  const code = roomCodeInput.value.trim().toUpperCase();
  if (!code) {
    showError('Entre un code de room !');
    return;
  }
  socket.emit('joinRoom', { roomId: code, name: data.name, avatar: data.avatar });
});

document.getElementById('btnCopyLink').addEventListener('click', () => {
  roomLink.select();
  navigator.clipboard.writeText(roomLink.value);
  document.getElementById('btnCopyLink').textContent = '✅ Copié !';
  showSuccess('Lien copié dans le presse-papier !');
  setTimeout(() => document.getElementById('btnCopyLink').textContent = '📋 Copier', 2000);
});

btnStart.addEventListener('click', () => {
  socket.emit('startGame');
});

// Settings changes
document.getElementById('settingRounds').addEventListener('change', (e) => {
  socket.emit('updateSettings', { maxRounds: parseInt(e.target.value) });
});
document.getElementById('settingTime').addEventListener('change', (e) => {
  socket.emit('updateSettings', { drawTime: parseInt(e.target.value) });
});
document.getElementById('settingLang').addEventListener('change', (e) => {
  socket.emit('updateSettings', { language: e.target.value });
});
document.getElementById('settingCustomWords').addEventListener('change', (e) => {
  const words = e.target.value.split('\n').map(w => w.trim()).filter(w => w);
  socket.emit('updateSettings', { customWords: words });
});

// ===== GAME DOM =====
const playerSidebar = document.getElementById('playerSidebar');
const roundInfo = document.getElementById('roundInfo');
const wordHint = document.getElementById('wordHint');
const timerEl = document.getElementById('timer');
const wordChoiceOverlay = document.getElementById('wordChoiceOverlay');
const wordChoicesEl = document.getElementById('wordChoices');
const turnEndOverlay = document.getElementById('turnEndOverlay');
const revealedWord = document.getElementById('revealedWord');
const gameOverOverlay = document.getElementById('gameOverOverlay');
const podium = document.getElementById('podium');
const finalScores = document.getElementById('finalScores');

function updatePlayers(players) {
  currentPlayers = players;
  playerSidebar.innerHTML = '';

  const sorted = [...players].sort((a, b) => b.score - a.score);

  sorted.forEach((p, i) => {
    const av = avatars[p.avatar] || avatars[0];
    const card = document.createElement('div');
    card.className = 'player-card';
    if (p.isDrawing) card.classList.add('drawing');
    if (p.hasGuessed) card.classList.add('guessed');

    card.innerHTML = `
      <span class="rank">#${i + 1}</span>
      <span class="avatar-icon">${av.emoji}</span>
      <div class="player-info">
        <div class="player-name">${escapeHtml(p.name)}${p.id === socket.id ? ' (toi)' : ''}</div>
        <div class="player-score">${p.score} pts</div>
      </div>
      ${p.roundScore > 0 ? `<span class="round-points">+${p.roundScore}</span>` : ''}
    `;

    playerSidebar.appendChild(card);
  });
}

// Game over buttons
document.getElementById('btnPlayAgain').addEventListener('click', () => {
  socket.emit('startGame');
  gameOverOverlay.classList.add('hidden');
});

document.getElementById('btnBackLobby').addEventListener('click', () => {
  socket.emit('returnToLobby');
});

// ===== SOCKET EVENTS =====

// -- Lobby events --
socket.on('roomCreated', ({ roomId }) => {
  showWaitingRoom(roomId);
});

socket.on('roomJoined', ({ roomId, settings, state }) => {
  currentRoomId = roomId;
  if (state === 'playing') {
    showGame();
    addChatMessage('system', 'Connecte a la partie en cours !');
  } else {
    showWaitingRoom(roomId);
    if (settings) {
      document.getElementById('settingRounds').value = settings.maxRounds;
      document.getElementById('settingTime').value = settings.drawTime;
      document.getElementById('settingLang').value = settings.language;
    }
  }
});

socket.on('playerList', ({ players, ownerId }) => {
  // Update lobby player list if in lobby
  if (!gameSection.classList.contains('hidden')) {
    updatePlayers(players);
  } else {
    updateLobbyPlayerList(players, ownerId);
  }
});

socket.on('settingsUpdate', (settings) => {
  document.getElementById('settingRounds').value = settings.maxRounds;
  document.getElementById('settingTime').value = settings.drawTime;
  document.getElementById('settingLang').value = settings.language;
});

// -- Game events --
socket.on('gameStarted', ({ round, maxRounds }) => {
  showGame();
  roundInfo.textContent = `Round ${round} / ${maxRounds}`;
  addChatMessage('system', 'La partie commence !');
});

socket.on('newTurn', ({ drawerId, round, maxRounds, players }) => {
  roundInfo.textContent = `Round ${round} / ${maxRounds}`;

  wordChoiceOverlay.classList.add('hidden');
  turnEndOverlay.classList.add('hidden');
  gameOverOverlay.classList.add('hidden');

  clearCanvas();
  strokeHistory = [];

  updatePlayers(players);

  isCurrentDrawer = drawerId === socket.id;

  const drawer = players.find(p => p.id === drawerId);
  const drawerName = drawer ? drawer.name : 'Quelqu\'un';

  if (isCurrentDrawer) {
    addChatMessage('system', 'C\'est ton tour de dessiner !');
    enableDrawing();
    setChatDisabled(true);
  } else {
    addChatMessage('system', `${escapeHtml(drawerName)} dessine...`);
    disableDrawing();
    setChatDisabled(false);
    wordHint.textContent = '';
  }

  timerEl.textContent = '';
  timerEl.className = 'timer';
});

socket.on('wordChoices', (choices) => {
  wordChoiceOverlay.classList.remove('hidden');
  wordChoicesEl.innerHTML = '';

  choices.forEach(({ word, difficulty }) => {
    const btn = document.createElement('button');
    btn.className = 'word-choice-btn';
    btn.innerHTML = `${escapeHtml(word)} <span class="difficulty">${difficulty}</span>`;
    btn.addEventListener('click', () => {
      socket.emit('selectWord', word);
      wordChoiceOverlay.classList.add('hidden');
    });
    wordChoicesEl.appendChild(btn);
  });
});

socket.on('wordSelected', ({ word, hint, wordLength }) => {
  if (word) {
    wordHint.textContent = word;
    wordHint.style.color = '#58a6ff';
  } else if (hint) {
    wordHint.textContent = formatHint(hint);
    wordHint.style.color = '#fff';
  }
});

socket.on('hintUpdate', (hint) => {
  if (!isCurrentDrawer) {
    wordHint.textContent = formatHint(hint);
  }
});

socket.on('timerUpdate', (timeLeft) => {
  timerEl.textContent = timeLeft;
  timerEl.className = 'timer';
  if (timeLeft <= 10) timerEl.classList.add('danger');
  else if (timeLeft <= 30) timerEl.classList.add('warning');
});

socket.on('drawing', (data) => {
  handleRemoteDraw(data);
});

socket.on('undoDrawing', () => {
  clearCanvas();
});

socket.on('canvasCleared', () => {
  clearCanvas();
});

socket.on('drawingHistory', (history) => {
  history.forEach(action => handleRemoteDraw(action));
});

socket.on('scoreUpdate', (players) => {
  updatePlayers(players);
});

// -- Chat events --
socket.on('chatMessage', (msg) => {
  if (gameSection.classList.contains('hidden')) {
    // In lobby, ignore or log
    return;
  }
  addChatMessage(msg.type, msg.text, msg.name);
});

socket.on('correctGuess', ({ name, playerId, score }) => {
  addChatMessage('correct', `🎉 ${escapeHtml(name)} a deviné le mot ! (+${score} pts)`);
  if (playerId === socket.id) {
    setChatDisabled(true);
    const ci = document.getElementById('chatInput');
    if (ci) ci.placeholder = '🎉 Tu as deviné ! Bien joué !';
    if (typeof launchConfetti === 'function') launchConfetti(60, 1500);
  }
});

socket.on('closeGuess', ({ text }) => {
  addChatMessage('close', text, playerName);
});

// -- Turn/Round/Game end --
socket.on('turnEnd', ({ word, scores }) => {
  turnEndOverlay.classList.remove('hidden');
  revealedWord.textContent = word;
  disableDrawing();
  setChatDisabled(true);
  addChatMessage('system', `Le mot etait : ${word}`);
  updatePlayers(scores);
});

socket.on('roundEnd', (roundNum) => {
  addChatMessage('system', `--- Fin du Round ${roundNum} ---`);
});

socket.on('gameOver', (players) => {
  turnEndOverlay.classList.add('hidden');
  gameOverOverlay.classList.remove('hidden');
  disableDrawing();
  if (typeof launchConfetti === 'function') launchConfetti(150, 3000);

  podium.innerHTML = '';
  const medals = ['first', 'second', 'third'];
  const rankLabels = ['1er', '2eme', '3eme'];

  players.slice(0, 3).forEach((p, i) => {
    const av = avatars[p.avatar] || avatars[0];
    const place = document.createElement('div');
    place.className = `podium-place ${medals[i]}`;
    place.innerHTML = `
      <div class="podium-rank">${rankLabels[i]}</div>
      <div class="podium-avatar">${av.emoji}</div>
      <div class="podium-name">${escapeHtml(p.name)}</div>
      <div class="podium-score">${p.score} pts</div>
    `;
    podium.appendChild(place);
  });

  finalScores.innerHTML = '';
  players.forEach((p, i) => {
    const av = avatars[p.avatar] || avatars[0];
    const li = document.createElement('li');
    li.innerHTML = `
      <span class="rank-num">#${i + 1}</span>
      <span>${av.emoji}</span>
      <span>${escapeHtml(p.name)}</span>
      <span class="score-val">${p.score} pts</span>
    `;
    finalScores.appendChild(li);
  });

  addChatMessage('system', 'Partie terminee !');
});

socket.on('returnedToLobby', () => {
  showLobby();
  mainMenu.classList.add('hidden');
  waitingRoom.classList.remove('hidden');
});

// -- Error --
socket.on('error', ({ message }) => {
  showError(message);
});

// ===== URL room code auto-fill =====
const params = new URLSearchParams(window.location.search);
const roomFromUrl = params.get('room');
if (roomFromUrl) {
  roomCodeInput.value = roomFromUrl;
}
