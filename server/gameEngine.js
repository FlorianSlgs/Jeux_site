'use strict';

// Moteur de jeu pur : aucun accès réseau, base de données ou timer.
// L'état d'une room est modifié ici, app.js gère les timers et Socket.IO.

const SOLO_CONFIG = { questionTime: 10, revealTime: 5, winningScore: 5 };
const SOLO_LIMITS = {
  minQuestionTime: 5,
  maxQuestionTime: 60,
};
const TEAM_POINT_TYPES = ['classique', 'visuelle', 'audio', 'qcm', 'chronologie', 'lettres'];
const TEAM_WINNING_SCORE = TEAM_POINT_TYPES.length;
const TEAM_IDS = ['A', 'B'];

function isTeamId(team) {
  return team === 'A' || team === 'B';
}

function otherTeamId(teamId) {
  return teamId === 'A' ? 'B' : 'A';
}

function normalizeTeamConfig(raw) {
  if (!raw || typeof raw !== 'object') return { error: 'Configuration de match invalide.' };
  const names = raw.teamNames && typeof raw.teamNames === 'object' ? raw.teamNames : {};
  const nameA = typeof names.A === 'string' && names.A.trim() ? names.A.trim().slice(0, 24) : 'Équipe A';
  const nameB = typeof names.B === 'string' && names.B.trim() ? names.B.trim().slice(0, 24) : 'Équipe B';

  return {
    config: {
      teamNames: { A: nameA, B: nameB },
      winningScore: TEAM_WINNING_SCORE,
    },
  };
}

function normalizeQuestion(raw) {
  const answers = Array.isArray(raw?.answers)
    ? raw.answers.map(answer => ({ text: String(answer?.text ?? ''), correct: Boolean(answer?.correct) }))
    : [];
  return {
    question: String(raw?.question ?? ''),
    answers,
    correctAnswer: answers.findIndex(answer => answer.correct),
  };
}

function intrusDocToClassicQuestion(raw) {
  if (typeof raw?.prompt !== 'string' || !raw.prompt.trim()) return null;
  if (!Array.isArray(raw?.options) || raw.options.length < 2) return null;
  const options = raw.options.map(option => String(option ?? '').trim());
  const answerIndex = raw?.answerIndex;
  if (options.some(option => !option) || !Number.isInteger(answerIndex) || answerIndex < 0 || answerIndex >= options.length) return null;
  return {
    _id: raw?._id,
    question: raw.prompt.trim(),
    answers: options.map((text, index) => ({ text, correct: index === answerIndex })),
  };
}

function publicQuestion(question) {
  if (!question) return null;
  const result = {
    id: question.id,
    type: question.type,
    prompt: question.prompt,
  };
  for (const field of ['options', 'visual', 'imageUrl', 'melody', 'audioUrl', 'youtubeUrl', 'letters', 'items']) {
    if (question[field] !== undefined) result[field] = question[field];
  }
  return result;
}

function questionAnswer(question) {
  if (!question) return '';
  if (question.type === 'qcm') return question.options?.[question.answerIndex] ?? '';
  if (question.type === 'chronologie') return (question.answer || []).join(' → ');
  return question.answer ?? '';
}

function pickQuestion(room, type) {
  const pool = room.questionBank?.[type];
  if (!Array.isArray(pool) || !pool.length) return null;
  const index = (room.questionCounters[type] || 0) % pool.length;
  room.questionCounters[type] = index + 1;
  return pool[index];
}

function pickDuelQuestion(room) {
  const type = TEAM_POINT_TYPES[room.duelCounter % TEAM_POINT_TYPES.length];
  room.duelCounter += 1;
  return pickQuestion(room, type);
}

function createRoom({ id, mode, hostToken, category, teamConfig } = {}) {
  if (mode !== 'solo' && mode !== 'team') return { error: 'Mode de jeu invalide.' };
  if (typeof id !== 'string' || !id) return { error: 'Numéro de session invalide.' };
  if (typeof hostToken !== 'string' || !hostToken) return { error: 'Jeton hôte invalide.' };

  const room = {
    id,
    mode,
    hostToken,
    phase: 'lobby',
    createdAt: Date.now(),
    phaseEndsAt: null,
    starting: false,
    players: [],
    category: null,
    config: { ...SOLO_CONFIG },
    teams: null,
    rounds: [],
    roundIndex: -1,
    questionIndex: -1,
    currentQuestion: null,
    correctAnswer: null,
    answers: new Map(),
    lastResults: null,
    winner: null,
    activeTeam: null,
    cycleStarter: 'A',
    turnPosition: 0,
    currentPointType: null,
    lastResult: null,
    duelWinner: null,
    duelPointType: null,
    questionCounters: {},
    duelCounter: 0,
    questionBank: null,
  };

  if (mode === 'team') {
    const normalized = normalizeTeamConfig(teamConfig);
    if (normalized.error) return { error: normalized.error };
    room.config = normalized.config;
    room.teams = TEAM_IDS.map(teamId => ({
      id: teamId,
      name: normalized.config.teamNames[teamId],
      points: [],
      score: 0,
    }));
  } else {
    const cleanCategory = typeof category === 'string' ? category.trim() : '';
    if (!cleanCategory) return { error: 'Catégorie invalide.' };
    room.category = cleanCategory;
  }

  return { room };
}

