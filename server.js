const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');
const Room = require('./game/Room');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

app.use(express.static(path.join(__dirname, 'public')));

// Rooms storage
const rooms = new Map();
const playerRooms = new Map(); // socketId -> roomId

// Find or create a public room
function findPublicRoom() {
  for (const [id, room] of rooms) {
    if (room.isPublic && room.state === 'lobby' && room.players.size < 12) {
      return room;
    }
  }
  const room = new Room(null, true);
  rooms.set(room.id, room);
  return room;
}

function getRoomOfPlayer(socketId) {
  const roomId = playerRooms.get(socketId);
  if (!roomId) return null;
  return rooms.get(roomId) || null;
}

function broadcastPlayerList(room) {
  const data = {
    players: room.getPlayerList(),
    ownerId: room.ownerId
  };
  console.log(`[broadcastPlayerList] Room ${room.id}: ${data.players.length} players, owner: ${room.ownerId}`);
  io.to(room.id).emit('playerList', data);
}

function broadcastScores(room) {
  io.to(room.id).emit('scoreUpdate', room.getPlayerList());
}

function setupGameCallbacks(room) {
  const gm = room.gameManager;
  if (!gm) return;

  gm.onTimerUpdate = (timeLeft) => {
    io.to(room.id).emit('timerUpdate', timeLeft);
  };

  gm.onHintUpdate = (hint) => {
    // Send hint to non-drawers only
    room.players.forEach((player, socketId) => {
      if (!player.isDrawing) {
        io.to(socketId).emit('hintUpdate', hint);
      }
    });
  };

  gm.onTurnEnd = (result) => {
    io.to(room.id).emit('turnEnd', result);
    broadcastScores(room);

    // Auto-advance to next turn after delay
    setTimeout(() => {
      // Check if game is still active (might have been ended by disconnect)
      if (!room.gameManager || room.state !== 'playing') return;

      const turnInfo = room.gameManager.nextTurn();
      if (turnInfo) {
        startNewTurn(room, turnInfo);
      }
    }, 4000);
  };

  gm.onGameOver = (players) => {
    io.to(room.id).emit('gameOver', players);
  };

  gm.onRoundEnd = (roundNum) => {
    io.to(room.id).emit('roundEnd', roundNum);
  };
}

function startNewTurn(room, turnInfo) {
  const gm = room.gameManager;
  if (!gm) return;

  // Notify everyone of the new turn
  io.to(room.id).emit('newTurn', {
    drawerId: turnInfo.drawerId,
    round: turnInfo.round,
    maxRounds: turnInfo.maxRounds,
    players: room.getPlayerList()
  });

  // Send word choices to the drawer
  const choices = gm.getWordChoices();
  io.to(turnInfo.drawerId).emit('wordChoices', choices);
}

