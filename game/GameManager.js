const { getRandomWords } = require('./words');

class GameManager {
  constructor(room) {
    this.room = room;
    this.currentRound = 0;
    this.maxRounds = room.settings.maxRounds;
    this.drawTime = room.settings.drawTime;
    this.language = room.settings.language;
    this.customWords = room.settings.customWords;

    this.currentWord = null;
    this.currentDrawer = null;
    this.drawerIndex = -1;
    this.turnOrder = [];
    this.timeLeft = 0;
    this.timerInterval = null;
    this.hints = [];
    this.revealedPositions = new Set();
    this.guessCount = 0;
    this.turnActive = false;
    this.drawingHistory = [];

    this.onTimerUpdate = null;
    this.onHintUpdate = null;
    this.onTurnEnd = null;
    this.onRoundEnd = null;
    this.onGameOver = null;
  }

  start() {
    this.turnOrder = Array.from(this.room.players.keys());
    this.currentRound = 1;
    this.drawerIndex = -1;
    this.nextTurn();
  }

  nextTurn() {
    this.drawerIndex++;

    if (this.drawerIndex >= this.turnOrder.length) {
      this.drawerIndex = 0;
      this.currentRound++;

      if (this.currentRound > this.maxRounds) {
        this.endGame();
        return null;
      }

      if (this.onRoundEnd) {
        this.onRoundEnd(this.currentRound - 1);
      }
    }

    // Skip disconnected players
    let attempts = 0;
    while (attempts < this.turnOrder.length) {
      const drawerId = this.turnOrder[this.drawerIndex];
      const drawer = this.room.getPlayer(drawerId);
      if (drawer && drawer.isConnected) break;
      this.drawerIndex = (this.drawerIndex + 1) % this.turnOrder.length;
      attempts++;
    }

    if (attempts >= this.turnOrder.length) {
      this.endGame();
      return null;
    }

    // Reset all players for new turn
    this.room.players.forEach(p => p.resetRound());

    const drawerId = this.turnOrder[this.drawerIndex];
    this.currentDrawer = drawerId;
    const drawer = this.room.getPlayer(drawerId);
    if (drawer) drawer.isDrawing = true;

    this.currentWord = null;
    this.turnActive = false;
    this.guessCount = 0;
    this.drawingHistory = [];
    this.revealedPositions = new Set();

    return {
      drawerId,
      round: this.currentRound,
      maxRounds: this.maxRounds
    };
  }

  getWordChoices() {
    const choices = getRandomWords(this.language, 3);

    if (this.customWords && this.customWords.length >= 3) {
      const shuffled = [...this.customWords].sort(() => Math.random() - 0.5);
      return shuffled.slice(0, 3).map(w => ({ word: w, difficulty: 'custom' }));
    }

    return choices;
  }

  selectWord(word) {
    this.currentWord = word;
    this.turnActive = true;
    this.timeLeft = this.drawTime;
    this.hints = this.generateHints(word);
    this.startTimer();

    return {
      hint: this.hints[0],
      wordLength: word.length
    };
  }

  generateHints(word) {
    const hints = [];
    // Initial hint: all underscores (preserve spaces and hyphens)
    let baseHint = '';
    for (const ch of word) {
      if (ch === ' ') baseHint += '  ';
      else if (ch === '-') baseHint += '-';
      else baseHint += '_';
    }
    hints.push(baseHint);

    // Determine revealable positions
    const revealable = [];
    for (let i = 0; i < word.length; i++) {
      if (word[i] !== ' ' && word[i] !== '-') {
        revealable.push(i);
      }
    }

    // Hint at 60%: reveal 1 letter
    if (revealable.length > 1) {
      const idx1 = revealable[Math.floor(Math.random() * revealable.length)];
      this.revealedPositions.add(idx1);

      let hint1 = '';
      for (let i = 0; i < word.length; i++) {
        if (this.revealedPositions.has(i)) hint1 += word[i];
        else if (word[i] === ' ') hint1 += '  ';
        else if (word[i] === '-') hint1 += '-';
        else hint1 += '_';
      }
      hints.push(hint1);
    }

    // Hint at 30%: reveal 2nd letter
    if (revealable.length > 2) {
      const remaining = revealable.filter(i => !this.revealedPositions.has(i));
      const idx2 = remaining[Math.floor(Math.random() * remaining.length)];
      this.revealedPositions.add(idx2);

      let hint2 = '';
      for (let i = 0; i < word.length; i++) {
        if (this.revealedPositions.has(i)) hint2 += word[i];
        else if (word[i] === ' ') hint2 += '  ';
        else if (word[i] === '-') hint2 += '-';
        else hint2 += '_';
      }
      hints.push(hint2);
    }

    return hints;
  }

