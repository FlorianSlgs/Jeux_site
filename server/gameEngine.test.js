'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const engine = require('./gameEngine');

function makeQuestion(text, correctIndex = 0) {
  return engine.normalizeQuestion({
    question: text,
    answers: [
      { text: 'Bonne', correct: correctIndex === 0 },
      { text: 'Mauvaise', correct: correctIndex === 1 },
    ],
  });
}

function join(room, token, name, team) {
  const result = engine.addPlayer(room, { token, name, team });
  assert.equal(result.error, undefined, result.error);
  return result.player;
}

const TEST_TEAM_BANK = {
  classique: [{ id: 't-classique', type: 'classique', prompt: "Quelle est la capitale de l'Australie ?", answer: 'Canberra' }],
  visuelle: [{ id: 't-visuelle', type: 'visuelle', prompt: 'Quel animal ?', visual: '🦒', answer: 'Une girafe' }],
  audio: [{ id: 't-audio', type: 'audio', prompt: 'Quel air ?', melody: 'C4 D4', answer: 'Frère Jacques' }],
  qcm: [{ id: 't-qcm', type: 'qcm', prompt: 'Quelle planète ?', options: ['Vénus', 'Mercure', 'Mars', 'Terre'], answerIndex: 1 }],
  chronologie: [{ id: 't-chrono', type: 'chronologie', prompt: 'Ordre ?', items: ['A', 'B'], answer: ['B', 'A'] }],
  lettres: [{ id: 't-lettres', type: 'lettres', prompt: 'Quel mot ?', letters: ['T', 'A', 'C', 'H', 'A', 'T'], answer: 'CHAT' }],
};

function makeTeamGame(id = 'MATCH1', teamNames = { A: 'Rouges', B: 'Bleus' }) {
  const hostToken = 'host-token-123';
  const created = engine.createRoom({ id, mode: 'team', hostToken, teamConfig: { teamNames } });
  assert.equal(created.error, undefined, created.error);
  const room = created.room;
  join(room, hostToken, undefined, undefined);
  assert.equal(engine.startMatch(room, { questionBank: TEST_TEAM_BANK }).ok, true);
  return { room, hostToken };
}

function playPoint(room, type, correct = true) {
  assert.equal(room.phase, 'choose');
  assert.equal(engine.chooseQuestionType(room, type).ok, true);
  assert.equal(room.phase, 'question');
  assert.equal(engine.revealQuestion(room).ok, true);
  assert.equal(room.phase, 'reveal');
  assert.equal(engine.validateAnswer(room, correct).ok, true);
  assert.equal(room.phase, 'result');
  assert.equal(engine.advanceFromResult(room).ok, true);
}

test('normalizeQuestion calcule la bonne réponse', () => {
  const question = makeQuestion('Q', 1);
  assert.equal(question.correctAnswer, 1);
  assert.equal(question.answers[1].correct, true);
});

test('intrusDocToClassicQuestion convert et valide les documents intrus', () => {
  const doc = engine.intrusDocToClassicQuestion({
    _id: 'intrus-1',
    prompt: 'Quel élément est l’intrus ?',
    options: ['pomme', 'poire', 'carotte'],
    answerIndex: 2,
  });
  assert.equal(doc._id, 'intrus-1');
  assert.equal(doc.question, 'Quel élément est l’intrus ?');
  assert.deepEqual(doc.answers, [
    { text: 'pomme', correct: false },
    { text: 'poire', correct: false },
    { text: 'carotte', correct: true },
  ]);
  assert.equal(engine.normalizeQuestion(doc).correctAnswer, 2);

  assert.equal(engine.intrusDocToClassicQuestion({ prompt: 'Q', options: ['A'], answerIndex: 0 }), null);
  assert.equal(engine.intrusDocToClassicQuestion({ prompt: 'Q', options: ['A', 'B'], answerIndex: 2 }), null);
  assert.equal(engine.intrusDocToClassicQuestion({ prompt: 'Q', options: ['A', ''], answerIndex: 0 }), null);
  assert.equal(engine.intrusDocToClassicQuestion({ prompt: '', options: ['A', 'B'], answerIndex: 0 }), null);
});