// Socket.io connection handling
io.on('connection', (socket) => {
  console.log(`[connect] Player connected: ${socket.id}`);

  // Create a private room
  socket.on('createRoom', ({ name, avatar, language }) => {
    console.log(`[createRoom] ${name} creating room, lang: ${language}`);
    const room = new Room(null, false);
    room.settings.language = language || 'fr';
    rooms.set(room.id, room);

    const player = room.addPlayer(socket.id, name, avatar);
    playerRooms.set(socket.id, room.id);
    socket.join(room.id);

    console.log(`[createRoom] Room ${room.id} created, player ${socket.id} joined`);
    socket.emit('roomCreated', { roomId: room.id, player: player.toJSON() });
    broadcastPlayerList(room);
  });

  // Join a room by code
  socket.on('joinRoom', ({ roomId, name, avatar }) => {
    console.log(`[joinRoom] ${name} (${socket.id}) joining room ${roomId}`);
    const room = rooms.get(roomId);
    if (!room) {
      console.log(`[joinRoom] Room ${roomId} not found`);
      socket.emit('error', { message: 'Room introuvable' });
      return;
    }

    if (room.players.size >= 12) {
      socket.emit('error', { message: 'Room pleine' });
      return;
    }

    if (room.state === 'finished') {
      // Allow joining finished rooms by resetting to lobby
      room.returnToLobby();
    }

    const player = room.addPlayer(socket.id, name, avatar);
    playerRooms.set(socket.id, room.id);
    socket.join(room.id);

    console.log(`[joinRoom] ${name} (${socket.id}) joined room ${room.id}, now ${room.players.size} players`);

    socket.emit('roomJoined', {
      roomId: room.id,
      player: player.toJSON(),
      settings: room.settings,
      state: room.state
    });

    io.to(room.id).emit('chatMessage', {
      type: 'system',
      text: `${name} a rejoint la partie !`
    });

    broadcastPlayerList(room);

    // If game is in progress, send current state
    if (room.state === 'playing' && room.gameManager) {
      const gm = room.gameManager;
      socket.emit('gameStarted', {
        round: gm.currentRound,
        maxRounds: gm.maxRounds
      });

      if (gm.currentDrawer) {
        socket.emit('newTurn', {
          drawerId: gm.currentDrawer,
          round: gm.currentRound,
          maxRounds: gm.maxRounds,
          players: room.getPlayerList()
        });
      }

      if (gm.turnActive && gm.hints.length > 0) {
        // Send latest hint
        const hintIdx = gm._hint2Sent ? 2 : gm._hint1Sent ? 1 : 0;
        socket.emit('hintUpdate', gm.hints[Math.min(hintIdx, gm.hints.length - 1)]);
        socket.emit('timerUpdate', gm.timeLeft);
      }

      // Send drawing history
      if (gm.drawingHistory.length > 0) {
        socket.emit('drawingHistory', gm.drawingHistory);
      }
    }
  });

  // Quick play (public matchmaking)
  socket.on('quickPlay', ({ name, avatar, language }) => {
    const room = findPublicRoom();
    room.settings.language = language || 'fr';

    const player = room.addPlayer(socket.id, name, avatar);
    playerRooms.set(socket.id, room.id);
    socket.join(room.id);

    console.log(`[quickPlay] ${name} joined public room ${room.id}, now ${room.players.size} players`);

    socket.emit('roomJoined', {
      roomId: room.id,
      player: player.toJSON(),
      settings: room.settings,
      state: room.state
    });

    io.to(room.id).emit('chatMessage', {
      type: 'system',
      text: `${name} a rejoint la partie !`
    });

    broadcastPlayerList(room);
  });

  // Update room settings (owner only)
  socket.on('updateSettings', (settings) => {
    const room = getRoomOfPlayer(socket.id);
    if (!room) return;

    if (room.updateSettings(socket.id, settings)) {
      io.to(room.id).emit('settingsUpdate', room.settings);
    }
  });

  // Start game (owner only)
  socket.on('startGame', () => {
    const room = getRoomOfPlayer(socket.id);
    if (!room) return;

    if (socket.id !== room.ownerId) {
      socket.emit('error', { message: 'Seul le créateur peut démarrer la partie' });
      return;
    }

    if (room.players.size < 2) {
      socket.emit('error', { message: 'Il faut au moins 2 joueurs' });
      return;
    }

    // If room was in finished state, reset first
    if (room.state === 'finished') {
      room.returnToLobby();
    }

    if (!room.startGame()) {
      console.log(`[startGame] Failed to start game in room ${room.id}`);
      return;
    }

    console.log(`[startGame] Game starting in room ${room.id} with ${room.players.size} players`);

    // IMPORTANT: Setup callbacks BEFORE starting the game
    setupGameCallbacks(room);

    io.to(room.id).emit('gameStarted', {
      round: 1,
      maxRounds: room.settings.maxRounds
    });

    const gm = room.gameManager;
    // start() calls nextTurn() internally, so get the turn info from gm state
    gm.start();

    // Use the state from gm after start() ran
    if (gm.currentDrawer) {
      const turnInfo = {
        drawerId: gm.currentDrawer,
        round: gm.currentRound,
        maxRounds: gm.maxRounds
      };
      startNewTurn(room, turnInfo);
    }
  });

  // Word selection by drawer
  socket.on('selectWord', (word) => {
    const room = getRoomOfPlayer(socket.id);
    if (!room || !room.gameManager) return;

    const gm = room.gameManager;
    if (gm.currentDrawer !== socket.id) return;

    const result = gm.selectWord(word);

    // Send word to drawer
    socket.emit('wordSelected', { word });

    // Send hint to everyone else
    room.players.forEach((player, socketId) => {
      if (socketId !== socket.id) {
        io.to(socketId).emit('wordSelected', { hint: result.hint, wordLength: result.wordLength });
      }
    });

    io.to(room.id).emit('timerUpdate', gm.timeLeft);
  });

  // Drawing events
  socket.on('draw', (data) => {
    const room = getRoomOfPlayer(socket.id);
    if (!room || !room.gameManager) return;
    if (room.gameManager.currentDrawer !== socket.id) return;

    room.gameManager.addDrawAction(data);
    socket.to(room.id).emit('drawing', data);
  });

  socket.on('undoDraw', () => {
    const room = getRoomOfPlayer(socket.id);
    if (!room || !room.gameManager) return;
    if (room.gameManager.currentDrawer !== socket.id) return;

    room.gameManager.undoLastStroke();
    io.to(room.id).emit('undoDrawing');
  });

  socket.on('clearCanvas', () => {
    const room = getRoomOfPlayer(socket.id);
    if (!room || !room.gameManager) return;
    if (room.gameManager.currentDrawer !== socket.id) return;

    room.gameManager.clearDrawing();
    io.to(room.id).emit('canvasCleared');
  });

  // Chat/Guess
  socket.on('guess', (text) => {
    const room = getRoomOfPlayer(socket.id);
    if (!room) return;

    const player = room.getPlayer(socket.id);
    if (!player) return;

    // If game is playing and turn is active, check guess
    if (room.state === 'playing' && room.gameManager && room.gameManager.turnActive) {
      const gm = room.gameManager;

      // Drawer cannot chat during turn
      if (player.isDrawing) return;

      // Already guessed
      if (player.hasGuessed) {
        // Can only chat with other guessers
        room.players.forEach((p, sid) => {
          if (p.hasGuessed || p.isDrawing) {
            io.to(sid).emit('chatMessage', {
              type: 'guessed-chat',
              name: player.name,
              text
            });
          }
        });
        return;
      }

      const result = gm.checkGuess(socket.id, text);

      if (result && result.correct) {
        io.to(room.id).emit('correctGuess', {
          name: player.name,
          playerId: socket.id,
          score: result.score
        });
        broadcastScores(room);
        return;
      }

      if (result && result.close) {
        socket.emit('closeGuess', { text });
        // Show the message to others as normal chat (don't reveal the close-ness)
        socket.to(room.id).emit('chatMessage', {
          type: 'normal',
          name: player.name,
          text
        });
        return;
      }
    }

    // Normal chat message - filter out the word if game is playing
    let displayText = text;
    if (room.state === 'playing' && room.gameManager && room.gameManager.currentWord) {
      const word = room.gameManager.currentWord.toLowerCase();
      if (displayText.toLowerCase().includes(word)) {
        return; // Don't send messages containing the answer
      }
    }

    io.to(room.id).emit('chatMessage', {
      type: 'normal',
      name: player.name,
      text: displayText
    });
  });

  // Return to lobby
  socket.on('returnToLobby', () => {
    const room = getRoomOfPlayer(socket.id);
    if (!room) return;

    if (room.gameManager) {
      room.gameManager.stopTimer();
    }
    room.returnToLobby();
    io.to(room.id).emit('returnedToLobby');
    broadcastPlayerList(room);
  });

  // Disconnect
  socket.on('disconnect', () => {
    console.log(`[disconnect] Player disconnected: ${socket.id}`);

    const room = getRoomOfPlayer(socket.id);
    if (!room) return;

    const player = room.getPlayer(socket.id);
    const playerName = player ? player.name : 'Un joueur';

    // Mark player as disconnected BEFORE removing
    if (player) {
      player.isConnected = false;
    }

    // If this player was drawing, end the turn
    if (room.gameManager && room.gameManager.currentDrawer === socket.id && room.gameManager.turnActive) {
      room.gameManager.endTurn(false);
    }

    room.removePlayer(socket.id);
    playerRooms.delete(socket.id);

    if (room.isEmpty()) {
      if (room.gameManager) room.gameManager.stopTimer();
      rooms.delete(room.id);
      console.log(`[disconnect] Room ${room.id} deleted (empty)`);
      return;
    }

    io.to(room.id).emit('chatMessage', {
      type: 'system',
      text: `${playerName} a quitté la partie.`
    });

    broadcastPlayerList(room);

    // If only 1 player left during game, end it
    if (room.state === 'playing' && room.players.size < 2) {
      if (room.gameManager) {
        room.gameManager.stopTimer();
        room.gameManager.endGame();
      }
    }
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Serveur démarré sur http://localhost:${PORT}`);
});