function addPlayer(room, { token, name, team } = {}) {
  if (typeof token !== 'string' || token.length < 8 || token.length > 64) {
    return { error: 'Jeton joueur invalide.' };
  }

  const existing = room.players.find(player => player.token === token);
  if (existing) {
    existing.connected = true;
    return { ok: true, player: existing, reconnected: true };
  }

  if (room.phase !== 'lobby') {
    return { error: 'Cette partie a déjà commencé. Veuillez choisir un autre numéro de session.' };
  }

  const rawName = typeof name === 'string' ? name.trim().slice(0, 24) : '';
  const cleanName = rawName || (room.mode === 'team' ? 'Animateur' : '');
  if (!cleanName) return { error: 'Pseudo invalide.' };
  if (room.players.some(player => player.name.toLowerCase() === cleanName.toLowerCase())) {
    return { error: 'Ce pseudo est déjà utilisé dans cette partie.' };
  }

  let cleanTeam = null;
  if (room.mode === 'team') {
    // Un seul téléphone contrôle la partie ; il ne représente aucune équipe.
    cleanTeam = isTeamId(team) ? team : null;
  }

  const player = {
    token,
    name: cleanName,
    team: cleanTeam,
    score: 0,
    connected: true,
    socketId: null,
  };
  room.players.push(player);
  return { ok: true, player, reconnected: false };
}

function disconnectPlayer(room, token) {
  const player = room.players.find(entry => entry.token === token);
  if (!player) return { removed: false, isEmpty: room.players.length === 0, hostChanged: false };

  player.connected = false;
  player.socketId = null;

  const removed = room.phase === 'lobby';
  if (removed) {
    room.players = room.players.filter(entry => entry.token !== token);
  }

  let hostChanged = false;
  if (room.hostToken === token) {
    const nextHost = room.players.find(entry => entry.connected);
    if (nextHost) {
      room.hostToken = nextHost.token;
      hostChanged = true;
    }
  }

  const isEmpty = room.players.length === 0 || room.players.every(entry => !entry.connected);
  return { removed, isEmpty, hostChanged };
}

function getSoloWinner(room) {
  const contenders = room.players.filter(player => player.score >= room.config.winningScore);
  if (!contenders.length) return null;
  return contenders.reduce((best, player) => (player.score > best.score ? player : best));
}

function loadSoloQuestion(room, now) {
  const round = room.rounds[room.roundIndex];
  const question = round.questions[room.questionIndex];
  room.currentQuestion = question;
  room.correctAnswer = question.correctAnswer;
  room.answers.clear();
  room.lastResults = null;
  room.phase = 'question';
  room.phaseEndsAt = now + room.config.questionTime * 1000;
}

function getTeam(room, teamId) {
  return room.teams?.find(team => team.id === teamId) || null;
}

function hasTeamPoint(team, pointType) {
  return Boolean(team?.points.includes(pointType));
}

function awardTeamPoint(room, teamId, pointType) {
  const team = getTeam(room, teamId);
  if (!team || hasTeamPoint(team, pointType)) return false;
  team.points.push(pointType);
  team.score = team.points.length;
  return true;
}

function getTeamWinner(room, teamId) {
  const team = getTeam(room, teamId);
  if (!team || team.points.length < TEAM_WINNING_SCORE) return null;
  return { type: 'team', teamId: team.id, name: team.name };
}

function startTeamMatch(room, questionBank = null) {
  room.questionBank = questionBank && typeof questionBank === 'object' ? questionBank : null;
  room.teams = room.teams.map(team => ({ ...team, points: [], score: 0 }));
  room.cycleStarter = 'A';
  room.activeTeam = 'A';
  room.turnPosition = 0;
  room.currentPointType = null;
  room.lastResult = null;
  room.duelWinner = null;
  room.duelPointType = null;
  room.questionCounters = {};
  room.duelCounter = 0;
  room.currentQuestion = null;
  room.correctAnswer = null;
  room.lastResults = null;
  room.answers.clear();
  room.winner = null;
  room.phase = 'choose';
  room.phaseEndsAt = null;
}