test('partie solo : scoring, révélation progressive, victoire à 5 points', () => {
  const hostToken = 'host-token-123';
  const guestToken = 'guest-token-123';
  const { room, error } = engine.createRoom({ id: '1234', mode: 'solo', hostToken, category: 'Sciences' });
  assert.equal(error, undefined);

  join(room, hostToken, 'Alice');
  join(room, guestToken, 'Bob');
  assert.match(engine.addPlayer(room, { token: 'other-token-12', name: 'alice' }).error, /déjà utilisé/);

  const questions = Array.from({ length: 5 }, (_, i) => makeQuestion(`Q${i}`));
  assert.equal(engine.startMatch(room, [{ category: 'Sciences', questions }]).ok, true);
  assert.equal(room.phase, 'question');

  // La bonne réponse et les réponses des autres ne fuitent pas pendant la question.
  let state = engine.getState(room, hostToken);
  assert.equal(state.correctAnswer, null);
  assert.equal(state.question.text, 'Q0');
  assert.deepEqual(state.question.answers, ['Bonne', 'Mauvaise']);

  assert.equal(engine.submitAnswer(room, hostToken, 0).allAnswered, false);
  assert.equal(engine.submitAnswer(room, hostToken, 0).duplicate, true);
  assert.equal(engine.submitAnswer(room, guestToken, 1).allAnswered, true);
  assert.equal(engine.closeQuestion(room).ok, true);

  state = engine.getState(room, hostToken);
  assert.equal(state.phase, 'reveal');
  assert.equal(state.correctAnswer, 0);
  assert.equal(state.you.selectedAnswer, 0);
  assert.equal(state.players.find(p => p.name === 'Alice').score, 1);
  assert.equal(state.players.find(p => p.name === 'Bob').score, -1);
  assert.equal(state.results.find(r => r.name === 'Bob').correct, false);

  for (let i = 1; i < 5; i += 1) {
    engine.advanceFromReveal(room);
    assert.equal(room.phase, 'question');
    engine.submitAnswer(room, hostToken, 0);
    engine.submitAnswer(room, guestToken, 0);
    engine.closeQuestion(room);
  }
  engine.advanceFromReveal(room);
  assert.equal(room.phase, 'ended');
  assert.deepEqual(room.winner, { type: 'player', name: 'Alice' });
});

test('mode 2 équipes : alternance, types de points, duel et victoire à 6 points', () => {
  const { room, hostToken } = makeTeamGame();
  assert.equal(room.phase, 'choose');
  assert.equal(room.activeTeam, 'A');
  assert.equal(room.teams.find(t => t.id === 'A').points.length, 0);
  assert.equal(engine.getState(room, null).question, null);

  // Équipe A choisit une question classique.
  assert.equal(engine.chooseQuestionType(room, 'classique').ok, true);
  assert.equal(room.phase, 'question');
  const questionId = room.currentQuestion.id;
  // La réponse n'est jamais envoyée au téléphone, ni à l'écran avant révélation.
  assert.equal(engine.getState(room, null).answer, null);
  assert.equal(engine.getState(room, hostToken).answer, null);
  // Validation impossible avant la révélation.
  assert.equal(engine.validateAnswer(room, true).error !== undefined, true);

  // Le téléphone annonce que la question est répondue : la réponse s'affiche sur l'écran.
  assert.equal(engine.revealQuestion(room).ok, true);
  assert.equal(room.phase, 'reveal');
  assert.equal(engine.getState(room, null).answer, 'Canberra');
  assert.equal(engine.getState(room, hostToken).answer, null);

  // Mauvaise réponse : aucun point, on passe à l'équipe B.
  engine.validateAnswer(room, false);
  let state = engine.getState(room, null);
  assert.equal(state.phase, 'result');
  assert.equal(state.answer, 'Canberra');
  assert.equal(state.lastResult.pointAwarded, false);
  assert.equal(engine.getState(room, hostToken).answer, null);
  assert.equal(state.teams.find(t => t.id === 'A').score, 0);

  engine.advanceFromResult(room);
  assert.equal(room.phase, 'choose');
  assert.equal(room.activeTeam, 'B');
  assert.equal(room.turnPosition, 1);

  // Équipe B gagne le point classique.
  assert.equal(engine.chooseQuestionType(room, 'classique').ok, true);
  assert.equal(engine.revealQuestion(room).ok, true);
  engine.validateAnswer(room, true);
  assert.equal(room.teams.find(t => t.id === 'B').points.includes('classique'), true);
  engine.advanceFromResult(room);

  // Après les deux équipes : écran d'annonce du duel, lancé depuis le téléphone.
  assert.equal(room.phase, 'duel_intro');
  assert.equal(room.activeTeam, null);
  assert.equal(room.currentQuestion, null);
  assert.equal(engine.beginDuel(room).ok, true);
  assert.equal(room.phase, 'duel');
  assert.ok(room.currentQuestion);
  assert.equal(engine.getState(room, null).answer, null);
  assert.equal(engine.getState(room, hostToken).answer, null);

  // Égalité : le téléphone relance un nouveau duel.
  const firstDuelId = room.currentQuestion.id;
  assert.equal(engine.revealDuel(room).ok, true);
  assert.equal(room.phase, 'duel_reveal');
  assert.ok(engine.getState(room, null).answer);
  assert.equal(engine.getState(room, hostToken).answer, null);
  assert.equal(engine.relaunchDuel(room).ok, true);
  assert.notEqual(room.currentQuestion.id, firstDuelId);
  assert.equal(room.phase, 'duel');
  assert.equal(engine.revealDuel(room).ok, true);

  // Le gagnant du duel choisit son point parmi ceux qu'il n'a pas.
  assert.equal(engine.chooseDuelWinner(room, 'A').ok, true);
  assert.equal(room.phase, 'duel_point');
  assert.equal(engine.awardDuelPoint(room, 'classique').ok, true);
  assert.equal(room.teams.find(t => t.id === 'A').points.includes('classique'), true);
  assert.equal(engine.awardDuelPoint(room, 'audio').error !== undefined, true); // plus en phase duel_point
  assert.equal(room.phase, 'duel_result');
  engine.advanceFromDuel(room);

  // Le starter alterne au cycle suivant.
  assert.equal(room.phase, 'choose');
  assert.equal(room.activeTeam, 'B');
  assert.equal(room.cycleStarter, 'B');

  // On complète les points de A pour vérifier la victoire à 6.
  assert.equal(engine.TEAM_WINNING_SCORE, 6);
  assert.ok(questionId);
  let guard = 0;
  while (room.phase !== 'ended' && guard < 50) {
    guard += 1;
    if (room.phase === 'choose') {
      const team = room.teams.find(item => item.id === room.activeTeam);
      const type = engine.TEAM_POINT_TYPES.find(t => !team.points.includes(t));
      assert.equal(engine.chooseQuestionType(room, type).ok, true);
      assert.equal(engine.revealQuestion(room).ok, true);
      assert.equal(engine.validateAnswer(room, room.activeTeam === 'A').ok, true);
      assert.equal(engine.advanceFromResult(room).ok, true);
    } else if (room.phase === 'duel_intro') {
      assert.equal(engine.beginDuel(room).ok, true);
      assert.equal(room.phase, 'duel');
    } else if (room.phase === 'duel') {
      assert.equal(engine.revealDuel(room).ok, true);
      assert.equal(engine.chooseDuelWinner(room, 'A').ok, true);
    } else if (room.phase === 'duel_point') {
      const teamA = room.teams.find(t => t.id === 'A');
      const type = engine.TEAM_POINT_TYPES.find(t => !teamA.points.includes(t));
      assert.equal(engine.awardDuelPoint(room, type).ok, true);
      assert.equal(engine.advanceFromDuel(room).ok, true);
    } else {
      assert.fail(`Phase inattendue : ${room.phase}`);
    }
  }
  assert.equal(room.phase, 'ended');
  assert.equal(room.teams.find(t => t.id === 'A').points.length, 6);
  assert.deepEqual(room.winner, { type: 'team', teamId: 'A', name: 'Rouges' });
});

