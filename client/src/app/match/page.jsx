'use client';

import { useEffect, useRef, useState } from 'react';
import { ToastContainer, toast } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import { getSocket, getPlayerToken } from '@/lib/socket';

const CATEGORIES = [
  'Culture Générale',
  'Sciences',
  'Histoire',
  'Géographie',
  'Sport',
  'Divertissement',
];

const DEFAULT_ROUNDS = [
  { category: 'Culture Générale', questionCount: 5 },
  { category: 'Sciences', questionCount: 5 },
  { category: 'Histoire', questionCount: 5 },
];

const toastOptions = {
  position: 'top-right',
  autoClose: 5000,
  hideProgressBar: false,
  closeOnClick: true,
  pauseOnHover: true,
  draggable: true,
  theme: 'dark',
};

function TeamScore({ team, highlight }) {
  return (
    <div className={`text-center px-4 ${highlight ? 'font-bold' : ''}`}>
      <p className="text-sm text-gray-600">{team.name}</p>
      <p className="text-3xl text-indigo-600">{team.score}</p>
    </div>
  );
}

export default function MatchPage() {
  const [mode, setMode] = useState('create');
  const [name, setName] = useState('');
  const [room, setRoom] = useState('');
  const [team, setTeam] = useState('A');
  const [teamAName, setTeamAName] = useState('Équipe A');
  const [teamBName, setTeamBName] = useState('Équipe B');
  const [rounds, setRounds] = useState(DEFAULT_ROUNDS);
  const [joined, setJoined] = useState(false);
  const [state, setState] = useState(null);
  const [seconds, setSeconds] = useState(0);
  const [isConnecting, setIsConnecting] = useState(false);
  const [connectionLost, setConnectionLost] = useState(false);
  const lastJoinRef = useRef(null);

  useEffect(() => {
    const socket = getSocket();

    const onConnect = () => {
      setConnectionLost(false);
      if (lastJoinRef.current) socket.emit('joinRoom', lastJoinRef.current);
    };
    const onDisconnect = () => setConnectionLost(true);
    const onRoomState = (snapshot) => setState(snapshot);
    const onRoomJoined = () => {
      setIsConnecting(false);
      setJoined(true);
    };
    const onMessage = (message) => {
      toast(message, { position: 'top-right', autoClose: 1000, hideProgressBar: true, closeOnClick: true, theme: 'dark' });
    };
    const onError = (message) => {
      setIsConnecting(false);
      toast.error(`Error: ${message}`, toastOptions);
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('roomState', onRoomState);
    socket.on('roomJoined', onRoomJoined);
    socket.on('message', onMessage);
    socket.on('error', onError);

    if (socket.connected && lastJoinRef.current) socket.emit('joinRoom', lastJoinRef.current);

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('roomState', onRoomState);
      socket.off('roomJoined', onRoomJoined);
      socket.off('message', onMessage);
      socket.off('error', onError);
    };
  }, []);

  useEffect(() => {
    if (!state || state.remainingSeconds === null) {
      setSeconds(0);
      return;
    }
    setSeconds(state.remainingSeconds);
    const timerId = setInterval(() => {
      setSeconds((prevSeconds) => Math.max(0, prevSeconds - 1));
    }, 1000);
    return () => clearInterval(timerId);
  }, [state]);

  const updateRound = (index, field, value) => {
    setRounds((prev) => prev.map((round, i) => (i === index ? { ...round, [field]: value } : round)));
  };
  const addRound = () => setRounds((prev) => (prev.length >= 5 ? prev : [...prev, { category: 'Culture Générale', questionCount: 5 }]));
  const removeRound = (index) => setRounds((prev) => (prev.length <= 1 ? prev : prev.filter((_, i) => i !== index)));

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!name || !room || isConnecting) return;
    setIsConnecting(true);
    const payload = {
      room: room.trim(),
      name,
      token: getPlayerToken(),
      mode: 'team',
      team,
      create: mode === 'create',
    };
    if (mode === 'create') {
      payload.teamConfig = {
        rounds: rounds.map((round) => ({ category: round.category, questionCount: Number(round.questionCount) })),
        teamNames: { A: teamAName, B: teamBName },
      };
    }
    lastJoinRef.current = payload;
    getSocket().emit('joinRoom', payload);
  };

  const handleLeave = () => {
    lastJoinRef.current = null;
    getSocket().emit('leaveRoom');
    setJoined(false);
    setState(null);
    setConnectionLost(false);
  };

  const handleStart = () => getSocket().emit('startGame', room.trim());
  const handleAnswer = (answerIndex) => {
    if (!state || state.phase !== 'question' || state.you?.answered) return;
    getSocket().emit('submitAnswer', { answerIndex });
  };

  if (!joined) {
    return (
      <div className="min-h-screen bg-gray-200 flex items-center justify-center py-10 px-4">
        <div className="bg-white p-8 rounded-lg shadow-md w-full max-w-lg">
          <h1 className="text-3xl font-bold text-center text-indigo-600">Match 2 équipes</h1>
          <div className="flex mt-4 rounded-lg overflow-hidden border border-gray-300">
            <button
              type="button"
              onClick={() => setMode('create')}
              className={`flex-1 py-2 ${mode === 'create' ? 'bg-indigo-600 text-white' : 'bg-white text-gray-700'}`}
            >
              Créer une partie
            </button>
            <button
              type="button"
              onClick={() => setMode('join')}
              className={`flex-1 py-2 ${mode === 'join' ? 'bg-indigo-600 text-white' : 'bg-white text-gray-700'}`}
            >
              Rejoindre
            </button>
          </div>
          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            <input
              required
              placeholder="Entrer votre pseudo"
              value={name}
              maxLength={24}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:outline-none"
            />
            <input
              required
              placeholder="Numéro de session"
              value={room}
              maxLength={20}
              onChange={(e) => setRoom(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:outline-none"
            />
            <div>
              <p className="text-sm text-gray-700 mb-1">Votre équipe</p>
              <div className="flex space-x-2">
                {['A', 'B'].map((teamId) => (
                  <button
                    key={teamId}
                    type="button"
                    onClick={() => setTeam(teamId)}
                    className={`flex-1 py-2 rounded-lg border ${
                      team === teamId ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-white text-gray-700 border-gray-300'
                    }`}
                  >
                    {teamId === 'A' ? (teamAName || 'Équipe A') : (teamBName || 'Équipe B')}
                  </button>
                ))}
              </div>
            </div>

            {mode === 'create' && (
              <div className="border-t border-gray-200 pt-4 space-y-3">
                <div className="flex space-x-2">
                  <input
                    placeholder="Nom équipe A"
                    value={teamAName}
                    maxLength={24}
                    onChange={(e) => setTeamAName(e.target.value)}
                    className="w-1/2 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                  />
                  <input
                    placeholder="Nom équipe B"
                    value={teamBName}
                    maxLength={24}
                    onChange={(e) => setTeamBName(e.target.value)}
                    className="w-1/2 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                  />
                </div>
                <p className="text-sm font-medium text-gray-700">Manches</p>
                {rounds.map((round, index) => (
                  <div key={index} className="flex items-center space-x-2">
                    <select
                      value={round.category}
                      onChange={(e) => updateRound(index, 'category', e.target.value)}
                      className="flex-1 px-2 py-2 border border-gray-300 rounded-lg bg-white"
                    >
                      {CATEGORIES.map((category) => (
                        <option key={category} value={category}>{category}</option>
                      ))}
                    </select>
                    <input
                      type="number"
                      min={1}
                      max={10}
                      value={round.questionCount}
                      onChange={(e) => updateRound(index, 'questionCount', e.target.value)}
                      className="w-20 px-2 py-2 border border-gray-300 rounded-lg"
                    />
                    <button
                      type="button"
                      onClick={() => removeRound(index)}
                      disabled={rounds.length <= 1}
                      className="px-2 py-2 text-red-600 disabled:text-gray-300"
                    >
                      ✕
                    </button>
                  </div>
                ))}
                {rounds.length < 5 && (
                  <button type="button" onClick={addRound} className="text-indigo-600 text-sm">
                    + Ajouter une manche
                  </button>
                )}
              </div>
            )}

            <button
              type="submit"
              disabled={isConnecting}
              className="w-full bg-indigo-600 text-white py-2 px-4 rounded-lg hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              {isConnecting ? 'CONNEXION...' : mode === 'create' ? 'CRÉER LA PARTIE' : 'REJOINDRE'}
            </button>
          </form>
          <ToastContainer />
        </div>
      </div>
    );
  }

  if (!state) {
    return (
      <div className="min-h-screen bg-gray-200 flex items-center justify-center">
        <div className="bg-white p-8 rounded-lg shadow-md">
          <p className="text-xl text-gray-600">Chargement...</p>
        </div>
      </div>
    );
  }

  const { phase, you, teams = [] } = state;
  const question = state.question?.text ?? '';
  const options = state.question?.answers ?? [];

  if (phase === 'lobby') {
    return (
      <div className="min-h-screen bg-gray-200 flex items-center justify-center py-10 px-4">
        <div className="bg-white p-8 rounded-lg shadow-md w-full max-w-lg">
          <h1 className="text-3xl font-bold text-center text-indigo-600">Salle d&apos;attente</h1>
          <p className="text-center text-gray-700 mt-1">Session : {state.room}</p>
          <p className="text-justify text-gray-700 mt-4">
            <strong>Règles :</strong> chaque joueur répond sur son appareil. Bonne réponse +1, mauvaise réponse -1 pour son équipe.
            Les manches s&apos;enchaînent ensuite automatiquement.
          </p>
          <div className="grid grid-cols-2 gap-4 mt-4">
            {teams.map((item) => (
              <div key={item.id} className="bg-gray-100 rounded-lg p-4">
                <h2 className="font-bold text-center text-indigo-700">{item.name}</h2>
                <ul className="mt-2 space-y-1">
                  {state.players.filter((player) => player.team === item.id).map((player) => (
                    <li key={player.name} className="text-sm text-center">
                      {player.name}{player.connected ? '' : ' (déconnecté)'}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <div className="mt-4 text-sm text-gray-600">
            {state.config.rounds.map((round, index) => (
              <p key={index}>Manche {index + 1} : {round.category} ({round.questionCount} questions)</p>
            ))}
          </div>
          {state.isHost && (
            <button
              onClick={handleStart}
              className="w-full bg-green-600 text-white py-2 px-4 rounded-lg hover:bg-green-700 mt-4"
            >
              Commencer le match
            </button>
          )}
          <button
            onClick={handleLeave}
            className="w-full bg-gray-300 text-gray-700 py-2 px-4 rounded-lg hover:bg-gray-400 mt-2"
          >
            Quitter
          </button>
          <ToastContainer />
        </div>
      </div>
    );
  }

  if (phase === 'ended') {
    const winner = state.winner;
    let title = 'Match terminé';
    if (winner?.type === 'team') title = `${winner.name} remporte le match !`;
    if (winner?.type === 'tie') title = 'Égalité parfaite !';
    return (
      <div className="min-h-screen bg-gray-200 flex items-center justify-center py-10 px-4">
        <div className="bg-white p-8 rounded-lg shadow-md w-full max-w-lg">
          <h1 className="text-3xl font-bold text-center text-indigo-600">{title}</h1>
          <div className="grid grid-cols-2 gap-4 mt-6">
            {teams.map((item) => (
              <div key={item.id} className="bg-gray-100 rounded-lg p-4 text-center">
                <p className="font-bold">{item.name}</p>
                <p className="text-4xl text-indigo-600 mt-2">{item.score}</p>
                <ul className="mt-2 text-sm text-gray-600">
                  {state.players.filter((player) => player.team === item.id).map((player) => (
                    <li key={player.name}>{player.name} : {player.score} pts</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <button
            onClick={handleLeave}
            className="w-full bg-indigo-600 text-white py-2 px-4 rounded-lg hover:bg-indigo-700 mt-6"
          >
            Retour
          </button>
          <ToastContainer />
        </div>
      </div>
    );
  }

  const questionEnded = phase === 'reveal';
  const correctAnswerIndex = phase === 'reveal' ? state.correctAnswer : null;
  const selectedAnswerIndex = you?.selectedAnswer ?? null;
  const hasAnswered = Boolean(you?.answered);

  return (
    <div className="min-h-screen bg-gray-200 py-6 px-4">
      <div className="max-w-2xl mx-auto">
        <ToastContainer />
        {connectionLost && (
          <div className="bg-yellow-100 text-yellow-800 text-center py-2 rounded-lg mb-4">
            Connexion perdue, tentative de reconnexion...
          </div>
        )}
        <div className="bg-white rounded-lg shadow p-4 flex justify-between items-center">
          {teams.map((item) => (
            <TeamScore key={item.id} team={item} highlight={you?.team === item.id} />
          ))}
        </div>
        <p className="text-center text-sm text-gray-600 mt-2">
          Session {state.room} · Manche {state.roundIndex + 1}/{state.totalRounds} · {state.roundCategory}
        </p>

        {phase === 'round_intro' && (
          <div className="bg-white rounded-lg shadow p-8 mt-4 text-center">
            <h1 className="text-2xl font-bold text-indigo-600">Manche {state.roundIndex + 1} : {state.roundCategory}</h1>
            <p className="text-gray-700 mt-3">Préparez-vous... {seconds}s</p>
          </div>
        )}

        {phase === 'round_end' && (
          <div className="bg-white rounded-lg shadow p-8 mt-4 text-center">
            <h1 className="text-2xl font-bold text-indigo-600">Fin de la manche {state.roundIndex + 1}</h1>
            <ul className="mt-4 space-y-1">
              {state.players.map((player) => (
                <li key={player.name} className="text-sm text-gray-700">
                  {player.name} ({teams.find((item) => item.id === player.team)?.name}) : {player.score} pts
                </li>
              ))}
            </ul>
            <p className="text-gray-600 mt-4">
              {state.roundIndex + 1 < state.totalRounds ? `Manche suivante dans ${seconds}s` : `Résultats dans ${seconds}s`}
            </p>
          </div>
        )}

        {(phase === 'question' || phase === 'reveal') && question && (
          <div className="bg-white rounded-lg shadow p-6 mt-4">
            <div className="flex justify-between text-sm text-gray-600 mb-3">
              <span>Question {state.questionIndex + 1}/{state.questionCount}</span>
              {phase === 'question' && (
                <span>Temps restant : <span className="font-bold text-red-500">{seconds}s</span></span>
              )}
              {phase === 'question' && hasAnswered && (
                <span className="text-green-600 font-medium">Réponse envoyée</span>
              )}
            </div>
            <p className="text-lg text-gray-800 font-semibold text-center mb-4">{question}</p>
            <ul className="space-y-2">
              {options.map((answer, index) => (
                <li key={index}>
                  <button
                    className={`w-full px-4 py-2 text-left rounded-lg transition-colors duration-300 ${
                      questionEnded
                        ? correctAnswerIndex === index
                          ? 'bg-green-200'
                          : selectedAnswerIndex === index
                            ? 'bg-red-200'
                            : 'bg-gray-200'
                        : hasAnswered && selectedAnswerIndex === index
                          ? 'bg-yellow-200'
                          : 'bg-gray-200 hover:bg-gray-300'
                    }`}
                    onClick={() => handleAnswer(index)}
                    disabled={hasAnswered || questionEnded}
                  >
                    {answer}
                  </button>
                </li>
              ))}
            </ul>
            {questionEnded && state.teams && (
              <div className="mt-4 grid grid-cols-2 gap-3">
                {state.teams.map((item) => (
                  <div key={item.id} className="bg-gray-50 rounded-lg p-3">
                    <p className="font-semibold text-sm">{item.name} : {item.score} pts</p>
                    {(state.results ?? []).filter((result) => result.team === item.id).map((result) => (
                      <p
                        key={result.name}
                        className={`text-sm ${
                          result.correct ? 'text-green-600' : result.answerIndex === null ? 'text-gray-400' : 'text-red-600'
                        }`}
                      >
                        {result.name} {result.answerIndex === null ? '(pas de réponse)' : result.correct ? '✓' : '✗'}
                      </p>
                    ))}
                  </div>
                ))}
              </div>
            )}
            {questionEnded && (
              <p className="text-sm text-gray-500 text-center mt-4">Question suivante...</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
