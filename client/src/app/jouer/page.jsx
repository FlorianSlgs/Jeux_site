'use client';

import { useState } from 'react';
import Link from 'next/link';

function RulesRecap({ onBack }) {
  return (
    <div className="bg-white rounded-2xl shadow-md p-6 md:p-8 w-full max-w-2xl">
      <h1 className="text-3xl font-bold text-center text-indigo-600">Mode par équipes</h1>
      <p className="text-center text-sm text-gray-500 mt-1">
        1 téléphone animateur + 1 grand écran.
      </p>

      <ul className="mt-6 bg-gray-50 rounded-xl p-4 text-gray-700 space-y-1 list-disc pl-8">
        <li>2 équipes à tour de rôle, chacune choisit un type de question (classique, visuelle, audio, QCM, chronologie, lettres).</li>
        <li>Bonne réponse = le point de ce type, une seule fois par équipe.</li>
        <li>Première équipe à obtenir les 6 points gagne.</li>
      </ul>

      <div className="grid grid-cols-2 gap-3 mt-6">
        <Link
          href="/match"
          className="text-center bg-green-600 text-white py-3 rounded-xl hover:bg-green-700 font-bold"
        >
          📱 Téléphone de contrôle
        </Link>
        <Link
          href="/match/ecran"
          className="text-center bg-indigo-600 text-white py-3 rounded-xl hover:bg-indigo-700 font-bold"
        >
          🖥️ Écran de quiz
        </Link>
      </div>
      <button
        type="button"
        onClick={onBack}
        className="w-full bg-gray-200 text-gray-700 py-2 rounded-xl hover:bg-gray-300 mt-2"
      >
        Retour
      </button>
    </div>
  );
}

export default function JouerPage() {
  const [mode, setMode] = useState(null);

  return (
    <div className="min-h-screen bg-gray-200 flex items-center justify-center p-4">
      {mode === 'team' ? (
        <RulesRecap onBack={() => setMode(null)} />
      ) : (
        <div className="w-full max-w-2xl">
          <h1 className="text-4xl font-bold text-center text-indigo-600 mb-2">Choisissez votre jeu</h1>
          <p className="text-center text-gray-600 mb-8">Comment souhaitez-vous jouer ?</p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Link
              href="/categories"
              className="bg-white rounded-2xl shadow-md p-6 text-center hover:shadow-lg transition-shadow"
            >
              <span className="text-5xl block">🎯</span>
              <h2 className="text-2xl font-bold text-indigo-600 mt-3">Jeu classique</h2>
              <p className="text-gray-600 mt-2">Chaque joueur répond sur son téléphone. Premier à 5 points.</p>
            </Link>
            <button
              type="button"
              onClick={() => setMode('team')}
              className="bg-white rounded-2xl shadow-md p-6 text-center hover:shadow-lg transition-shadow"
            >
              <span className="text-5xl block">⚔️</span>
              <h2 className="text-2xl font-bold text-indigo-600 mt-3">Par équipes</h2>
              <p className="text-gray-600 mt-2">2 équipes, un téléphone animateur et un grand écran. Premier à 6 points.</p>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
