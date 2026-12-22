'use client';

export const POINT_TYPES = [
  {
    id: 'classique',
    label: 'Classique',
    icon: '❓',
    badge: 'bg-amber-100 text-amber-800 border-amber-300',
  },
  {
    id: 'visuelle',
    label: 'Visuelle',
    icon: '🖼️',
    badge: 'bg-sky-100 text-sky-800 border-sky-300',
  },
  {
    id: 'audio',
    label: 'Audio',
    icon: '🎵',
    badge: 'bg-fuchsia-100 text-fuchsia-800 border-fuchsia-300',
  },
  {
    id: 'qcm',
    label: 'Choix multiple',
    icon: '✅',
    badge: 'bg-emerald-100 text-emerald-800 border-emerald-300',
  },
  {
    id: 'chronologie',
    label: 'Chronologie',
    icon: '⏳',
    badge: 'bg-orange-100 text-orange-800 border-orange-300',
  },
  {
    id: 'lettres',
    label: 'Lettres',
    icon: '🔤',
    badge: 'bg-violet-100 text-violet-800 border-violet-300',
  },
];

export function pointInfo(type) {
  return POINT_TYPES.find((point) => point.id === type) ?? {
    id: type,
    label: type || 'Point',
    icon: '⭐',
    badge: 'bg-gray-100 text-gray-700 border-gray-300',
  };
}

export function TeamPoints({ team, active, dark = false, large = false }) {
  const owned = new Set(team.points);
  return (
    <div
      className={`rounded-2xl p-3 border ${
        dark ? 'bg-white/10 border-white/15' : 'bg-white border-gray-200'
      } ${active ? 'ring-4 ring-yellow-400' : ''}`}
    >
      <div className="flex items-baseline justify-between gap-3">
        <span className={`font-bold truncate ${large || dark ? 'text-2xl md:text-3xl' : 'text-lg'} ${dark ? 'text-white' : 'text-gray-800'}`}>
          {team.name}
        </span>
        <span className={`font-extrabold ${large || dark ? 'text-3xl md:text-4xl' : 'text-2xl'} ${dark ? 'text-yellow-300' : 'text-indigo-600'}`}>
          {team.score}/6
        </span>
      </div>
      <div className={`flex flex-wrap gap-1.5 mt-2 ${large ? 'text-base' : 'text-xs'}`}>
        {POINT_TYPES.map((point) => (
          <span
            key={point.id}
            className={`px-2 py-1 rounded-lg border font-medium ${
              owned.has(point.id)
                ? point.badge
                : dark
                  ? 'bg-white/5 text-white/30 border-white/10'
                  : 'bg-gray-100 text-gray-400 border-gray-200'
            }`}
          >
            {point.icon} {point.label}
          </span>
        ))}
      </div>
    </div>
  );
}

export function AnswerBox({ answer, dark = false, large = false }) {
  if (!answer) return null;
  return (
    <div className={`mt-4 rounded-xl border-2 px-4 py-3 text-center ${dark ? 'border-green-400/60 bg-green-500/15 text-green-200' : 'border-green-300 bg-green-50 text-green-800'}`}>
      <p className={`uppercase tracking-wide opacity-70 ${large ? 'text-sm' : 'text-xs'}`}>Réponse attendue</p>
      <p className={`font-bold ${large ? 'text-2xl md:text-4xl' : 'text-xl'}`}>{answer}</p>
    </div>
  );
}

export function QuestionBody({ question, large = false }) {
  if (!question) return null;
  const info = pointInfo(question.type);

  return (
    <div className="w-full">
      <div className="flex justify-center mb-4">
        <span className={`px-3 py-1 rounded-full border font-semibold ${info.badge} ${large ? 'text-lg' : 'text-sm'}`}>
          {info.icon} {info.label}
        </span>
      </div>
      <p className={`text-center font-bold text-gray-900 ${large ? 'text-3xl md:text-5xl leading-tight' : 'text-xl leading-snug'}`}>
        {question.prompt}
      </p>

      {question.imageUrl ? (
        <div className="flex justify-center my-6">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={question.imageUrl}
            alt={question.prompt}
            className={`rounded-2xl object-contain ${large ? 'max-h-[55vh] max-w-full' : 'max-h-64 max-w-full'}`}
          />
        </div>
      ) : question.visual && (
        <div className={`text-center leading-none my-6 ${large ? 'text-[9rem] md:text-[13rem]' : 'text-8xl'}`}>
          {question.visual}
        </div>
      )}

      {question.options && (
        <ul className={`mt-6 space-y-3 ${large ? 'text-2xl md:text-4xl' : 'text-lg'}`}>
          {question.options.map((option, index) => (
            <li key={index} className={`flex items-center gap-3 rounded-xl border px-4 py-3 ${large ? 'bg-white text-gray-900 border-gray-300' : 'bg-gray-50 text-gray-800 border-gray-200'}`}>
              <span className={`font-extrabold ${large ? 'text-yellow-500' : 'text-indigo-600'}`}>
                {String.fromCharCode(65 + index)}.
              </span>
              <span>{option}</span>
            </li>
          ))}
        </ul>
      )}

      {question.items && (
        <ul className={`mt-6 space-y-2 ${large ? 'text-2xl md:text-3xl' : 'text-lg'}`}>
          {question.items.map((item, index) => (
            <li key={index} className={`flex items-center gap-3 rounded-xl border px-4 py-2 ${large ? 'bg-white text-gray-900 border-gray-300' : 'bg-gray-50 text-gray-800 border-gray-200'}`}>
              <span className={`font-extrabold ${large ? 'text-yellow-500' : 'text-indigo-600'}`}>
                {String.fromCharCode(65 + index)}.
              </span>
              <span>{item}</span>
            </li>
          ))}
        </ul>
      )}

      {question.letters && (
        <div className="flex flex-wrap justify-center gap-2 mt-6">
          {question.letters.map((letter, index) => (
            <span
              key={index}
              className={`inline-flex items-center justify-center rounded-xl border-2 font-extrabold ${
                large
                  ? 'w-16 h-20 md:w-24 md:h-28 text-4xl md:text-6xl bg-white text-gray-900 border-gray-300'
                  : 'w-12 h-14 text-2xl bg-gray-50 text-gray-800 border-gray-300'
              }`}
            >
              {letter}
            </span>
          ))}
        </div>
      )}

      {(question.audioUrl || question.youtubeUrl || question.melody) && !large && (
        <p className="mt-4 text-center text-sm text-gray-500">🎧 Le son est diffusé sur l&apos;écran.</p>
      )}
    </div>
  );
}