function startMatch(room, roundsData = [], now = Date.now()) {
  if (room.phase !== 'lobby') return { error: 'La partie a déjà commencé.' };
  if (!room.players.length) return { error: 'Aucun joueur dans la partie.' };

  if (room.mode === 'team') {
    const questionBank = roundsData && !Array.isArray(roundsData) ? roundsData.questionBank : null;
    startTeamMatch(room, questionBank);
    return { ok: true };
  }

  if (!Array.isArray(roundsData) || !roundsData[0]?.questions?.length) {
    return { error: 'Aucune question disponible.' };
  }

  room.rounds = roundsData.map(round => ({
    category: round.category,
    questions: (round.questions || []).map(normalizeQuestion),
  }));
  room.roundIndex = 0;
  room.questionIndex = 0;
  room.winner = null;
  room.lastResults = null;
  room.answers.clear();
  room.correctAnswer = null;
  room.currentQuestion = null;
  room.starting = false;
  loadSoloQuestion(room, now);
  return { ok: true };
}

// --- Mode 2 équipes : écran + téléphone animateur, sans timer ---

function chooseQuestionType(room, type) {
  if (room.mode !== 'team' || room.phase !== 'choose') return { error: 'Phase invalide.' };
  if (!TEAM_POINT_TYPES.includes(type)) return { error: 'Type de question invalide.' };
  const team = getTeam(room, room.activeTeam);
  if (!team) return { error: 'Équipe active introuvable.' };
  if (hasTeamPoint(team, type)) {
    return { error: 'Cette équipe possède déjà ce point.' };
  }
  const pool = room.questionBank?.[type];
  if (!Array.isArray(pool) || !pool.length) {
    return { error: 'Aucune question disponible pour ce type.' };
  }

  room.currentPointType = type;
  room.currentQuestion = pickQuestion(room, type);
  room.lastResult = null;
  room.phase = 'question';
  return { ok: true };
}

function revealQuestion(room) {
  if (room.mode !== 'team' || room.phase !== 'question' || !room.currentQuestion) {
    return { error: 'Aucune question en cours.' };
  }
  room.phase = 'reveal';
  return { ok: true };
}

function validateAnswer(room, correct) {
  if (room.mode !== 'team' || room.phase !== 'reveal' || !room.currentQuestion) {
    return { error: 'Aucune question en cours.' };
  }
  if (typeof correct !== 'boolean') return { error: 'Validation invalide.' };

  let pointAwarded = false;
  if (correct) {
    pointAwarded = awardTeamPoint(room, room.activeTeam, room.currentPointType);
  }
  room.lastResult = {
    kind: 'turn',
    teamId: room.activeTeam,
    pointType: room.currentPointType,
    correct,
    pointAwarded,
    answer: questionAnswer(room.currentQuestion),
  };
  room.phase = 'result';
  return { ok: true, pointAwarded };
}

function startDuel(room) {
  room.activeTeam = null;
  room.currentPointType = null;
  room.duelWinner = null;
  room.duelPointType = null;
  room.lastResult = null;
  room.currentQuestion = pickDuelQuestion(room);
  room.phase = 'duel';
}

function advanceFromResult(room) {
  if (room.mode !== 'team' || room.phase !== 'result') return { error: 'Phase invalide.' };

  const winner = getTeamWinner(room, room.activeTeam);
  if (winner) {
    room.phase = 'ended';
    room.phaseEndsAt = null;
    room.winner = winner;
    return { ok: true };
  }

  if (room.turnPosition === 0) {
    room.activeTeam = otherTeamId(room.cycleStarter);
    room.turnPosition = 1;
    room.currentQuestion = null;
    room.currentPointType = null;
    room.lastResult = null;
    room.phase = 'choose';
    return { ok: true };
  }

  room.activeTeam = null;
  room.currentQuestion = null;
  room.currentPointType = null;
  room.duelWinner = null;
  room.duelPointType = null;
  room.lastResult = null;
  room.phase = 'duel_intro';
  return { ok: true };
}

function beginDuel(room) {
  if (room.mode !== 'team' || room.phase !== 'duel_intro') {
    return { error: 'Phase invalide.' };
  }
  startDuel(room);
  return { ok: true };
}

