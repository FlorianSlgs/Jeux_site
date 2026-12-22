'use client';

import { useState, useEffect, useRef, Suspense } from 'react';
import { ToastContainer, toast } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import { useRouter, useSearchParams } from 'next/navigation';
import { getSocket, getPlayerToken } from '@/lib/socket';

const toastOptions = {
  position: 'top-right',
  autoClose: 5000,
  hideProgressBar: false,
  closeOnClick: true,
  pauseOnHover: true,
  draggable: true,
  theme: 'dark',
};

function QuizContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const category = searchParams.get('category');

  const [name, setName] = useState('');
  const [room, setRoom] = useState('');
  const [info, setInfo] = useState(false);
  const [state, setState] = useState(null);
  const [seconds, setSeconds] = useState(0);
  const [isConnecting, setIsConnecting] = useState(false);
  const lastJoinRef = useRef(null);

  useEffect(() => {
    if (!category) {
      router.replace('/quiz?category=Culture%20G%C3%A9n%C3%A9rale');
    }
  }, [category, router]);

  useEffect(() => {
    const socket = getSocket();

    const onConnect = () => {
      if (lastJoinRef.current) {
        socket.emit('joinRoom', lastJoinRef.current);
      }
    };
    const onRoomState = (snapshot) => setState(snapshot);
    const onRoomJoined = () => {
      setIsConnecting(false);
      setInfo(true);
    };
    const onMessage = (message) => {
      toast(message, { position: 'top-right', autoClose: 1000, hideProgressBar: true, closeOnClick: true, theme: 'dark' });
    };
    const onError = (message) => {
      setIsConnecting(false);
      toast.error(`Error: ${message}`, toastOptions);
    };
    const onRoomSuggestion = ({ room: suggested, message }) => {
      setIsConnecting(false);
      setRoom(suggested);
      if (lastJoinRef.current) lastJoinRef.current = { ...lastJoinRef.current, room: suggested };
      toast.info(message, toastOptions);
    };

    socket.on('connect', onConnect);
    socket.on('roomState', onRoomState);
    socket.on('roomJoined', onRoomJoined);
    socket.on('message', onMessage);
    socket.on('error', onError);
    socket.on('roomSuggestion', onRoomSuggestion);

    if (socket.connected && lastJoinRef.current) socket.emit('joinRoom', lastJoinRef.current);

    return () => {
      socket.off('connect', onConnect);
      socket.off('roomState', onRoomState);
      socket.off('roomJoined', onRoomJoined);
      socket.off('message', onMessage);
      socket.off('error', onError);
      socket.off('roomSuggestion', onRoomSuggestion);
    };
  }, []);

  useEffect(() => {
    if (!state || state.phase !== 'question' || state.remainingSeconds === null) {
      setSeconds(0);
      return;
    }
    setSeconds(state.remainingSeconds);
    const timerId = setInterval(() => {
      setSeconds((prevSeconds) => Math.max(0, prevSeconds - 1));
    }, 1000);
    return () => clearInterval(timerId);
  }, [state]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!name || !room || isConnecting) return;
    setIsConnecting(true);
    const payload = {
      room: room.trim(),
      name,
      category,
      token: getPlayerToken(),
      mode: 'solo',
    };
    lastJoinRef.current = payload;
    getSocket().emit('joinRoom', payload);
  };

  const handleAnswer = (answerIndex) => {
    if (hasAnswered || questionEnded) return;
    getSocket().emit('submitAnswer', { answerIndex });
  };

  const handleStartGame = () => {
    getSocket().emit('startGame', room.trim());
  };

  const handleLeave = () => {
    lastJoinRef.current = null;
    getSocket().emit('leaveRoom');
    setInfo(false);
    setState(null);
  };

  const phase = state?.phase;
  const players = state?.players ?? [];
  const hasGameStarted = state && phase !== 'lobby';
  const question = state?.question?.text ?? '';
  const options = state?.question?.answers ?? [];
  const questionEnded = phase === 'reveal' || phase === 'ended';
  const correctAnswerIndex = phase === 'reveal' ? state.correctAnswer : null;
  const selectedAnswerIndex = state?.you?.selectedAnswer ?? null;
  const hasAnswered = Boolean(state?.you?.answered);
  const resultByName = new Map((state?.results ?? []).map((result) => [result.name, result.correct]));
  const winningScore = state?.config?.winningScore ?? 5;
  const questionTime = state?.config?.questionTime ?? 10;
  const winner = phase === 'ended' ? state?.winner?.name : null;

  if (winner) {
    return (
      <div className="min-h-screen bg-gray-200 flex items-center justify-center">
        <div className="bg-white p-8 rounded-lg shadow-md w-full max-w-md">
          <h1 className="text-3xl font-bold text-center text-indigo-600">Le gagnant est {winner}</h1>
          <button
            onClick={handleLeave}
            className="w-full bg-indigo-600 text-white py-2 px-4 rounded-lg hover:bg-indigo-700 mt-6"
          >
            Retour
          </button>
        </div>
      </div>
    );
  }

  if (!info) {
    return (
      <div className="min-h-screen bg-gray-200 flex items-center justify-center">
        <div className="bg-white p-8 rounded-lg shadow-md w-full max-w-md">
          <h1 className="text-3xl font-bold text-center text-indigo-600">Quiz en ligne</h1>
          <p className="pt-3 text-justify text-gray-700"><strong>Fonctionnement :</strong><br/>
          Pour créer une partie il suffit de rentrer un numéro de session et choisir un pseudo, les autres joueurs devront ensuite choisir le même numéro.</p>
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <input
              required
              placeholder="Entrer votre pseudo"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:outline-none"
            />
            <input
              required
              placeholder="Entrer un numéro de session"
              value={room}
              onChange={(e) => setRoom(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:outline-none"
            />
            <button
              type="submit"
              className="w-full bg-indigo-600 text-white py-2 px-4 rounded-lg hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              disabled={isConnecting}
            >
              {isConnecting ? 'CONNEXION...' : 'REJOINDRE'}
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

  if (!hasGameStarted) {
    return (
      <div className="min-h-screen bg-gray-200 flex items-center justify-center">
        <div className="bg-white p-8 rounded-lg shadow-md w-full max-w-md">
          <h1 className="text-3xl font-bold text-center text-indigo-600">Salle d&apos;attente</h1>
          <p className="text-center text-gray-700">Numéro de session: {state.room}</p>
          <p className="text-justify text-gray-700"><strong>Règles du jeu :</strong><br/>
          Chaque joueur dispose de {questionTime} secondes pour répondre à la question.
          Une bonne réponse rapporte 1 point, une mauvaise réponse fait perdre 1 point, et l&apos;absence de réponse ne rapporte aucun point.<br/>
          <strong>Le premier joueur à atteindre {winningScore} points remporte la partie.</strong></p>
          <ToastContainer />
          <ul className="mt-4">
            {players.map((player, index) => (
              <li key={index} className="py-2 px-4 bg-gray-200 rounded-lg mt-2">
                {player.name}{player.connected ? '' : ' (déconnecté)'}
              </li>
            ))}
          </ul>
          {state.isHost && (
            <button
              onClick={handleStartGame}
              className="w-full bg-green-600 text-white py-2 px-4 rounded-lg hover:bg-green-700 mt-4"
            >
              Commencer
            </button>
          )}
          <button
            onClick={handleLeave}
            className="w-full bg-gray-300 text-gray-700 py-2 px-4 rounded-lg hover:bg-gray-400 mt-2"
          >
            Quitter
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-200 flex items-center justify-center">
      <div className="p-6">
        <h1 className="text-3xl font-bold text-center text-indigo-600">Quiz en ligne</h1>
        <p className="text-sm text-gray-500 text-center mt-2">Numéro de session: {state.room}</p>
        <ToastContainer />
        {question ? (
          <div className="mt-6 p-4 bg-white shadow rounded-lg">
            {phase === 'question' && (
              <p className="text-lg font-medium text-gray-700 text-center mb-4">
                Temps restant: <span className="font-bold text-red-500">{seconds}s</span>
              </p>
            )}
            {phase === 'reveal' && (
              <p className="text-sm font-medium text-gray-500 text-center mb-4">Question suivante...</p>
            )}
            <div className="mb-4">
              <p className="text-lg text-gray-800 font-semibold text-center">{question}</p>
            </div>
            <ul className="space-y-2">
              {options.map((answer, index) => (
                <li key={index}>
                  <button
                    className={`w-full px-4 py-2 text-left rounded-lg focus:ring-2 focus:ring-indigo-500 transition-colors duration-300 ${
                      questionEnded ? (
                        correctAnswerIndex === index
                          ? 'bg-green-200'
                          : selectedAnswerIndex === index
                            ? 'bg-red-200'
                            : 'bg-gray-200'
                      ) : hasAnswered && selectedAnswerIndex === index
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
            <div className="mt-6 space-y-2">
              {players.map((player, index) => (
                <p
                  key={index}
                  className={`
                    text-sm font-medium flex justify-between p-2 rounded
                    ${questionEnded && resultByName.has(player.name)
                      ? resultByName.get(player.name)
                        ? 'text-green-600 bg-green-100'
                        : 'text-red-600 bg-red-100'
                      : 'text-gray-700'
                    }
                  `}
                >
                  <span>{player.name}</span>
                  <span>{player.score} / {winningScore}</span>
                </p>
              ))}
            </div>
          </div>
        ) : (
          <p className="text-center text-gray-600 mt-4">Chargement des questions...</p>
        )}
      </div>
    </div>
  );
}

// Composant principal qui enveloppe QuizContent dans Suspense
export default function Quiz() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-gray-200 flex items-center justify-center">
        <div className="bg-white p-8 rounded-lg shadow-md">
          <p className="text-xl text-gray-600">Chargement...</p>
        </div>
      </div>
    }>
      <QuizContent />
    </Suspense>
  );
}