test('mode 2 équipes : un point par type, pas de doublon', () => {
  const { room } = makeTeamGame('NODUP', { A: 'Les Rouges', B: 'Les Bleus' });
  // On donne classique à A via un tour, puis on vérifie qu'elle ne peut pas le rechoisir.
  engine.chooseQuestionType(room, 'classique');
  engine.revealQuestion(room);
  engine.validateAnswer(room, true);
  engine.advanceFromResult(room);
  engine.chooseQuestionType(room, 'audio');
  engine.revealQuestion(room);
  engine.validateAnswer(room, false);
  engine.advanceFromResult(room);
  assert.equal(room.phase, 'duel_intro');
  assert.equal(engine.beginDuel(room).ok, true);
  assert.equal(room.phase, 'duel');
  engine.chooseDuelWinner(room, 'A');
  assert.match(engine.awardDuelPoint(room, 'classique').error, /déjà/);

  // Au cycle suivant A commence : classique est grisé / refusé.
  engine.awardDuelPoint(room, 'visuelle');
  engine.advanceFromDuel(room);
  assert.equal(room.activeTeam, 'B');
  engine.chooseQuestionType(room, 'qcm');
  engine.revealQuestion(room);
  engine.validateAnswer(room, false);
  engine.advanceFromResult(room);
  assert.equal(room.activeTeam, 'A');
  assert.match(engine.chooseQuestionType(room, 'classique').error, /déjà/);
  assert.match(engine.chooseQuestionType(room, 'inconnu').error, /invalide/);
});

