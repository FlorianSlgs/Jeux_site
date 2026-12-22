'use strict';

// Banque de questions en dur pour le mode 2 équipes (à migrer vers MongoDB plus tard).
// Pour chronologie : `items` est l'ordre affiché à l'écran, `answer` le bon ordre.
// Pour lettres : `letters` est l'ordre affiché, `answer` le mot attendu.
// Pour audio : `melody` est une suite de notes (nom + octave, séparées par des espaces).

module.exports = {
  classique: [
    {
      id: 'classique-1',
      type: 'classique',
      prompt: "Quelle est la capitale de l'Australie ?",
      answer: 'Canberra',
    },
    {
      id: 'classique-2',
      type: 'classique',
      prompt: 'Combien de joueurs compose une équipe de football sur le terrain ?',
      answer: '11',
    },
    {
      id: 'classique-3',
      type: 'classique',
      prompt: 'Quel est le plus grand océan du monde ?',
      answer: "L'océan Pacifique",
    },
  ],
  visuelle: [
    {
      id: 'visuelle-1',
      type: 'visuelle',
      prompt: 'Quel animal est représenté ?',
      visual: '🦒',
      answer: 'Une girafe',
    },
    {
      id: 'visuelle-2',
      type: 'visuelle',
      prompt: 'Quel pays ce drapeau représente-t-il ?',
      visual: '🇯🇵',
      answer: 'Le Japon',
    },
    {
      id: 'visuelle-3',
      type: 'visuelle',
      prompt: 'Quel phénomène naturel est représenté ?',
      visual: '🌋',
      answer: 'Une éruption volcanique',
    },
  ],
  audio: [
    {
      id: 'audio-1',
      type: 'audio',
      prompt: 'Quel est cet air célèbre ?',
      melody: 'C4 C4 C4 D4 E4 D4 C4 C4 C4 D4 E4 D4',
      answer: 'Au clair de la lune',
    },
    {
      id: 'audio-2',
      type: 'audio',
      prompt: 'Quel est cet air célèbre ?',
      melody: 'C4 D4 E4 C4 C4 D4 E4 C4 E4 F4 G4 E4 F4 G4',
      answer: 'Frère Jacques',
    },
    {
      id: 'audio-3',
      type: 'audio',
      prompt: 'Quel est cet air célèbre ?',
      melody: 'C4 C4 G4 G4 A4 A4 G4 F4 F4 E4 E4 D4 D4 C4',
      answer: 'Ah ! vous dirai-je, maman',
    },
  ],
  qcm: [
    {
      id: 'qcm-1',
      type: 'qcm',
      prompt: 'Quelle planète est la plus proche du Soleil ?',
      options: ['Vénus', 'Mercure', 'Mars', 'Terre'],
      answerIndex: 1,
    },
    {
      id: 'qcm-2',
      type: 'qcm',
      prompt: 'Qui a peint La Joconde ?',
      options: ['Vincent van Gogh', 'Pablo Picasso', 'Léonard de Vinci', 'Claude Monet'],
      answerIndex: 2,
    },
    {
      id: 'qcm-3',
      type: 'qcm',
      prompt: 'Quel est le plus long fleuve de France ?',
      options: ['La Seine', 'La Loire', 'Le Rhône', 'La Garonne'],
      answerIndex: 1,
    },
  ],
  chronologie: [
    {
      id: 'chronologie-1',
      type: 'chronologie',
      prompt: "Remettez ces inventions dans l'ordre chronologique, de la plus ancienne à la plus récente.",
      items: ["Le téléphone", "L'imprimerie", 'Internet', "L'ampoule électrique"],
      answer: ["L'imprimerie", 'Le téléphone', "L'ampoule électrique", 'Internet'],
    },
    {
      id: 'chronologie-2',
      type: 'chronologie',
      prompt: "Remettez ces événements dans l'ordre chronologique.",
      items: [
        'La Révolution française',
        'La chute du mur de Berlin',
        'La Première Guerre mondiale',
        'Le débarquement de Normandie',
      ],
      answer: [
        'La Révolution française',
        'La Première Guerre mondiale',
        'Le débarquement de Normandie',
        'La chute du mur de Berlin',
      ],
    },
    {
      id: 'chronologie-3',
      type: 'chronologie',
      prompt: "Remettez ces planètes dans l'ordre d'éloignement du Soleil.",
      items: ['La Terre', 'Neptune', 'Mercure', 'Jupiter'],
      answer: ['Mercure', 'La Terre', 'Jupiter', 'Neptune'],
    },
  ],
  lettres: [
    {
      id: 'lettres-1',
      type: 'lettres',
      prompt: "Remettez les lettres dans l'ordre pour former un pays d'Europe.",
      letters: ['E', 'U', 'Q', 'I', 'G', 'L', 'E', 'B'],
      answer: 'BELGIQUE',
    },
    {
      id: 'lettres-2',
      type: 'lettres',
      prompt: "Remettez les lettres dans l'ordre pour former un animal.",
      letters: ['T', 'É', 'N', 'A', 'H', 'P', 'É', 'L'],
      answer: 'ÉLÉPHANT',
    },
    {
      id: 'lettres-3',
      type: 'lettres',
      prompt: "Remettez les lettres dans l'ordre pour former un moyen de transport.",
      letters: ['E', 'R', 'O', 'T', 'V', 'U', 'I'],
      answer: 'VOITURE',
    },
  ],
};