function revealDuel(room) {
  if (room.mode !== 'team' || room.phase !== 'duel') return { error: 'Phase invalide.' };
  room.phase = 'duel_reveal';
  return { ok: true };
}

function relaunchDuel(room) {
  if (room.mode !== 'team' || !['duel', 'duel_reveal', 'duel_point'].includes(room.phase)) {
    return { error: 'Phase invalide.' };
  }
  room.duelWinner = null;
  room.duelPointType = null;
  room.lastResult = null;
  room.currentQuestion = pickDuelQuestion(room);
  room.phase = 'duel';
  return { ok: true };
}

function chooseDuelWinner(room, teamId) {
  if (room.mode !== 'team' || (room.phase !== 'duel' && room.phase !== 'duel_reveal')) {
    return { error: 'Phase invalide.' };
  }
  if (!isTeamId(teamId)) return { error: 'Équipe invalide.' };
  room.duelWinner = teamId;
  room.phase = 'duel_point';
  return { ok: true };
}

function awardDuelPoint(room, pointType) {
  if (room.mode !== 'team' || room.phase !== 'duel_point' || !room.duelWinner) {
    return { error: 'Phase invalide.' };
  }
  if (!TEAM_POINT_TYPES.includes(pointType)) return { error: 'Type de point invalide.' };
  const team = getTeam(room, room.duelWinner);
  if (!team) return { error: 'Équipe introuvable.' };
  if (hasTeamPoint(team, pointType)) {
    return { error: 'Cette équipe possède déjà ce point.' };
  }

  awardTeamPoint(room, room.duelWinner, pointType);
  room.duelPointType = pointType;
  room.lastResult = {
    kind: 'duel',
    teamId: room.duelWinner,
    pointType,
    correct: true,
    pointAwarded: true,
    answer: questionAnswer(room.currentQuestion),
  };
  room.phase = 'duel_result';
  return { ok: true };
}

function advanceFromDuel(room) {
  if (room.mode !== 'team' || room.phase !== 'duel_result') return { error: 'Phase invalide.' };

  const winner = getTeamWinner(room, room.duelWinner);
  if (winner) {
    room.phase = 'ended';
    room.phaseEndsAt = null;
    room.winner = winner;
    return { ok: true };
  }

  room.cycleStarter = otherTeamId(room.cycleStarter);
  room.activeTeam = room.cycleStarter;
  room.turnPosition = 0;
  room.currentQuestion = null;
  room.currentPointType = null;
  room.duelWinner = null;
  room.duelPointType = null;
  room.lastResult = null;
  room.phase = 'choose';
  return { ok: true };
}

// --- Partie solo (inchangée) ---

function beginQuestion(room, now = Date.now()) {
  if (room.mode !== 'solo' || room.phase !== 'round_intro') {
    return { error: 'Phase invalide.' };
  }
  room.questionIndex = 0;
  loadSoloQuestion(room, now);
  return { ok: true };
}

function submitAnswer(room, token, answerIndex) {
  if (room.mode !== 'solo') return { error: 'Action réservée au mode solo.' };
  if (room.phase !== 'question' || !room.currentQuestion) {
    return { error: 'Aucune question en cours.' };
  }
  const player = room.players.find(entry => entry.token === token);
  if (!player) return { error: 'Joueur inconnu.' };
  if (room.answers.has(token)) return { ok: true, duplicate: true, allAnswered: false };
  if (!Number.isInteger(answerIndex) || answerIndex < 0 || answerIndex >= room.currentQuestion.answers.length) {
    return { error: 'Réponse invalide.' };
  }

  room.answers.set(token, answerIndex);
  const activePlayers = room.players.filter(entry => entry.connected);
  const allAnswered = activePlayers.length > 0 && activePlayers.every(entry => room.answers.has(entry.token));
  return { ok: true, duplicate: false, allAnswered };
}

function closeQuestion(room, now = Date.now()) {
  if (room.mode !== 'solo' || room.phase !== 'question' || !room.currentQuestion) {
    return { error: 'Aucune question en cours.' };
  }

  room.lastResults = room.players.map(player => {
    const hasAnswered = room.answers.has(player.token);
    const answerIndex = hasAnswered ? room.answers.get(player.token) : null;
    const correct = hasAnswered && answerIndex === room.correctAnswer;
    if (hasAnswered) {
      const delta = correct ? 1 : -1;
      player.score += delta;
    }
    return { name: player.name, team: player.team, answerIndex, correct };
  });

  room.phase = 'reveal';
  room.phaseEndsAt = now + room.config.revealTime * 1000;
  return { ok: true };
}

