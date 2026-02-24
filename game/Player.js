class Player {
  constructor(id, name, avatar) {
    this.id = id;
    this.name = name;
    this.avatar = avatar;
    this.score = 0;
    this.roundScore = 0;
    this.hasGuessed = false;
    this.isDrawing = false;
    this.isConnected = true;
    this.guessTime = null;
  }

  addScore(points) {
    this.roundScore = points;
    this.score += points;
  }

  resetRound() {
    this.roundScore = 0;
    this.hasGuessed = false;
    this.guessTime = null;
    this.isDrawing = false;
  }

  resetGame() {
    this.score = 0;
    this.roundScore = 0;
    this.hasGuessed = false;
    this.guessTime = null;
    this.isDrawing = false;
  }

  toJSON() {
    return {
      id: this.id,
      name: this.name,
      avatar: this.avatar,
      score: this.score,
      roundScore: this.roundScore,
      hasGuessed: this.hasGuessed,
      isDrawing: this.isDrawing,
      isConnected: this.isConnected
    };
  }
}

module.exports = Player;
