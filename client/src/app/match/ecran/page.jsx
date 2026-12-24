'use client';

import { useEffect, useRef, useState } from 'react';
import { getSocket } from '@/lib/socket';
import { POINT_TYPES, pointInfo, TeamPoints, AnswerBox, QuestionBody } from '../components';
import { playMelody, stopMelody, unlockAudio } from '../audio';

function getYoutubeId(url) {
  if (!url) return null;
  const match = String(url).match(/(?:youtu\.be\/|v=|embed\/|shorts\/)([A-Za-z0-9_-]{6,})/);
  if (match) return match[1];
  return /^[A-Za-z0-9_-]{6,}$/.test(url) ? url : null;
}

function YoutubeReveal({ url }) {
  const videoId = getYoutubeId(url);
  if (!videoId) return null;
  return (
    <div className="mt-6">
      <iframe
        src={`https://www.youtube.com/embed/${videoId}?autoplay=1&rel=0&modestbranding=1&playsinline=1`}
        title="Vidéo YouTube"
        className="w-full aspect-video rounded-2xl"
        allow="autoplay; encrypted-media; picture-in-picture"
        allowFullScreen
      />
    </div>
  );
}

function ScreenAudioPlayer({ question, soundReady, onEnable }) {
  const audioRef = useRef(null);
  const [youtubeKey, setYoutubeKey] = useState(0);
  const youtubeId = getYoutubeId(question?.youtubeUrl);
  const hasMedia = Boolean(youtubeId || question?.audioUrl || question?.melody);

  const play = () => {
    if (youtubeId) {
      setYoutubeKey((key) => key + 1);
      return;
    }
    if (question?.audioUrl) {
      if (!audioRef.current) audioRef.current = new Audio(question.audioUrl);
      audioRef.current.currentTime = 0;
      audioRef.current.play().catch(() => {});
      return;
    }
    if (question?.melody) playMelody(question.melody);
  };

  useEffect(() => {
    if (youtubeId) return undefined;
    if (question?.audioUrl) {
      const audio = new Audio(question.audioUrl);
      audioRef.current = audio;
      audio.play().catch(() => {});
      return () => audio.pause();
    }
    if (question?.melody) {
      playMelody(question.melody);
      return () => stopMelody();
    }
    return undefined;
  }, [question?.id, question?.audioUrl, question?.melody, youtubeId, soundReady]);

  const prevSoundReady = useRef(soundReady);
  useEffect(() => {
    if (soundReady && !prevSoundReady.current && youtubeId) {
      setYoutubeKey((key) => key + 1);
    }
    prevSoundReady.current = soundReady;
  }, [soundReady, youtubeId]);

  if (!hasMedia) return null;

  return (
    <div className="flex flex-col items-center gap-4 mt-6">
      {soundReady ? (
        <button
          type="button"
          onClick={play}
          className="px-6 py-3 rounded-xl bg-fuchsia-600 hover:bg-fuchsia-500 text-xl font-bold"
        >
          ▶ Réécouter
        </button>
      ) : (
        <button
          type="button"
          onClick={onEnable}
          className="px-6 py-3 rounded-xl bg-fuchsia-600 hover:bg-fuchsia-500 text-xl font-bold"
        >
          🔊 Activer le son et écouter
        </button>
      )}
      {youtubeId && (
        <iframe
          key={`${question.id}-${youtubeKey}`}
          src={`https://www.youtube.com/embed/${youtubeId}?autoplay=1&controls=0&modestbranding=1&rel=0&playsinline=1`}
          title="Extrait audio YouTube"
          allow="autoplay; encrypted-media"
          className="pointer-events-none opacity-0"
          style={{ position: 'fixed', width: '1px', height: '1px', left: '-9999px' }}
        />
      )}
    </div>
  );
}

