'use strict';

// Banque de questions en dur pour le mode 2 équipes (à migrer vers MongoDB plus tard).
// Pour chronologie : `items` est l'ordre affiché à l'écran, `answer` le bon ordre.
// Pour lettres : `letters` est l'ordre affiché, `answer` le mot attendu.
// Pour visuelle : `imageUrl` (Unsplash ou autre URL). Pour audio : `youtubeUrl`.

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
      prompt: 'Quel monument est représenté ?',
      imageUrl: 'https://images.unsplash.com/photo-1502602898657-3e91760cbb34?auto=format&fit=crop&w=1200&q=80',
      answer: 'La tour Eiffel',
    },
    {
      id: 'visuelle-2',
      type: 'visuelle',
      prompt: 'Quel animal est représenté ?',
      imageUrl: 'https://images.unsplash.com/photo-1564349683136-77e08dba1ef7?auto=format&fit=crop&w=1200&q=80',
      answer: 'Le panda géant',
    },
    {
      id: 'visuelle-3',
      type: 'visuelle',
      prompt: 'Quel monument romain est représenté ?',
      imageUrl: 'https://images.unsplash.com/photo-1552832230-c0197dd311b5?auto=format&fit=crop&w=1200&q=80',
      answer: 'Le Colisée',
    },
    {
      id: 'visuelle-4',
      type: 'visuelle',
      prompt: 'Quel site archéologique est représenté ?',
      imageUrl: 'https://images.unsplash.com/photo-1526392060635-9d6019884377?auto=format&fit=crop&w=1200&q=80',
      answer: 'Le Machu Picchu',
    },
    {
      id: 'visuelle-5',
      type: 'visuelle',
      prompt: 'Quel animal au long cou est représenté ?',
      imageUrl: 'https://images.unsplash.com/photo-1534567153574-2b12153a87f0?auto=format&fit=crop&w=1200&q=80',
      answer: 'La girafe',
    },
  ],
  audio: [
    {
      id: 'audio-1',
      type: 'audio',
      prompt: 'Quelle est cette musique ?',
      youtubeUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      answer: 'Never Gonna Give You Up – Rick Astley',
    },
    {
      id: 'audio-2',
      type: 'audio',
      prompt: 'Quelle est cette musique ?',
      youtubeUrl: 'https://www.youtube.com/watch?v=fJ9rUzIMcZQ',
      answer: 'Bohemian Rhapsody – Queen',
    },
    {
      id: 'audio-3',
      type: 'audio',
      prompt: 'Quelle est cette musique ?',
      youtubeUrl: 'https://www.youtube.com/watch?v=Zi_XLOBDo_Y',
      answer: 'Billie Jean – Michael Jackson',
    },
    {
      id: 'audio-4',
      type: 'audio',
      prompt: 'Quelle est cette musique ?',
      youtubeUrl: 'https://www.youtube.com/watch?v=9bZkp7q19f0',
      answer: 'Gangnam Style – PSY',
    },
    {
      id: 'audio-5',
      type: 'audio',
      prompt: 'Quelle est cette musique ?',
      youtubeUrl: 'https://www.youtube.com/watch?v=kJQP7kiw5Fk',
      answer: 'Despacito – Luis Fonsi feat. Daddy Yankee',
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
