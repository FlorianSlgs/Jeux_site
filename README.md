# 🎯 Quiz Multijoueur Temps Réel

Application **Next.js** + **Express (Node.js)** pour jouer à des quiz multijoueur en direct via **Socket.IO**.
Stockage des questions avec **MongoDB**.

---

## 🚀 Fonctionnalités

* Quiz solo en temps réel (premier à 5 points)
* Mode **match 2 équipes** avec manches configurables (catégorie + nombre de questions)
* Classements et scores en direct
* Reconnexion des joueurs par jeton (localStorage)
* Pages vitrine statiques (SSG) + jeu en SPA côté client

---

## 📂 Structure

```
client/   → Frontend Next.js (pages SSG + /quiz et /match en composants client)
server/   → Backend Express + Socket.IO
  app.js             → Transport Socket.IO, accès MongoDB, timers
  gameEngine.js      → Moteur de jeu pur (état des rooms, phases, scores)
  gameEngine.test.js → Tests du moteur (node --test)
```

---

## 🛠️ Prérequis

* Node.js ≥ 20.19
* MongoDB (local ou Atlas)

---

## ⚙️ Installation & Lancement

```bash
git clone https://github.com/<user>/<projet>.git
cd <projet>

# Dépendances
cd client && npm install
cd ../server && npm install

# Développement
cd client && npm run dev     # Frontend : http://localhost:3000
cd server && npm run dev     # Backend : http://localhost:5000

# Tests du moteur de jeu
cd server && npm test
```

---

## 🌐 Déploiement

* **Frontend** : Vercel ou CDN (pages générées statiquement au build)
* **Backend** : Render, Railway, Fly.io ou VPS (process Node long-lived obligatoire pour Socket.IO, pas de serverless)
* Configurer `MONGO_URI`, `PORT` et `NEXT_PUBLIC_API_URL`

---

## ⚡ Stack

* Next.js • React
* Express • Socket.IO
* MongoDB • Mongoose
* Node.js

---

## 📜 Licence

MIT