function advanceFromReveal(room, now = Date.now()) {
  if (room.mode !== 'solo' || room.phase !== 'reveal') return { error: 'Phase invalide.' };

  const winner = getSoloWinner(room);
  if (winner) {
    room.phase = 'ended';
    room.phaseEndsAt = null;
    room.winner = { type: 'player', name: winner.name };
    return { ok: true };
  }
  const round = room.rounds[room.roundIndex];
  room.questionIndex = (room.questionIndex + 1) % round.questions.length;
  loadSoloQuestion(room, now);
  return { ok: true };
}

function getState(room, token, now = Date.now()) {
  const you = token ? room.players.find(player => player.token === token) : null;
  const remainingMs = room.phaseEndsAt ? Math.max(0, room.phaseEndsAt - now) : null;

  if (room.mode === 'team') {
    const isHost = room.hostToken === token;
    const showQuestion = ['question', 'reveal', 'result', 'duel', 'duel_reveal', 'duel_point', 'duel_result']
      .includes(room.phase) && room.currentQuestion;
    // La réponse n'est jamais envoyée au téléphone : elle s'affiche sur le grand écran.
    const revealAnswer = token === null
      && ['reveal', 'result', 'duel_reveal', 'duel_result'].includes(room.phase);

    return {
      room: room.id,
      mode: room.mode,
      phase: room.phase,
      isHost,
      remainingSeconds: null,
      config: room.config,
      question: showQuestion ? publicQuestion(room.currentQuestion) : null,
      answer: showQuestion && revealAnswer ? questionAnswer(room.currentQuestion) : null,
      activeTeam: room.activeTeam,
      cycleStarter: room.cycleStarter,
      currentPointType: room.currentPointType,
      duelWinner: room.duelWinner,
      duelPointType: room.duelPointType,
      lastResult: room.lastResult,
      pointTypes: TEAM_POINT_TYPES,
      winningScore: TEAM_WINNING_SCORE,
      teams: room.teams.map(team => ({
        id: team.id,
        name: team.name,
        points: [...team.points],
        score: team.score,
      })),
      you: you ? { name: you.name, team: you.team } : null,
      winner: room.winner,
    };
  }

  const round = room.rounds[room.roundIndex];
  const showQuestion = (room.phase === 'question' || room.phase === 'reveal') && room.currentQuestion;
  const showResults = room.phase === 'reveal' || room.phase === 'round_end';

  return {
    room: room.id,
    mode: room.mode,
    phase: room.phase,
    category: room.category,
    isHost: room.hostToken === token,
    remainingSeconds: remainingMs === null ? null : Math.ceil(remainingMs / 1000),
    config: { winningScore: room.config.winningScore, questionTime: room.config.questionTime },
    roundIndex: room.roundIndex,
    totalRounds: 1,
    roundCategory: room.category,
    questionIndex: room.questionIndex,
    questionCount: round ? round.questions.length : 0,
    question: showQuestion
      ? { text: room.currentQuestion.question, answers: room.currentQuestion.answers.map(answer => answer.text) }
      : null,
    // La bonne réponse n'est jamais exposée avant la révélation.
    correctAnswer: room.phase === 'reveal' || room.phase === 'round_end' ? room.correctAnswer : null,
    results: showResults ? room.lastResults : null,
    players: room.players.map(player => ({
      name: player.name,
      team: player.team,
      score: player.score,
      connected: player.connected,
    })),
    you: you
      ? {
        name: you.name,
        team: you.team,
        answered: room.phase === 'question' && room.answers.has(token),
        selectedAnswer: room.answers.has(token) ? room.answers.get(token) : null,
      }
      : null,
    winner: room.winner,
  };
}

module.exports = {
  SOLO_CONFIG,
  SOLO_LIMITS,
  TEAM_LIMITS: { winningScore: TEAM_WINNING_SCORE },
  TEAM_POINT_TYPES,
  TEAM_WINNING_SCORE,
  normalizeTeamConfig,
  normalizeQuestion,
  intrusDocToClassicQuestion,
  createRoom,
  addPlayer,
  disconnectPlayer,
  startMatch,
  chooseQuestionType,
  revealQuestion,
  validateAnswer,
  advanceFromResult,
  beginDuel,
  revealDuel,
  relaunchDuel,
  chooseDuelWinner,
  awardDuelPoint,
  advanceFromDuel,
  beginQuestion,
  submitAnswer,
  closeQuestion,
  advanceFromReveal,
  getState,
};
