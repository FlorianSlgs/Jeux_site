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

test('normalizeQuestion calcule la bonne réponse', () => {
  const question = makeQuestion('Q', 1);
  assert.equal(question.correctAnswer, 1);
  assert.equal(question.answers[1].correct, true);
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

test('match 2 équipes : manches, scores agrégés, révélation et vainqueur', () => {
  const hostToken = 'host-token-123';
  const mateToken = 'mate-token-123';
  const rivalToken = 'rival-token-123';
  const teamConfig = {
    rounds: [
      { category: 'Sciences', questionCount: 2 },
      { category: 'Histoire', questionCount: 1 },
    ],
    teamNames: { A: 'Rouges', B: 'Bleus' },
    questionTime: 15,
  };

  const { room, error } = engine.createRoom({ id: 'MATCH1', mode: 'team', hostToken, teamConfig });
  assert.equal(error, undefined);
  assert.equal(engine.createRoom({ id: 'X', mode: 'team', hostToken, teamConfig: { rounds: [] } }).error !== undefined, true);

  join(room, hostToken, 'Alice', 'A');
  join(room, mateToken, 'Alex', 'A');
  assert.match(engine.addPlayer(room, { token: 'not-team-token', name: 'Sans équipe' }).error, /équipe/);
  join(room, rivalToken, 'Bob', 'B');

  const rounds = [
    { category: 'Sciences', questions: [makeQuestion('S1'), makeQuestion('S2')] },
    { category: 'Histoire', questions: [makeQuestion('H1')] },
  ];
  assert.equal(engine.startMatch(room, rounds).ok, true);
  assert.equal(room.phase, 'round_intro');
  assert.equal(engine.getState(room, hostToken).question, null);

  assert.equal(engine.beginQuestion(room).ok, true);
  assert.equal(room.phase, 'question');
  assert.equal(engine.getState(room, hostToken).correctAnswer, null);

  engine.submitAnswer(room, hostToken, 0); // +1 pour A
  engine.submitAnswer(room, mateToken, 1); // -1 pour A
  const lastAnswer = engine.submitAnswer(room, rivalToken, 0); // +1 pour B
  assert.equal(lastAnswer.allAnswered, true);
  engine.closeQuestion(room);

  let state = engine.getState(room, hostToken);
  assert.equal(state.phase, 'reveal');
  assert.equal(state.correctAnswer, 0);
  assert.equal(state.teams.find(t => t.id === 'A').score, 0);
  assert.equal(state.teams.find(t => t.id === 'B').score, 1);

  engine.advanceFromReveal(room);
  assert.equal(room.phase, 'question');
  assert.equal(room.questionIndex, 1);
  engine.submitAnswer(room, hostToken, 0);
  engine.submitAnswer(room, mateToken, 0);
  engine.submitAnswer(room, rivalToken, 1);
  engine.closeQuestion(room);
  // A : +2, B : +1 -1 = 0
  state = engine.getState(room, hostToken);
  assert.equal(state.teams.find(t => t.id === 'A').score, 2);
  assert.equal(state.teams.find(t => t.id === 'B').score, 0);

  engine.advanceFromReveal(room);
  assert.equal(room.phase, 'round_end');
  engine.advanceFromRoundEnd(room);
  assert.equal(room.phase, 'round_intro');
  assert.equal(room.roundIndex, 1);

  engine.beginQuestion(room);
  engine.submitAnswer(room, hostToken, 0);
  engine.submitAnswer(room, mateToken, 0);
  engine.submitAnswer(room, rivalToken, 0);
  engine.closeQuestion(room);
  engine.advanceFromReveal(room);
  assert.equal(room.phase, 'round_end');
  engine.advanceFromRoundEnd(room);
  assert.equal(room.phase, 'ended');
  assert.deepEqual(room.winner, { type: 'team', teamId: 'A', name: 'Rouges' });
});

test('match équipes : égalité en fin de match', () => {
  const hostToken = 'host-token-123';
  const rivalToken = 'rival-token-123';
  const teamConfig = { rounds: [{ category: 'Sport', questionCount: 1 }] };
  const { room } = engine.createRoom({ id: 'TIE', mode: 'team', hostToken, teamConfig });
  join(room, hostToken, 'Alice', 'A');
  join(room, rivalToken, 'Bob', 'B');
  engine.startMatch(room, [{ category: 'Sport', questions: [makeQuestion('S')] }]);
  engine.beginQuestion(room);
  engine.submitAnswer(room, hostToken, 1);
  engine.submitAnswer(room, rivalToken, 1);
  engine.closeQuestion(room);
  engine.advanceFromReveal(room);
  engine.advanceFromRoundEnd(room);
  assert.deepEqual(room.winner, { type: 'tie' });
});

test('déconnexion, transfert d\'hôte et reconnexion par jeton', () => {
  const hostToken = 'host-token-123';
  const guestToken = 'guest-token-123';
  const teamConfig = { rounds: [{ category: 'Sport', questionCount: 1 }] };

  // En lobby, un joueur déconnecté est retiré et l'hôte est transféré.
  const lobby = engine.createRoom({ id: 'LOBBY', mode: 'team', hostToken, teamConfig }).room;
  join(lobby, hostToken, 'Alice', 'A');
  join(lobby, guestToken, 'Bob', 'B');
  const lobbyLeave = engine.disconnectPlayer(lobby, hostToken);
  assert.equal(lobbyLeave.removed, true);
  assert.equal(lobbyLeave.hostChanged, true);
  assert.equal(lobby.hostToken, guestToken);

  // En jeu, le joueur reste dans son équipe et peut reprendre avec le même jeton.
  const game = engine.createRoom({ id: 'GAME', mode: 'team', hostToken, teamConfig }).room;
  join(game, hostToken, 'Alice', 'A');
  join(game, guestToken, 'Bob', 'B');
  engine.startMatch(game, [{ category: 'Sport', questions: [makeQuestion('S')] }]);
  engine.beginQuestion(game);
  engine.submitAnswer(game, hostToken, 0);

  const gameLeave = engine.disconnectPlayer(game, hostToken);
  assert.equal(gameLeave.removed, false);
  assert.equal(gameLeave.isEmpty, false);
  assert.equal(game.hostToken, guestToken);
  assert.equal(game.players.find(p => p.token === hostToken).connected, false);

  const reconnect = engine.addPlayer(game, { token: hostToken, name: 'Autre pseudo', team: 'B' });
  assert.equal(reconnect.reconnected, true);
  assert.equal(reconnect.player.name, 'Alice');
  assert.equal(reconnect.player.team, 'A');
  assert.equal(reconnect.player.connected, true);

  // La reconnexion ne permet pas de répondre une deuxième fois.
  assert.equal(engine.submitAnswer(game, hostToken, 0).duplicate, true);

  engine.disconnectPlayer(game, hostToken);
  const lastLeave = engine.disconnectPlayer(game, guestToken);
  assert.equal(lastLeave.isEmpty, true);
});

test('validation de la configuration des manches', () => {
  assert.ok(engine.normalizeTeamConfig({ rounds: [] }).error);
  assert.ok(engine.normalizeTeamConfig({ rounds: [{ category: '', questionCount: 5 }] }).error);
  assert.ok(engine.normalizeTeamConfig({ rounds: [{ category: 'Sport', questionCount: 0 }] }).error);
  assert.ok(engine.normalizeTeamConfig({ rounds: [{ category: 'Sport', questionCount: 11 }] }).error);
  assert.ok(engine.normalizeTeamConfig({ rounds: [{ category: 'Sport', questionCount: 5 }], questionTime: 4 }).error);
  assert.ok(engine.normalizeTeamConfig({ rounds: [{ category: 'Sport', questionCount: 5 }], questionTime: 61 }).error);
  const valid = engine.normalizeTeamConfig({ rounds: [{ category: 'Sport', questionCount: 5 }] });
  assert.equal(valid.error, undefined);
  assert.equal(valid.config.teamNames.A, 'Équipe A');
  assert.equal(valid.config.questionTime, 15);
});

test('startMatch refuse une équipe vide', () => {
  const teamConfig = { rounds: [{ category: 'Sport', questionCount: 1 }] };
  const { room } = engine.createRoom({ id: 'EMPTY', mode: 'team', hostToken: 'host-token-123', teamConfig });
  join(room, 'host-token-123', 'Alice', 'A');
  const result = engine.startMatch(room, [{ category: 'Sport', questions: [makeQuestion('S')] }]);
  assert.match(result.error, /Chaque équipe/);
});