test('déconnexion, transfert d\'hôte et reconnexion par jeton (solo)', () => {
  const hostToken = 'host-token-123';
  const guestToken = 'guest-token-123';
  const lobby = engine.createRoom({ id: 'LOBBY', mode: 'solo', hostToken, category: 'Sport' }).room;
  join(lobby, hostToken, 'Alice');
  join(lobby, guestToken, 'Bob');
  const lobbyLeave = engine.disconnectPlayer(lobby, hostToken);
  assert.equal(lobbyLeave.removed, true);
  assert.equal(lobbyLeave.hostChanged, true);
  assert.equal(lobby.hostToken, guestToken);

  const game = engine.createRoom({ id: 'GAME', mode: 'solo', hostToken, category: 'Sport' }).room;
  join(game, hostToken, 'Alice');
  join(game, guestToken, 'Bob');
  engine.startMatch(game, [{ category: 'Sport', questions: [makeQuestion('S')] }]);
  engine.submitAnswer(game, hostToken, 0);

  const gameLeave = engine.disconnectPlayer(game, hostToken);
  assert.equal(gameLeave.removed, false);
  assert.equal(gameLeave.isEmpty, false);
  assert.equal(game.hostToken, guestToken);
  assert.equal(game.players.find(p => p.token === hostToken).connected, false);

  const reconnect = engine.addPlayer(game, { token: hostToken, name: 'Autre pseudo' });
  assert.equal(reconnect.reconnected, true);
  assert.equal(reconnect.player.name, 'Alice');
  assert.equal(reconnect.player.connected, true);

  // La reconnexion ne permet pas de répondre une deuxième fois.
  assert.equal(engine.submitAnswer(game, hostToken, 0).duplicate, true);

  engine.disconnectPlayer(game, hostToken);
  const lastLeave = engine.disconnectPlayer(game, guestToken);
  assert.equal(lastLeave.isEmpty, true);
});

test('mode 2 équipes : utilise la banque de questions fournie', () => {
  const hostToken = 'host-token-123';
  const { room } = engine.createRoom({
    id: 'BANK',
    mode: 'team',
    hostToken,
    teamConfig: { teamNames: { A: 'Rouges', B: 'Bleus' } },
  });
  join(room, hostToken, undefined, undefined);
  const questionBank = {
    classique: [{ id: 'db-1', type: 'classique', prompt: 'Question MongoDB', answer: 'Réponse MongoDB' }],
    qcm: [{ id: 'db-2', type: 'qcm', prompt: 'QCM MongoDB', options: ['A', 'B'], answerIndex: 1 }],
  };
  assert.equal(engine.startMatch(room, { questionBank }).ok, true);
  assert.equal(engine.chooseQuestionType(room, 'classique').ok, true);
  assert.equal(room.currentQuestion.prompt, 'Question MongoDB');
  assert.equal(engine.getState(room, null).answer, null);
  engine.revealQuestion(room);
  assert.equal(engine.getState(room, null).answer, 'Réponse MongoDB');
  engine.validateAnswer(room, true);
  engine.advanceFromResult(room);
  assert.equal(engine.chooseQuestionType(room, 'qcm').ok, true);
  assert.equal(room.currentQuestion.prompt, 'QCM MongoDB');
  engine.revealQuestion(room);
  assert.equal(engine.getState(room, null).answer, 'B');
});

test('mode 2 équipes : un seul téléphone animateur, pas besoin de joueurs dans les équipes', () => {
  const hostToken = 'host-token-123';
  const { room } = engine.createRoom({
    id: 'SOLO_PHONE',
    mode: 'team',
    hostToken,
    teamConfig: { teamNames: { A: 'Équipe Une', B: 'Équipe Deux' } },
  });
  join(room, hostToken, undefined, undefined);
  assert.equal(room.players.length, 1);
  assert.equal(room.players[0].team, null);
  assert.equal(engine.startMatch(room, { questionBank: TEST_TEAM_BANK }).ok, true);
  assert.equal(room.phase, 'choose');
  // Sans questions chargées depuis la base, impossible de choisir un type.
  const emptyRoom = engine.createRoom({
    id: 'EMPTY_BANK',
    mode: 'team',
    hostToken,
    teamConfig: { teamNames: { A: 'A', B: 'B' } },
  }).room;
  join(emptyRoom, hostToken, undefined, undefined);
  engine.startMatch(emptyRoom, { questionBank: {} });
  assert.match(engine.chooseQuestionType(emptyRoom, 'classique').error, /Aucune question/);
});

test('validation de la configuration des équipes', () => {
  assert.ok(engine.normalizeTeamConfig(null).error);
  const valid = engine.normalizeTeamConfig({ teamNames: { A: '  Les Rouges  ', B: '' } });
  assert.equal(valid.error, undefined);
  assert.equal(valid.config.teamNames.A, 'Les Rouges');
  assert.equal(valid.config.teamNames.B, 'Équipe B');
  assert.equal(valid.config.winningScore, 6);
  const defaults = engine.normalizeTeamConfig({});
  assert.equal(defaults.config.teamNames.A, 'Équipe A');
  assert.equal(defaults.config.teamNames.B, 'Équipe B');
});
