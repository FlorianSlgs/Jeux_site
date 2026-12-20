'use strict';

// Moteur de jeu pur : aucun accès réseau, base de données ou timer.
// L'état d'une room est modifié ici, app.js gère les timers et Socket.IO.

const SOLO_CONFIG = { questionTime: 10, revealTime: 5, winningScore: 5 };
const TEAM_LIMITS = {
  minRounds: 1,
  maxRounds: 5,
  minQuestions: 1,
  maxQuestions: 10,
  minQuestionTime: 5,
  maxQuestionTime: 60,
  roundIntroTime: 4,
  revealTime: 5,
  roundEndTime: 4,
};

const TEAM_IDS = ['A', 'B'];

function isTeamId(team) {
  return team === 'A' || team === 'B';
}

function normalizeTeamConfig(raw) {
  if (!raw || typeof raw !== 'object') return { error: 'Configuration de match invalide.' };
  const roundsInput = Array.isArray(raw.rounds) ? raw.rounds : [];
  if (roundsInput.length < TEAM_LIMITS.minRounds || roundsInput.length > TEAM_LIMITS.maxRounds) {
    return { error: `Le nombre de manches doit être compris entre ${TEAM_LIMITS.minRounds} et ${TEAM_LIMITS.maxRounds}.` };
  }

  const rounds = [];
  for (const entry of roundsInput) {
    const category = typeof entry?.category === 'string' ? entry.category.trim() : '';
    if (!category) return { error: 'Catégorie de manche invalide.' };
    const questionCount = Number(entry?.questionCount);
    if (!Number.isInteger(questionCount) || questionCount < TEAM_LIMITS.minQuestions || questionCount > TEAM_LIMITS.maxQuestions) {
      return { error: `Chaque manche doit contenir entre ${TEAM_LIMITS.minQuestions} et ${TEAM_LIMITS.maxQuestions} questions.` };
    }
    rounds.push({ category, questionCount });
  }

  const questionTime = raw.questionTime === undefined ? 15 : Number(raw.questionTime);
  if (!Number.isInteger(questionTime) || questionTime < TEAM_LIMITS.minQuestionTime || questionTime > TEAM_LIMITS.maxQuestionTime) {
    return { error: `Temps par question invalide (${TEAM_LIMITS.minQuestionTime} à ${TEAM_LIMITS.maxQuestionTime} s).` };
  }

  const names = raw.teamNames && typeof raw.teamNames === 'object' ? raw.teamNames : {};
  const nameA = typeof names.A === 'string' && names.A.trim() ? names.A.trim().slice(0, 24) : 'Équipe A';
  const nameB = typeof names.B === 'string' && names.B.trim() ? names.B.trim().slice(0, 24) : 'Équipe B';

  return {
    config: {
      rounds,
      questionTime,
      roundIntroTime: TEAM_LIMITS.roundIntroTime,
      revealTime: TEAM_LIMITS.revealTime,
      roundEndTime: TEAM_LIMITS.roundEndTime,
      teamNames: { A: nameA, B: nameB },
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
  };

  if (mode === 'team') {
    const normalized = normalizeTeamConfig(teamConfig);
    if (normalized.error) return { error: normalized.error };
    room.config = normalized.config;
    room.teams = TEAM_IDS.map(teamId => ({
      id: teamId,
      name: normalized.config.teamNames[teamId],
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

  const cleanName = typeof name === 'string' ? name.trim().slice(0, 24) : '';
  if (!cleanName) return { error: 'Pseudo invalide.' };
  if (room.players.some(player => player.name.toLowerCase() === cleanName.toLowerCase())) {
    return { error: 'Ce pseudo est déjà utilisé dans cette partie.' };
  }

  let cleanTeam = null;
  if (room.mode === 'team') {
    if (!isTeamId(team)) return { error: 'Veuillez choisir une équipe.' };
    cleanTeam = team;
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

function loadCurrentQuestion(room, now) {
  const round = room.rounds[room.roundIndex];
  const question = round.questions[room.questionIndex];
  room.currentQuestion = question;
  room.correctAnswer = question.correctAnswer;
  room.answers.clear();
  room.lastResults = null;
  room.phase = 'question';
  room.phaseEndsAt = now + room.config.questionTime * 1000;
}

function startMatch(room, roundsData = [], now = Date.now()) {
  if (room.phase !== 'lobby') return { error: 'La partie a déjà commencé.' };
  if (!room.players.length) return { error: 'Aucun joueur dans la partie.' };

  if (room.mode === 'team') {
    for (const teamId of TEAM_IDS) {
      if (!room.players.some(player => player.team === teamId)) {
        return { error: 'Chaque équipe doit avoir au moins un joueur.' };
      }
    }
    if (!Array.isArray(roundsData) || roundsData.length !== room.config.rounds.length) {
      return { error: 'Questions des manches incomplètes.' };
    }
  } else if (!Array.isArray(roundsData) || !roundsData[0]?.questions?.length) {
    return { error: 'Aucune question disponible.' };
  }

  room.rounds = roundsData.map(round => ({
    category: round.category,
    questions: (round.questions || []).map(normalizeQuestion),
  }));
  room.roundIndex = 0;
  room.questionIndex = -1;
  room.winner = null;
  room.lastResults = null;
  room.answers.clear();
  room.correctAnswer = null;
  room.currentQuestion = null;
  room.starting = false;

  if (room.mode === 'team') {
    room.phase = 'round_intro';
    room.phaseEndsAt = now + room.config.roundIntroTime * 1000;
  } else {
    room.questionIndex = 0;
    loadCurrentQuestion(room, now);
  }
  return { ok: true };
}

function beginQuestion(room, now = Date.now()) {
  if (room.mode !== 'team' || room.phase !== 'round_intro') {
    return { error: 'Phase invalide.' };
  }
  room.questionIndex = 0;
  loadCurrentQuestion(room, now);
  return { ok: true };
}

function submitAnswer(room, token, answerIndex) {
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
  if (room.phase !== 'question' || !room.currentQuestion) {
    return { error: 'Aucune question en cours.' };
  }

  room.lastResults = room.players.map(player => {
    const hasAnswered = room.answers.has(player.token);
    const answerIndex = hasAnswered ? room.answers.get(player.token) : null;
    const correct = hasAnswered && answerIndex === room.correctAnswer;
    if (hasAnswered) {
      const delta = correct ? 1 : -1;
      player.score += delta;
      if (room.mode === 'team') {
        const team = room.teams.find(entry => entry.id === player.team);
        if (team) team.score += delta;
      }
    }
    return { name: player.name, team: player.team, answerIndex, correct };
  });

  room.phase = 'reveal';
  room.phaseEndsAt = now + room.config.revealTime * 1000;
  return { ok: true };
}

function advanceFromReveal(room, now = Date.now()) {
  if (room.phase !== 'reveal') return { error: 'Phase invalide.' };

  if (room.mode === 'solo') {
    const winner = getSoloWinner(room);
    if (winner) {
      room.phase = 'ended';
      room.phaseEndsAt = null;
      room.winner = { type: 'player', name: winner.name };
      return { ok: true };
    }
    const round = room.rounds[room.roundIndex];
    room.questionIndex = (room.questionIndex + 1) % round.questions.length;
    loadCurrentQuestion(room, now);
    return { ok: true };
  }

  const round = room.rounds[room.roundIndex];
  if (room.questionIndex + 1 < round.questions.length) {
    room.questionIndex += 1;
    loadCurrentQuestion(room, now);
    return { ok: true };
  }

  room.phase = 'round_end';
  room.phaseEndsAt = now + room.config.roundEndTime * 1000;
  return { ok: true };
}

function advanceFromRoundEnd(room, now = Date.now()) {
  if (room.phase !== 'round_end') return { error: 'Phase invalide.' };

  if (room.roundIndex + 1 < room.rounds.length) {
    room.roundIndex += 1;
    room.questionIndex = -1;
    room.currentQuestion = null;
    room.correctAnswer = null;
    room.lastResults = null;
    room.phase = 'round_intro';
    room.phaseEndsAt = now + room.config.roundIntroTime * 1000;
    return { ok: true };
  }

  room.phase = 'ended';
  room.phaseEndsAt = null;
  const [teamA, teamB] = room.teams;
  if (teamA.score === teamB.score) {
    room.winner = { type: 'tie' };
  } else {
    const winningTeam = teamA.score > teamB.score ? teamA : teamB;
    room.winner = { type: 'team', teamId: winningTeam.id, name: winningTeam.name };
  }
  return { ok: true };
}

function getState(room, token, now = Date.now()) {
  const you = room.players.find(player => player.token === token);
  const round = room.rounds[room.roundIndex];
  const showQuestion = (room.phase === 'question' || room.phase === 'reveal') && room.currentQuestion;
  const showResults = room.phase === 'reveal' || room.phase === 'round_end';
  const remainingMs = room.phaseEndsAt ? Math.max(0, room.phaseEndsAt - now) : null;

  return {
    room: room.id,
    mode: room.mode,
    phase: room.phase,
    category: room.category,
    isHost: room.hostToken === token,
    remainingSeconds: remainingMs === null ? null : Math.ceil(remainingMs / 1000),
    config: room.mode === 'team'
      ? { rounds: room.config.rounds, questionTime: room.config.questionTime }
      : { winningScore: room.config.winningScore, questionTime: room.config.questionTime },
    roundIndex: room.roundIndex,
    totalRounds: room.mode === 'team' ? (room.rounds.length || room.config.rounds.length) : 1,
    roundCategory: room.mode === 'team'
      ? (room.rounds[room.roundIndex]?.category ?? room.config.rounds[room.roundIndex]?.category ?? null)
      : room.category,
    questionIndex: room.questionIndex,
    questionCount: round ? round.questions.length : (room.mode === 'team' ? room.config.rounds[room.roundIndex]?.questionCount ?? 0 : 0),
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
    teams: room.teams
      ? room.teams.map(team => ({
        id: team.id,
        name: team.name,
        score: team.score,
        players: room.players.filter(player => player.team === team.id).map(player => player.name),
      }))
      : null,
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
  TEAM_LIMITS,
  normalizeTeamConfig,
  normalizeQuestion,
  createRoom,
  addPlayer,
  disconnectPlayer,
  startMatch,
  beginQuestion,
  submitAnswer,
  closeQuestion,
  advanceFromReveal,
  advanceFromRoundEnd,
  getState,
};
