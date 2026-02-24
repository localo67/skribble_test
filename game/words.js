const words = {
  fr: {
    easy: [
      'chat', 'chien', 'maison', 'soleil', 'lune', 'arbre', 'fleur', 'eau',
      'feu', 'terre', 'poisson', 'oiseau', 'pomme', 'banane', 'pain', 'fromage',
      'voiture', 'avion', 'bateau', 'vélo', 'ballon', 'chapeau', 'chaussure',
      'table', 'chaise', 'lit', 'porte', 'fenêtre', 'livre', 'crayon',
      'étoile', 'nuage', 'pluie', 'neige', 'montagne', 'mer', 'plage',
      'coeur', 'main', 'oeil', 'bouche', 'nez', 'oreille', 'pied',
      'roi', 'reine', 'bébé', 'clé', 'horloge', 'lampe', 'pizza',
      'glace', 'gâteau', 'bonbon', 'café', 'lait', 'oeuf', 'soupe',
      'guitare', 'piano', 'tambour', 'drapeau', 'cadeau', 'bougie', 'parapluie'
    ],
    medium: [
      'papillon', 'tortue', 'serpent', 'grenouille', 'araignée', 'dauphin',
      'éléphant', 'girafe', 'lion', 'singe', 'pingouin', 'requin',
      'ambulance', 'hélicoptère', 'fusée', 'tracteur', 'sous-marin', 'moto',
      'château', 'église', 'pont', 'fontaine', 'phare', 'moulin',
      'ciseaux', 'marteau', 'tournevis', 'échelle', 'parachute', 'télescope',
      'dinosaure', 'fantôme', 'robot', 'sirène', 'dragon', 'licorne',
      'volcan', 'cascade', 'arc-en-ciel', 'tornade', 'iceberg', 'désert',
      'squelette', 'cerveau', 'muscle', 'estomac', 'poumon', 'colonne',
      'football', 'basketball', 'tennis', 'natation', 'escalade', 'surf',
      'astronaute', 'pirate', 'ninja', 'cowboy', 'magicien', 'détective',
      'poubelle', 'aspirateur', 'micro-ondes', 'caméra', 'jumelles', 'boussole'
    ],
    hard: [
      'photosynthèse', 'démocratie', 'philosophie', 'nostalgie', 'claustrophobie',
      'camouflage', 'hibernation', 'évolution', 'gravité', 'électricité',
      'constellation', 'hologramme', 'kaléidoscope', 'labyrinthe', 'métamorphose',
      'paradoxe', 'symphonie', 'pyramide', 'hiéroglyphe', 'sablier',
      'épidémie', 'diplomatie', 'architecture', 'réflexion', 'imagination',
      'ventriloque', 'somnambule', 'pickpocket', 'contorsionniste', 'équilibriste',
      'trampoline', 'catapulte', 'guillotine', 'pendule', 'engrenage',
      'photographie', 'réverbère', 'toboggan', 'aquarium', 'épouvantail',
      'bibliothèque', 'thermomètre', 'stéthoscope', 'microscope', 'saxophone',
      'tournesol', 'champignon', 'crocodile', 'hippopotame', 'caméléon',
      'marionnette', 'tremblement', 'avalanche', 'naufrage', 'embouteillage'
    ]
  },
  en: {
    easy: [
      'cat', 'dog', 'house', 'sun', 'moon', 'tree', 'flower', 'water',
      'fire', 'earth', 'fish', 'bird', 'apple', 'banana', 'bread', 'cheese',
      'car', 'plane', 'boat', 'bike', 'ball', 'hat', 'shoe',
      'table', 'chair', 'bed', 'door', 'window', 'book', 'pencil',
      'star', 'cloud', 'rain', 'snow', 'mountain', 'sea', 'beach',
      'heart', 'hand', 'eye', 'mouth', 'nose', 'ear', 'foot',
      'king', 'queen', 'baby', 'key', 'clock', 'lamp', 'pizza',
      'ice cream', 'cake', 'candy', 'coffee', 'milk', 'egg', 'soup',
      'guitar', 'piano', 'drum', 'flag', 'gift', 'candle', 'umbrella'
    ],
    medium: [
      'butterfly', 'turtle', 'snake', 'frog', 'spider', 'dolphin',
      'elephant', 'giraffe', 'lion', 'monkey', 'penguin', 'shark',
      'ambulance', 'helicopter', 'rocket', 'tractor', 'submarine', 'motorcycle',
      'castle', 'church', 'bridge', 'fountain', 'lighthouse', 'windmill',
      'scissors', 'hammer', 'screwdriver', 'ladder', 'parachute', 'telescope',
      'dinosaur', 'ghost', 'robot', 'mermaid', 'dragon', 'unicorn',
      'volcano', 'waterfall', 'rainbow', 'tornado', 'iceberg', 'desert',
      'skeleton', 'brain', 'muscle', 'stomach', 'lungs', 'spine',
      'football', 'basketball', 'tennis', 'swimming', 'climbing', 'surfing',
      'astronaut', 'pirate', 'ninja', 'cowboy', 'wizard', 'detective',
      'trash can', 'vacuum', 'microwave', 'camera', 'binoculars', 'compass'
    ],
    hard: [
      'photosynthesis', 'democracy', 'philosophy', 'nostalgia', 'claustrophobia',
      'camouflage', 'hibernation', 'evolution', 'gravity', 'electricity',
      'constellation', 'hologram', 'kaleidoscope', 'labyrinth', 'metamorphosis',
      'paradox', 'symphony', 'pyramid', 'hieroglyph', 'hourglass',
      'epidemic', 'diplomacy', 'architecture', 'reflection', 'imagination',
      'ventriloquist', 'sleepwalker', 'pickpocket', 'contortionist', 'tightrope',
      'trampoline', 'catapult', 'guillotine', 'pendulum', 'gears',
      'photography', 'streetlight', 'waterslide', 'aquarium', 'scarecrow',
      'library', 'thermometer', 'stethoscope', 'microscope', 'saxophone',
      'sunflower', 'mushroom', 'crocodile', 'hippopotamus', 'chameleon',
      'puppet', 'earthquake', 'avalanche', 'shipwreck', 'traffic jam'
    ]
  }
};

function getRandomWords(lang = 'fr', count = 3) {
  const allWords = words[lang] || words.fr;
  const difficulties = ['easy', 'medium', 'hard'];
  const selected = [];

  for (let i = 0; i < count; i++) {
    const difficulty = difficulties[i] || difficulties[Math.floor(Math.random() * difficulties.length)];
    const wordList = allWords[difficulty];
    const word = wordList[Math.floor(Math.random() * wordList.length)];
    selected.push({ word, difficulty });
  }

  return selected;
}

module.exports = { words, getRandomWords };