export default function MatchScreenPage() {
  const [code, setCode] = useState('');
  const [joined, setJoined] = useState(false);
  const [state, setState] = useState(null);
  const [error, setError] = useState('');
  const [connectionLost, setConnectionLost] = useState(false);
  const [closed, setClosed] = useState(false);
  const [soundReady, setSoundReady] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const lastCodeRef = useRef(null);

  useEffect(() => {
    const onFullscreenChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', onFullscreenChange);
  }, []);

  useEffect(() => {
    const unlock = () => {
      unlockAudio();
      setSoundReady(true);
    };
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await document.documentElement.requestFullscreen();
      }
    } catch {
      // Le navigateur peut refuser le plein écran.
    }
  };

  useEffect(() => {
    const socket = getSocket();

    const onConnect = () => {
      setConnectionLost(false);
      if (lastCodeRef.current) socket.emit('joinScreen', { room: lastCodeRef.current });
    };
    const onDisconnect = () => setConnectionLost(true);
    const onScreenJoined = () => {
      setJoined(true);
      setClosed(false);
      setError('');
    };
    const onRoomState = (snapshot) => setState(snapshot);
    const onScreenError = (message) => {
      setError(message);
      setJoined(false);
      setState(null);
      lastCodeRef.current = null;
    };
    const onRoomClosed = () => {
      setClosed(true);
      setJoined(false);
      setState(null);
      lastCodeRef.current = null;
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('screenJoined', onScreenJoined);
    socket.on('roomState', onRoomState);
    socket.on('screenError', onScreenError);
    socket.on('roomClosed', onRoomClosed);

    const params = new URLSearchParams(window.location.search);
    const urlRoom = params.get('room')?.trim().toUpperCase();
    if (urlRoom) {
      setCode(urlRoom);
      lastCodeRef.current = urlRoom;
    }
    if (socket.connected && lastCodeRef.current) {
      socket.emit('joinScreen', { room: lastCodeRef.current });
    }

    return () => {
      stopMelody();
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('screenJoined', onScreenJoined);
      socket.off('roomState', onRoomState);
      socket.off('screenError', onScreenError);
      socket.off('roomClosed', onRoomClosed);
    };
  }, []);

  const handleJoin = (e) => {
    e.preventDefault();
    const cleanCode = code.trim().toUpperCase();
    if (!cleanCode) return;
    setError('');
    lastCodeRef.current = cleanCode;
    getSocket().emit('joinScreen', { room: cleanCode });
  };

  const enableSound = () => {
    unlockAudio();
    setSoundReady(true);
  };

  if (closed) {
    return (
      <div className="min-h-screen bg-slate-950 text-white flex flex-col items-center justify-center gap-4 p-8">
        <h1 className="text-4xl font-extrabold">Session fermée</h1>
        <p className="text-slate-400 text-xl">La partie a été quittée par le téléphone.</p>
        <button
          type="button"
          onClick={() => {
            setClosed(false);
            setError('');
          }}
          className="px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 font-bold text-lg"
        >
          Rejoindre une autre partie
        </button>
      </div>
    );
  }

  if (!joined) {
    return (
      <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center p-6">
        <form onSubmit={handleJoin} className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-3xl p-8 space-y-4">
          <h1 className="text-4xl font-extrabold text-center text-indigo-400">Écran de jeu</h1>
          <p className="text-center text-slate-400">Entre le code affiché sur le téléphone.</p>
          <input
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            maxLength={20}
            placeholder="CODE"
            className="w-full text-center text-4xl font-extrabold tracking-widest px-4 py-4 rounded-2xl bg-slate-800 border border-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
          {error && <p className="text-center text-red-400">{error}</p>}
          <button
            type="submit"
            className="w-full bg-indigo-600 hover:bg-indigo-500 py-4 rounded-2xl font-bold text-xl"
          >
            AFFICHER L&apos;ÉCRAN
          </button>
        </form>
      </div>
    );
  }

  if (!state) {
    return (
      <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center text-2xl">
        Chargement...
      </div>
    );
  }

  const teams = state.teams ?? [];
  const activeTeamData = teams.find((team) => team.id === state.activeTeam);
  const duelWinnerTeam = teams.find((team) => team.id === state.duelWinner);

  let phaseContent = null;

  if (state.phase === 'lobby') {
    phaseContent = (
      <div className="text-center">
        <p className="text-2xl uppercase tracking-[0.3em] text-slate-400">Code de session</p>
        <p className="text-8xl md:text-9xl font-extrabold text-indigo-400 tracking-widest mt-4">
          {state.room}
        </p>
        <p className="text-2xl text-slate-300 mt-6">
          Ouvre <span className="font-mono text-white">/match</span> sur le téléphone pour commencer.
        </p>
      </div>
    );
  } else if (state.phase === 'choose') {
    const owned = new Set(activeTeamData?.points ?? []);
    phaseContent = (
      <div className="text-center w-full max-w-5xl">
        <h1 className="text-5xl md:text-6xl font-extrabold">
          À <span className="text-yellow-300">{activeTeamData?.name}</span> de choisir
        </h1>
        <p className="text-2xl text-slate-400 mt-2">Type de question sur le téléphone…</p>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mt-8">
          {POINT_TYPES.map((point) => (
            <div
              key={point.id}
              className={`rounded-2xl border p-5 text-2xl font-bold ${
                owned.has(point.id)
                  ? 'bg-slate-900 border-slate-800 text-slate-600 line-through'
                  : 'bg-slate-800 border-slate-700 text-white'
              }`}
            >
              <span className="text-4xl block">{point.icon}</span>
              {point.label}
            </div>
          ))}
        </div>
      </div>
    );
  } else if (state.phase === 'question') {
    const info = pointInfo(state.currentPointType);
    phaseContent = (
      <div className="w-full max-w-5xl text-center">
        <h1 className="text-4xl md:text-5xl font-extrabold mb-6">
          <span className="text-yellow-300">{activeTeamData?.name}</span> · {info.icon} {info.label}
        </h1>
        <div className="bg-white text-gray-900 rounded-3xl p-8 md:p-12 shadow-2xl">
          <QuestionBody question={state.question} large />
          <ScreenAudioPlayer question={state.question} soundReady={soundReady} onEnable={enableSound} />
        </div>
      </div>
    );
  } else if (state.phase === 'reveal') {
    const info = pointInfo(state.currentPointType);
    phaseContent = (
      <div className="w-full max-w-5xl text-center">
        <h1 className="text-5xl md:text-6xl font-extrabold">
          <span className="text-yellow-300">{activeTeamData?.name}</span> · {info.icon} {info.label}
        </h1>
        <p className="text-2xl text-slate-300 mt-2">Réponse affichée — validation sur le téléphone…</p>
        <div className="bg-white text-gray-900 rounded-3xl p-8 mt-6 shadow-2xl">
          <AnswerBox answer={state.answer} large />
          <YoutubeReveal url={state.question?.youtubeUrl} />
        </div>
      </div>
    );
  } else if (state.phase === 'result') {
    const result = state.lastResult;
    const team = teams.find((item) => item.id === result?.teamId);
    const info = pointInfo(result?.pointType);
    phaseContent = (
      <div className="w-full max-w-5xl text-center">
        <h1 className={`text-5xl md:text-6xl font-extrabold ${result?.correct ? 'text-green-400' : 'text-red-400'}`}>
          {result?.correct ? '✅ Bonne réponse !' : '❌ Mauvaise réponse'}
        </h1>
        <p className="text-3xl text-slate-300 mt-2">{team?.name}</p>
        <div className="bg-white text-gray-900 rounded-3xl p-8 mt-6 shadow-2xl">
          <AnswerBox answer={state.answer} large />
          <YoutubeReveal url={state.question?.youtubeUrl} />
          <p className="text-2xl font-bold mt-4 text-gray-700">
            {result?.pointAwarded
              ? `Point ${info.icon} ${info.label} gagné !`
              : result?.correct
                ? 'Cette équipe possède déjà ce point.'
                : 'Aucun point.'}
          </p>
        </div>
      </div>
    );
  } else if (state.phase === 'duel_intro') {
    phaseContent = (
      <div className="text-center">
        <h1 className="text-6xl md:text-7xl font-extrabold text-yellow-300">
          ⚔️ C&apos;est l&apos;heure du duel !
        </h1>
        <p className="text-3xl text-slate-300 mt-4">Préparez-vous… la première équipe à répondre gagne</p>
      </div>
    );
  } else if (state.phase === 'duel') {
    phaseContent = (
      <div className="w-full max-w-5xl text-center">
        <h1 className="text-5xl md:text-6xl font-extrabold text-yellow-300">⚔️ DUEL</h1>
        <p className="text-2xl text-slate-300 mt-2">Question commune — le premier à répondre !</p>
        <div className="bg-white text-gray-900 rounded-3xl p-8 md:p-12 mt-6 shadow-2xl">
          <QuestionBody question={state.question} large />
          <ScreenAudioPlayer question={state.question} soundReady={soundReady} onEnable={enableSound} />
        </div>
      </div>
    );
  } else if (state.phase === 'duel_reveal') {
    phaseContent = (
      <div className="w-full max-w-5xl text-center">
        <h1 className="text-5xl md:text-6xl font-extrabold text-yellow-300">⚔️ DUEL</h1>
        <p className="text-2xl text-slate-300 mt-2">Réponse affichée — qui a répondu en premier ?</p>
        <div className="bg-white text-gray-900 rounded-3xl p-8 md:p-12 mt-6 shadow-2xl">
          <QuestionBody question={state.question} large />
          <AnswerBox answer={state.answer} large />
          <YoutubeReveal url={state.question?.youtubeUrl} />
        </div>
      </div>
    );
  } else if (state.phase === 'duel_point') {
    phaseContent = (
      <div className="w-full max-w-5xl text-center">
        <h1 className="text-5xl md:text-6xl font-extrabold text-yellow-300">
          🏆 {duelWinnerTeam?.name} remporte le duel !
        </h1>
        <p className="text-2xl text-slate-300 mt-2">Choisit son point sur le téléphone…</p>
        {state.question && (
          <div className="bg-white text-gray-900 rounded-3xl p-8 md:p-12 mt-6 shadow-2xl">
            <QuestionBody question={state.question} large />
            <YoutubeReveal url={state.question?.youtubeUrl} />
          </div>
        )}
      </div>
    );
  } else if (state.phase === 'duel_result') {
    const result = state.lastResult;
    const info = pointInfo(result?.pointType);
    phaseContent = (
      <div className="w-full max-w-5xl text-center">
        <h1 className="text-5xl md:text-6xl font-extrabold text-yellow-300">
          🏆 {duelWinnerTeam?.name} gagne le duel
        </h1>
        <p className="text-3xl text-slate-300 mt-2">
          Point {info.icon} {info.label} gagné !
        </p>
        <div className="bg-white text-gray-900 rounded-3xl p-8 mt-6 shadow-2xl">
          <AnswerBox answer={state.answer} large />
          <YoutubeReveal url={state.question?.youtubeUrl} />
        </div>
      </div>
    );
  } else if (state.phase === 'ended') {
    phaseContent = (
      <div className="text-center">
        <p className="text-4xl text-slate-400 uppercase tracking-widest">Partie terminée</p>
        <h1 className="text-7xl md:text-8xl font-extrabold text-yellow-300 mt-4">
          🏆 {state.winner?.name ?? 'Égalité'}
        </h1>
        <p className="text-3xl text-slate-300 mt-4">remporte la partie avec 6 points !</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-white p-6 flex flex-col">
      {connectionLost && (
        <div className="bg-yellow-500 text-slate-950 text-center font-bold py-2 rounded-xl mb-3">
          Connexion perdue, tentative de reconnexion...
        </div>
      )}
      <div className="flex items-center justify-between gap-4">
        <span className="text-lg text-slate-400">
          Session <span className="font-bold text-white">{state.room}</span>
        </span>
        <div className="flex items-center gap-2">
          {!soundReady ? (
            <button
              type="button"
              onClick={enableSound}
              className="px-4 py-2 rounded-xl bg-slate-800 border border-slate-700 hover:bg-slate-700 font-semibold"
            >
              🔊 Activer le son
            </button>
          ) : (
            <span className="px-4 py-2 rounded-xl bg-slate-900 border border-slate-800 text-slate-400">
              🔊 Son activé
            </span>
          )}
          <button
            type="button"
            onClick={toggleFullscreen}
            className="px-4 py-2 rounded-xl bg-slate-800 border border-slate-700 hover:bg-slate-700 font-semibold"
          >
            {isFullscreen ? '✕ Quitter le plein écran' : '⛶ Plein écran'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
        {teams.map((team) => (
          <TeamPoints
            key={team.id}
            team={team}
            dark
            large
            active={state.activeTeam === team.id || state.duelWinner === team.id}
          />
        ))}
      </div>

      <div className="flex-1 flex items-center justify-center py-8">
        {phaseContent}
      </div>
    </div>
  );
}
