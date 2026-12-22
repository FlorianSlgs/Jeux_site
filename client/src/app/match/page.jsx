'use client';

import { useEffect, useRef, useState } from 'react';
import { ToastContainer, toast } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import { getSocket, getPlayerToken } from '@/lib/socket';
import { POINT_TYPES, pointInfo, TeamPoints, QuestionBody } from './components';

const toastOptions = {
  position: 'top-right',
  autoClose: 4000,
  hideProgressBar: false,
  closeOnClick: true,
  pauseOnHover: true,
  draggable: true,
  theme: 'dark',
};

function generateRoomCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 5; i += 1) {
    code += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return code;
}

function ScreenCard({ title, subtitle, children }) {
  return (
    <div className="bg-white rounded-2xl shadow-md p-5 mt-4">
      {title && <h1 className="text-xl font-bold text-indigo-700 text-center">{title}</h1>}
      {subtitle && <p className="text-sm text-gray-600 text-center mt-1">{subtitle}</p>}
      {children}
    </div>
  );
}

export default function MatchPage() {
  const [teamAName, setTeamAName] = useState('Équipe A');
  const [teamBName, setTeamBName] = useState('Équipe B');
  const [joined, setJoined] = useState(false);
  const [state, setState] = useState(null);
  const [isConnecting, setIsConnecting] = useState(false);
  const [connectionLost, setConnectionLost] = useState(false);
  const lastJoinRef = useRef(null);
  const joinedRef = useRef(false);

  useEffect(() => {
    const socket = getSocket();

    const onConnect = () => {
      setConnectionLost(false);
      if (lastJoinRef.current) socket.emit('joinRoom', lastJoinRef.current);
    };
    const onDisconnect = () => setConnectionLost(true);
    const onRoomState = (snapshot) => setState(snapshot);
    const onRoomJoined = () => {
      joinedRef.current = true;
      setIsConnecting(false);
      setJoined(true);
    };
    const onError = (message) => {
      setIsConnecting(false);
      toast.error(`${message}`, toastOptions);
      if (!joinedRef.current) {
        lastJoinRef.current = null;
        window.sessionStorage.removeItem('quiz_team_room');
      }
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('roomState', onRoomState);
    socket.on('roomJoined', onRoomJoined);
    socket.on('error', onError);

    const storedRoom = window.sessionStorage.getItem('quiz_team_room');
    if (storedRoom) {
      const payload = {
        room: storedRoom,
        token: getPlayerToken(),
        mode: 'team',
        create: false,
      };
      lastJoinRef.current = payload;
      setIsConnecting(true);
      socket.emit('joinRoom', payload);
    } else if (socket.connected && lastJoinRef.current) {
      socket.emit('joinRoom', lastJoinRef.current);
    }

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('roomState', onRoomState);
      socket.off('roomJoined', onRoomJoined);
      socket.off('error', onError);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleCreate = (e) => {
    e.preventDefault();
    if (isConnecting) return;
    const code = generateRoomCode();
    const payload = {
      room: code,
      token: getPlayerToken(),
      mode: 'team',
      create: true,
      teamConfig: { teamNames: { A: teamAName, B: teamBName } },
    };
    lastJoinRef.current = payload;
    window.sessionStorage.setItem('quiz_team_room', code);
    setIsConnecting(true);
    getSocket().emit('joinRoom', payload);
  };

  const handleLeave = () => {
    joinedRef.current = false;
    lastJoinRef.current = null;
    window.sessionStorage.removeItem('quiz_team_room');
    getSocket().emit('leaveRoom');
    setJoined(false);
    setState(null);
    setConnectionLost(false);
  };

  const emit = (event, payload) => getSocket().emit(event, payload);

  if (!joined) {
    return (
      <div className="min-h-screen bg-gray-200 flex items-center justify-center py-10 px-4">
        <div className="bg-white p-8 rounded-lg shadow-md w-full max-w-lg">
          <h1 className="text-3xl font-bold text-center text-indigo-600">Match 2 équipes</h1>
          <p className="text-center text-sm text-gray-500 mt-1">Page de dev · un téléphone + un grand écran</p>
          <form onSubmit={handleCreate} className="mt-6 space-y-4">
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
            <button
              type="submit"
              disabled={isConnecting}
              className="w-full bg-indigo-600 text-white py-3 px-4 rounded-lg hover:bg-indigo-700 font-semibold disabled:opacity-60"
            >
              {isConnecting ? 'CONNEXION...' : 'CRÉER LA PARTIE'}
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
        <p className="text-xl text-gray-600">Chargement...</p>
      </div>
    );
  }

  const teams = state.teams ?? [];
  const activeTeamData = teams.find((team) => team.id === state.activeTeam);
  const duelWinnerTeam = teams.find((team) => team.id === state.duelWinner);

  const scoreboard = (
    <div className="grid grid-cols-1 gap-2 mt-4">
      {teams.map((team) => (
        <TeamPoints key={team.id} team={team} active={state.activeTeam === team.id} />
      ))}
    </div>
  );

  let content = null;

  if (state.phase === 'lobby') {
    content = (
      <div className="max-w-lg mx-auto px-4 py-6">
        <div className="bg-white rounded-2xl shadow-md p-6 text-center">
          <p className="text-sm uppercase tracking-wide text-gray-500">Code de session</p>
          <p className="text-5xl font-extrabold text-indigo-600 tracking-widest mt-1">{state.room}</p>
          <p className="text-sm text-gray-600 mt-4">
            Ouvre <span className="font-mono">/match/ecran</span> sur le grand écran et entre ce code.
          </p>
          {scoreboard}
          <button
            onClick={() => emit('startGame')}
            className="w-full bg-green-600 text-white py-3 rounded-lg hover:bg-green-700 mt-5 font-semibold"
          >
            Commencer la partie
          </button>
          <button
            onClick={handleLeave}
            className="w-full bg-gray-200 text-gray-700 py-2 rounded-lg hover:bg-gray-300 mt-2"
          >
            Quitter
          </button>
        </div>
        <ToastContainer />
      </div>
    );
  } else if (state.phase === 'ended') {
    const winner = state.winner;
    content = (
      <div className="max-w-lg mx-auto px-4 py-6">
        <div className="bg-white rounded-2xl shadow-md p-6 text-center">
          <h1 className="text-3xl font-extrabold text-indigo-700">
            {winner?.type === 'team' ? `🏆 ${winner.name} gagne !` : 'Partie terminée'}
          </h1>
          {scoreboard}
          <button
            onClick={handleLeave}
            className="w-full bg-indigo-600 text-white py-3 rounded-lg hover:bg-indigo-700 mt-5 font-semibold"
          >
            Retour
          </button>
        </div>
        <ToastContainer />
      </div>
    );
  } else if (state.phase === 'choose') {
    const owned = new Set(activeTeamData?.points ?? []);
    content = (
      <div className="max-w-lg mx-auto px-4 py-6">
        <ScreenCard
          title={`Au tour de ${activeTeamData?.name ?? ''}`}
          subtitle="Choisis le type de question"
        >
          <div className="grid grid-cols-2 gap-2 mt-4">
            {POINT_TYPES.map((point) => {
              const alreadyOwned = owned.has(point.id);
              return (
                <button
                  key={point.id}
                  type="button"
                  disabled={alreadyOwned}
                  onClick={() => emit('chooseQuestionType', { type: point.id })}
                  className={`rounded-xl border-2 p-3 text-left transition ${
                    alreadyOwned
                      ? 'bg-gray-100 border-gray-200 text-gray-400'
                      : `${point.badge} hover:brightness-95`
                  }`}
                >
                  <span className="block text-2xl">{point.icon}</span>
                  <span className="block font-bold mt-1">{point.label}</span>
                  {alreadyOwned && <span className="block text-xs mt-1">Déjà acquis</span>}
                </button>
              );
            })}
          </div>
        </ScreenCard>
        <ToastContainer />
      </div>
    );
  } else if (state.phase === 'question') {
    const info = pointInfo(state.currentPointType);
    content = (
      <div className="max-w-lg mx-auto px-4 py-6">
        <ScreenCard title={`${activeTeamData?.name ?? ''} · ${info.icon} ${info.label}`}>
          <QuestionBody question={state.question} />
          <p className="text-center text-sm text-gray-500 mt-4">
            La réponse s&apos;affiche sur le grand écran après validation.
          </p>
          <button
            type="button"
            onClick={() => emit('revealQuestion')}
            className="w-full bg-indigo-600 text-white py-4 rounded-xl font-bold text-lg mt-4 hover:bg-indigo-700"
          >
            📋 Question répondue
          </button>
        </ScreenCard>
        <ToastContainer />
      </div>
    );
  } else if (state.phase === 'reveal') {
    const info = pointInfo(state.currentPointType);
    content = (
      <div className="max-w-lg mx-auto px-4 py-6">
        <ScreenCard
          title={`${activeTeamData?.name ?? ''} · ${info.icon} ${info.label}`}
          subtitle="Réponse affichée sur le grand écran — est-ce réussi ?"
        >
          <QuestionBody question={state.question} />
          <div className="grid grid-cols-2 gap-3 mt-5">
            <button
              type="button"
              onClick={() => emit('validateAnswer', { correct: false })}
              className="bg-red-500 text-white py-4 rounded-xl font-bold text-lg hover:bg-red-600"
            >
              ❌ Raté
            </button>
            <button
              type="button"
              onClick={() => emit('validateAnswer', { correct: true })}
              className="bg-green-600 text-white py-4 rounded-xl font-bold text-lg hover:bg-green-700"
            >
              ✅ Réussi
            </button>
          </div>
        </ScreenCard>
        <ToastContainer />
      </div>
    );
  } else if (state.phase === 'result') {
    const result = state.lastResult;
    const team = teams.find((item) => item.id === result?.teamId);
    const info = pointInfo(result?.pointType);
    content = (
      <div className="max-w-lg mx-auto px-4 py-6">
        <ScreenCard
          title={result?.correct ? '✅ Réussi !' : '❌ Raté'}
          subtitle={team?.name}
        >
          <p className="text-center mt-3 font-semibold text-gray-700">
            {result?.pointAwarded
              ? `Point ${info.icon} ${info.label} gagné !`
              : result?.correct
                ? 'Cette équipe possède déjà ce point.'
                : 'Aucun point.'}
          </p>
          <button
            type="button"
            onClick={() => emit('advanceFromResult')}
            className="w-full bg-indigo-600 text-white py-3 rounded-xl font-bold mt-5 hover:bg-indigo-700"
          >
            Continuer
          </button>
        </ScreenCard>
        <ToastContainer />
      </div>
    );
  } else if (state.phase === 'duel_intro') {
    content = (
      <div className="max-w-lg mx-auto px-4 py-6">
        <ScreenCard
          title="⚔️ C'est l'heure du duel !"
          subtitle="Préparez les deux équipes, puis lance le duel."
        >
          <button
            type="button"
            onClick={() => emit('beginDuel')}
            className="w-full bg-yellow-500 text-slate-950 py-4 rounded-xl font-extrabold text-lg mt-4 hover:bg-yellow-400"
          >
            Lancer le duel
          </button>
        </ScreenCard>
        <ToastContainer />
      </div>
    );
  } else if (state.phase === 'duel') {
    content = (
      <div className="max-w-lg mx-auto px-4 py-6">
        <ScreenCard
          title="⚔️ Duel !"
          subtitle="Question commune — le premier à répondre gagne le point de son choix"
        >
          <QuestionBody question={state.question} />
          <button
            type="button"
            onClick={() => emit('revealDuel')}
            className="w-full bg-indigo-600 text-white py-4 rounded-xl font-bold mt-4 hover:bg-indigo-700"
          >
            📋 Afficher la réponse sur l&apos;écran
          </button>
          <button
            type="button"
            onClick={() => emit('relaunchDuel')}
            className="w-full bg-amber-100 text-amber-800 border border-amber-300 py-3 rounded-xl font-semibold mt-3"
          >
            Égalité — relancer le duel
          </button>
        </ScreenCard>
        <ToastContainer />
      </div>
    );
  } else if (state.phase === 'duel_reveal') {
    content = (
      <div className="max-w-lg mx-auto px-4 py-6">
        <ScreenCard
          title="⚔️ Duel !"
          subtitle="Réponse affichée sur l'écran — quelle équipe a répondu en premier ?"
        >
          <QuestionBody question={state.question} />
          <div className="grid grid-cols-2 gap-3 mt-5">
            {teams.map((team) => (
              <button
                key={team.id}
                type="button"
                onClick={() => emit('chooseDuelWinner', { teamId: team.id })}
                className="bg-indigo-600 text-white py-4 px-2 rounded-xl font-bold hover:bg-indigo-700"
              >
                🏆 {team.name}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => emit('relaunchDuel')}
            className="w-full bg-amber-100 text-amber-800 border border-amber-300 py-3 rounded-xl font-semibold mt-3"
          >
            Égalité — relancer le duel
          </button>
        </ScreenCard>
        <ToastContainer />
      </div>
    );
  } else if (state.phase === 'duel_point') {
    const owned = new Set(duelWinnerTeam?.points ?? []);
    content = (
      <div className="max-w-lg mx-auto px-4 py-6">
        <ScreenCard
          title={`🏆 ${duelWinnerTeam?.name ?? ''} remporte le duel`}
          subtitle="Choisis le point gagné"
        >
          <div className="grid grid-cols-2 gap-2 mt-4">
            {POINT_TYPES.map((point) => {
              const alreadyOwned = owned.has(point.id);
              return (
                <button
                  key={point.id}
                  type="button"
                  disabled={alreadyOwned}
                  onClick={() => emit('awardDuelPoint', { pointType: point.id })}
                  className={`rounded-xl border-2 p-3 text-left ${
                    alreadyOwned
                      ? 'bg-gray-100 border-gray-200 text-gray-400'
                      : `${point.badge} hover:brightness-95`
                  }`}
                >
                  <span className="block text-2xl">{point.icon}</span>
                  <span className="block font-bold mt-1">{point.label}</span>
                  {alreadyOwned && <span className="block text-xs mt-1">Déjà acquis</span>}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={() => emit('relaunchDuel')}
            className="w-full bg-amber-100 text-amber-800 border border-amber-300 py-2 rounded-xl font-semibold mt-4"
          >
            Finalement, relancer le duel
          </button>
        </ScreenCard>
        <ToastContainer />
      </div>
    );
  } else if (state.phase === 'duel_result') {
    const result = state.lastResult;
    const info = pointInfo(result?.pointType);
    content = (
      <div className="max-w-lg mx-auto px-4 py-6">
        <ScreenCard
          title={`🏆 ${duelWinnerTeam?.name ?? ''} gagne le duel`}
          subtitle={`Point ${info.icon} ${info.label}`}
        >
          <button
            type="button"
            onClick={() => emit('advanceFromDuel')}
            className="w-full bg-indigo-600 text-white py-3 rounded-xl font-bold mt-5 hover:bg-indigo-700"
          >
            Continuer
          </button>
        </ScreenCard>
        <ToastContainer />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-200 py-4">
      {connectionLost && (
        <div className="bg-yellow-100 text-yellow-800 text-center py-2 mb-2">
          Connexion perdue, tentative de reconnexion...
        </div>
      )}
      <div className="max-w-lg mx-auto px-4 flex items-center justify-between text-sm text-gray-600">
        <span>Session <span className="font-bold">{state.room}</span></span>
        <button type="button" onClick={handleLeave} className="text-red-600 underline">
          Quitter
        </button>
      </div>
      {state.phase !== 'lobby' && state.phase !== 'ended' && scoreboard}
      {content}

    </div>
  );
}