  startTimer() {
    this.stopTimer();
    this.timerInterval = setInterval(() => {
      this.timeLeft--;

      if (this.onTimerUpdate) {
        this.onTimerUpdate(this.timeLeft);
      }

      // Reveal hints at specific times
      const totalTime = this.drawTime;
      const elapsed = totalTime - this.timeLeft;
      const ratio = elapsed / totalTime;

      if (ratio >= 0.4 && this.hints.length > 1 && !this._hint1Sent) {
        this._hint1Sent = true;
        if (this.onHintUpdate) {
          this.onHintUpdate(this.hints[1]);
        }
      }

      if (ratio >= 0.7 && this.hints.length > 2 && !this._hint2Sent) {
        this._hint2Sent = true;
        if (this.onHintUpdate) {
          this.onHintUpdate(this.hints[2]);
        }
      }

      if (this.timeLeft <= 0) {
        this.endTurn(false);
      }
    }, 1000);
  }

  stopTimer() {
    if (this.timerInterval) {
      clearInterval(this.timerInterval);
      this.timerInterval = null;
    }
    this._hint1Sent = false;
    this._hint2Sent = false;
  }

  checkGuess(playerId, guess) {
    if (!this.currentWord || !this.turnActive) return null;

    const player = this.room.getPlayer(playerId);
    if (!player || player.hasGuessed || player.isDrawing) return null;

    const normalizedGuess = guess.trim().toLowerCase();
    const normalizedWord = this.currentWord.toLowerCase();

    if (normalizedGuess === normalizedWord) {
      player.hasGuessed = true;
      player.guessTime = Date.now();
      this.guessCount++;

      // Calculate score for guesser: max 500, decreases with time
      const timeRatio = this.timeLeft / this.drawTime;
      const guesserScore = Math.round(100 + 400 * timeRatio);
      player.addScore(guesserScore);

      // Score for drawer: proportional to guessers
      const drawer = this.room.getPlayer(this.currentDrawer);
      if (drawer) {
        const drawerBonus = Math.round(guesserScore * 0.5);
        drawer.addScore(drawerBonus);
      }

      // Check if all players have guessed
      const activePlayers = this.room.getConnectedPlayers().filter(p => !p.isDrawing);
      const allGuessed = activePlayers.every(p => p.hasGuessed);

      if (allGuessed) {
        setTimeout(() => this.endTurn(true), 1500);
      }

      return { correct: true, score: guesserScore, player: player.toJSON() };
    }

    // Check for close guess (Levenshtein distance)
    if (this.isCloseGuess(normalizedGuess, normalizedWord)) {
      return { close: true, player: player.toJSON() };
    }

    return { wrong: true };
  }

  isCloseGuess(guess, word) {
    if (Math.abs(guess.length - word.length) > 2) return false;

    const distance = this.levenshteinDistance(guess, word);
    const threshold = Math.max(1, Math.floor(word.length * 0.25));
    return distance > 0 && distance <= threshold;
  }

  levenshteinDistance(a, b) {
    const matrix = [];

    for (let i = 0; i <= b.length; i++) {
      matrix[i] = [i];
    }
    for (let j = 0; j <= a.length; j++) {
      matrix[0][j] = j;
    }

    for (let i = 1; i <= b.length; i++) {
      for (let j = 1; j <= a.length; j++) {
        if (b[i - 1] === a[j - 1]) {
          matrix[i][j] = matrix[i - 1][j - 1];
        } else {
          matrix[i][j] = Math.min(
            matrix[i - 1][j - 1] + 1,
            matrix[i][j - 1] + 1,
            matrix[i - 1][j] + 1
          );
        }
      }
    }

    return matrix[b.length][a.length];
  }

  endTurn(allGuessed) {
    this.stopTimer();
    this.turnActive = false;

    const result = {
      word: this.currentWord,
      scores: this.room.getPlayerList(),
      allGuessed
    };

    if (this.onTurnEnd) {
      this.onTurnEnd(result);
    }
  }

  endGame() {
    this.stopTimer();
    this.turnActive = false;

    const players = this.room.getPlayerList().sort((a, b) => b.score - a.score);

    if (this.onGameOver) {
      this.onGameOver(players);
    }

    this.room.endGame();
  }

  addDrawAction(data) {
    this.drawingHistory.push(data);
  }

  undoLastStroke() {
    // Remove last stroke
    for (let i = this.drawingHistory.length - 1; i >= 0; i--) {
      if (this.drawingHistory[i].type === 'start') {
        this.drawingHistory.splice(i);
        break;
      }
    }
    return this.drawingHistory;
  }

  clearDrawing() {
    this.drawingHistory = [];
  }
}

module.exports = GameManager;
