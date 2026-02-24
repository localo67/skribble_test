const { v4: uuidv4 } = require('uuid');
const Player = require('./Player');
const GameManager = require('./GameManager');

class Room {
  constructor(id, isPublic = false) {
    this.id = id || uuidv4().substring(0, 6).toUpperCase();
    this.isPublic = isPublic;
    this.players = new Map();
    this.ownerId = null;
    this.settings = {
      maxRounds: 3,
      drawTime: 80,
      language: 'fr',
      customWords: []
    };
    this.gameManager = null;
    this.state = 'lobby'; // lobby, playing, finished
  }

  addPlayer(socketId, name, avatar) {
    const player = new Player(socketId, name, avatar);

    if (this.players.size === 0) {
      this.ownerId = socketId;
    }

    this.players.set(socketId, player);

    if (this.state === 'playing') {
      player.isSpectator = true;
    }

    return player;
  }

  removePlayer(socketId) {
    const player = this.players.get(socketId);
    if (!player) return null;

    this.players.delete(socketId);

    if (this.ownerId === socketId && this.players.size > 0) {
      this.ownerId = this.players.keys().next().value;
    }

    return player;
  }

  getPlayer(socketId) {
    return this.players.get(socketId);
  }

  getPlayerList() {
    return Array.from(this.players.values()).map(p => p.toJSON());
  }

  getConnectedPlayers() {
    return Array.from(this.players.values()).filter(p => p.isConnected);
  }

  updateSettings(socketId, settings) {
    if (socketId !== this.ownerId) return false;

    if (settings.maxRounds !== undefined) {
      this.settings.maxRounds = Math.min(10, Math.max(2, settings.maxRounds));
    }
    if (settings.drawTime !== undefined) {
      this.settings.drawTime = Math.min(180, Math.max(30, settings.drawTime));
    }
    if (settings.language !== undefined) {
      this.settings.language = settings.language;
    }
    if (settings.customWords !== undefined) {
      this.settings.customWords = settings.customWords;
    }

    return true;
  }

  startGame() {
    if (this.players.size < 2) return false;

    this.state = 'playing';
    this.players.forEach(p => {
      p.resetGame();
      p.isSpectator = false;
    });

    this.gameManager = new GameManager(this);
    return true;
  }

  endGame() {
    this.state = 'finished';
    this.gameManager = null;
  }

  returnToLobby() {
    this.state = 'lobby';
    this.gameManager = null;
    this.players.forEach(p => p.resetGame());
  }

  isEmpty() {
    return this.players.size === 0;
  }

  toJSON() {
    return {
      id: this.id,
      isPublic: this.isPublic,
      ownerId: this.ownerId,
      settings: this.settings,
      players: this.getPlayerList(),
      state: this.state,
      playerCount: this.players.size
    };
  }
}

module.exports = Room;
