const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const mongoose = require('mongoose');
const engine = require('./gameEngine');
const { TEAM_QUESTION_COLLECTIONS, getTeamQuestionModel } = require('./teamQuestionModel');
require('dotenv').config();

// Configuration constants
const CONFIG = {
  PORT: process.env.PORT || 5000,
  MONGO_URI: process.env.MONGO_URI,
  ROOM_CLEANUP_DELAY: 10 * 60 * 1000,
  CORS_OPTIONS: {
    origin: ['https://quiz-multijoueur.fr', 'http://localhost:3000'],
    credentials: true,
    methods: ['GET', 'POST'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  },
};

// Initialize Express and Socket.IO
const app = express();
const server = http.createServer(app);
app.use(cors(CONFIG.CORS_OPTIONS));
const io = new Server(server, { cors: CONFIG.CORS_OPTIONS });

async function ensureTeamCollections() {
  const existing = await mongoose.connection.db.listCollections({}, { nameOnly: true }).toArray();
  const names = new Set(existing.map((collection) => collection.name));
  for (const [type, collectionName] of Object.entries(TEAM_QUESTION_COLLECTIONS)) {
    if (names.has(collectionName)) continue;
    await getTeamQuestionModel(type).createCollection();
    console.log(`Collection ${collectionName} créée`);
  }
}

// MongoDB connection
mongoose.connect(CONFIG.MONGO_URI)
  .then(async () => {
    console.log('Connected to MongoDB');
    try {
      await ensureTeamCollections();
    } catch (err) {
      console.error('Création des collections équipes impossible:', err.message);
    }
  })
  .catch((err) => console.error('Failed to connect to MongoDB:', err));

// Quiz schema and models
const quizSchema = new mongoose.Schema({
  question: String,
  answers: [{
    text: String,
    correct: Boolean,
  }],
});

// Create category models using a map for better maintainability
const CATEGORIES = {
  'Culture Générale': 'quiz',
  'Sciences': 'Sciences',
  'Histoire': 'Histoire',
  'Géographie': 'Geographie',
  'Sport': 'sport',
  'Divertissement': 'Divertissement',
};

const categoryModels = Object.fromEntries(
  Object.entries(CATEGORIES).map(([key, value]) => [
    key,
    mongoose.model(value, quizSchema),
  ])
);

const intrusSchema = new mongoose.Schema({
  prompt: String,
  options: [String],
  answerIndex: Number,
});
const intrusModel = mongoose.model('Intru', intrusSchema, 'team_intru');

const rooms = new Map();

function generateAvailableRoomId() {
  for (let attempt = 0; attempt < 1000; attempt += 1) {
    const id = String(Math.floor(1000 + Math.random() * 9000));
    if (!rooms.has(id)) return id;
  }
  return `q${Date.now().toString(36)}`;
}

function isValidCategory(category) {
  return typeof category === 'string' && Object.prototype.hasOwnProperty.call(CATEGORIES, category);
}

function shuffle(items) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

async function loadQuestions(category, limit) {
  const docs = await categoryModels[category].find().lean();
  if (category === 'Culture Générale') {
    const intrusDocs = await intrusModel.find().lean();
    docs.push(...intrusDocs.map(engine.intrusDocToClassicQuestion).filter(Boolean));
  }
  const questions = shuffle(docs).map(engine.normalizeQuestion);
  return limit ? questions.slice(0, limit) : questions;
}

function classicDocToTeamQuestion(doc, index, type) {
  const answers = Array.isArray(doc?.answers) ? doc.answers : [];
  const options = answers.map((answer) => String(answer?.text ?? '').trim());
  const answerIndex = answers.findIndex((answer) => Boolean(answer?.correct));
  const prompt = typeof doc?.question === 'string' ? doc.question.trim() : '';
  if (!prompt || answerIndex < 0 || !options[answerIndex]) return null;

  if (type === 'classique') {
    return {
      id: `classique-${doc._id ?? index}`,
      type: 'classique',
      prompt,
      answer: options[answerIndex],
    };
  }
  if (options.length < 2 || options.some((option) => !option)) return null;
  return {
    id: `qcm-${doc._id ?? index}`,
    type: 'qcm',
    prompt,
    options,
    answerIndex,
  };
}

function normalizeDbTeamQuestion(doc, type) {
  if (!doc || typeof doc.prompt !== 'string' || !doc.prompt.trim()) return null;
  const question = {
    id: String(doc._id ?? `${type}-${doc.prompt}`),
    type,
    prompt: doc.prompt.trim(),
    answer: doc.answer,
  };
  for (const field of ['options', 'answerIndex', 'visual', 'imageUrl', 'melody', 'audioUrl', 'youtubeUrl', 'letters', 'items']) {
    if (doc[field] !== undefined) question[field] = doc[field];
  }

  if (type === 'chronologie') {
    const valid = Array.isArray(question.items) && question.items.length >= 2
      && Array.isArray(question.answer) && question.answer.length === question.items.length;
    return valid ? question : null;
  }
  if (type === 'lettres') {
    const valid = Array.isArray(question.letters) && question.letters.length >= 2
      && typeof question.answer === 'string' && question.answer.trim();
    return valid ? question : null;
  }
  if (type === 'audio') {
    const hasMedia = (typeof question.melody === 'string' && question.melody.trim())
      || (typeof question.audioUrl === 'string' && question.audioUrl.trim())
      || (typeof question.youtubeUrl === 'string' && question.youtubeUrl.trim());
    return typeof question.answer === 'string' && question.answer.trim() && hasMedia
      ? question
      : null;
  }
  if (type === 'visuelle') {
    const hasMedia = Boolean(question.visual)
      || (typeof question.imageUrl === 'string' && question.imageUrl.trim());
    return typeof question.answer === 'string' && question.answer.trim() && hasMedia
      ? question
      : null;
  }
  return typeof question.answer === 'string' && question.answer.trim() ? question : null;
}

function teamQuestionError(message) {
  const err = new Error(message);
  err.userMessage = message;
  return err;
}

async function loadTeamQuestionBank() {
  if (mongoose.connection.readyState !== 1) {
    throw teamQuestionError('Connexion à la base de données indisponible.');
  }

  const bank = {};
  try {
    // Classique et QCM : on reprend les questions des collections du mode classique
    // (Culture Générale, Sciences, Histoire, Géographie, Sport, Divertissement).
    const classicDocs = (await Promise.all(
      Object.values(categoryModels).map((model) => model.find().lean())
    )).flat();
    const classique = shuffle(
      classicDocs.map((doc, index) => classicDocToTeamQuestion(doc, index, 'classique')).filter(Boolean)
    );
    if (classique.length) bank.classique = classique;
    const qcm = shuffle(
      classicDocs.map((doc, index) => classicDocToTeamQuestion(doc, index, 'qcm')).filter(Boolean)
    );
    if (qcm.length) bank.qcm = qcm;

    const intrusDocs = await intrusModel.find().lean();
    const intrusQcm = intrusDocs
      .map(engine.intrusDocToClassicQuestion)
      .filter(Boolean)
      .map((doc, index) => classicDocToTeamQuestion(doc, index, 'qcm'))
      .filter(Boolean);
    if (intrusQcm.length) bank.qcm = shuffle([...(bank.qcm ?? []), ...intrusQcm]);

    // Autres modes : une collection dédiée par type.
    await Promise.all(
      engine.TEAM_POINT_TYPES.filter((type) => !['classique', 'qcm'].includes(type)).map(async (type) => {
        const Model = getTeamQuestionModel(type);
        if (!Model) return;
        const docs = await Model.find().lean();
        const questions = shuffle(
          docs.map((doc) => normalizeDbTeamQuestion(doc, type)).filter(Boolean)
        );
        if (questions.length) bank[type] = questions;
      })
    );
  } catch (err) {
    console.error('Erreur chargement questions équipes MongoDB:', err.message);
    throw teamQuestionError('Impossible de charger les questions depuis la base de données.');
  }

  const missing = engine.TEAM_POINT_TYPES.filter((type) => !bank[type]?.length);
  if (missing.length) {
    throw teamQuestionError(`Aucune question disponible pour : ${missing.join(', ')}.`);
  }
  return bank;
}

function screenChannel(roomId) {
  return `screens:${roomId}`;
}

function broadcastRoom(room) {
  for (const player of room.players) {
    if (player.connected && player.socketId) {
      io.to(player.socketId).emit('roomState', engine.getState(room, player.token));
    }
  }
  if (room.mode === 'team') {
    io.to(screenChannel(room.id)).emit('roomState', engine.getState(room, null));
  }
}

function emitToRoom(room, event, payload) {
  for (const player of room.players) {
    if (player.connected && player.socketId) {
      io.to(player.socketId).emit(event, payload);
    }
  }
}

function destroyRoom(room) {
  if (room.timer) clearTimeout(room.timer);
  if (room.endTimer) clearTimeout(room.endTimer);
  if (room.cleanupTimer) clearTimeout(room.cleanupTimer);
  room.timer = null;
  room.endTimer = null;
  room.cleanupTimer = null;
  io.to(screenChannel(room.id)).emit('roomClosed');
  rooms.delete(room.id);
}

function scheduleCleanup(room, delay = CONFIG.ROOM_CLEANUP_DELAY) {
  if (room.cleanupTimer) clearTimeout(room.cleanupTimer);
  room.cleanupTimer = setTimeout(() => destroyRoom(room), delay);
}

function schedulePhase(room) {
  if (room.timer) clearTimeout(room.timer);
  const delay = room.phaseEndsAt ? Math.max(0, room.phaseEndsAt - Date.now()) : 0;
  room.timer = setTimeout(() => {
    room.timer = null;
    try {
      advancePhase(room);
    } catch (err) {
      console.error('advancePhase error:', err);
    }
  }, delay);
}

function advancePhase(room) {
  if (!rooms.has(room.id) || room.mode !== 'solo') return;

  let result;
  switch (room.phase) {
    case 'question':
      result = engine.closeQuestion(room);
      break;
    case 'reveal':
      result = engine.advanceFromReveal(room);
      break;
    default:
      return;
  }

  if (result?.error) {
    console.error('advancePhase engine error:', result.error);
    return;
  }

  broadcastRoom(room);
  if (room.phase === 'ended') {
    room.endTimer = setTimeout(() => destroyRoom(room), CONFIG.ROOM_CLEANUP_DELAY);
    return;
  }
  schedulePhase(room);
}

function leaveRoom(socket) {
  const data = socket.data || {};
  if (!data.roomId || !data.token) return;
  const room = rooms.get(data.roomId);
  const { token, roomId } = data;
  const socketId = socket.id;
  socket.data = {};
  if (!room) return;

  const player = room.players.find((entry) => entry.token === token);
  // Connexion remplacée par un nouvel onglet/appareil : l'ancien socket ne touche pas au joueur.
  if (!player || (player.socketId && player.socketId !== socketId)) return;

  const result = engine.disconnectPlayer(room, token);
  if (result.isEmpty) {
    if (room.mode === 'team') {
      // On garde la room pour que le téléphone puisse se reconnecter et l'écran rester affiché.
      broadcastRoom(room);
      scheduleCleanup(room);
    } else {
      destroyRoom(room);
    }
    return;
  }
  broadcastRoom(room);
}

function getHostTeamRoom(socket) {
  const { roomId, token } = socket.data || {};
  const room = rooms.get(roomId);
  if (!room || room.mode !== 'team') return null;
  if (room.hostToken !== token) {
    socket.emit('error', "Action réservée au téléphone animateur.");
    return null;
  }
  return room;
}

function afterHostAction(socket, room, result) {
  if (result?.error) {
    socket.emit('error', result.error);
    return;
  }
  broadcastRoom(room);
  if (room.phase === 'ended') {
    scheduleCleanup(room);
  }
}

// Socket.IO event handlers
io.on('connection', (socket) => {
  socket.on('joinRoom', async (payload) => {
    const roomId = typeof payload?.room === 'string' ? payload.room.trim() : '';
    const token = typeof payload?.token === 'string' ? payload.token : '';
    const mode = payload?.mode === 'team' ? 'team' : 'solo';
    const name = payload?.name;

    if (!/^[A-Za-z0-9_-]{1,20}$/.test(roomId)) {
      socket.emit('error', 'Numéro de session invalide.');
      return;
    }
    if (token.length < 8 || token.length > 64) {
      socket.emit('error', 'Jeton joueur invalide.');
      return;
    }

    if (socket.data?.roomId && socket.data.roomId !== roomId) {
      leaveRoom(socket);
    }

    let room = rooms.get(roomId);
    if (room) {
      const isClassicTaken = mode === 'solo' && (
        room.mode !== 'solo'
        || (room.phase !== 'lobby' && !room.players.some((player) => player.token === token))
      );
      if (isClassicTaken) {
        const suggested = generateAvailableRoomId();
        socket.emit('roomSuggestion', {
          room: suggested,
          message: `Numéro déjà pris — numéro disponible proposé : ${suggested}`,
        });
        return;
      }
      if (room.mode !== mode) {
        socket.emit('error', mode === 'team' ? 'Cette session est une partie solo.' : 'Cette session est un match par équipes.');
        return;
      }
      if (mode === 'team' && room.hostToken !== token) {
        socket.emit('error', 'Cette partie est contrôlée par un autre téléphone.');
        return;
      }
    } else {
      if (mode === 'team' && !payload?.create) {
        socket.emit('error', "Cette partie n'existe pas. Vérifiez le numéro de session.");
        return;
      }
      if (mode === 'solo' && !isValidCategory(payload?.category)) {
        socket.emit('error', 'Catégorie invalide.');
        return;
      }

      const created = engine.createRoom({
        id: roomId,
        mode,
        hostToken: token,
        category: mode === 'solo' ? payload?.category : undefined,
        teamConfig: mode === 'team' ? payload?.teamConfig : undefined,
      });
      if (created.error) {
        socket.emit('error', created.error);
        return;
      }
      room = created.room;
      rooms.set(roomId, room);
    }

    const joined = engine.addPlayer(room, { token, name, team: payload?.team });
    if (joined.error) {
      if (room.phase === 'lobby' && room.players.length === 0) destroyRoom(room);
      socket.emit('error', joined.error);
      return;
    }

    if (room.mode === 'team' && room.cleanupTimer) {
      clearTimeout(room.cleanupTimer);
      room.cleanupTimer = null;
    }
    joined.player.socketId = socket.id;
    socket.data = { roomId, token };
    socket.emit('roomJoined');
    broadcastRoom(room);

    if (!joined.reconnected && room.mode !== 'team') {
      emitToRoom(room, 'message', `${joined.player.name} a rejoint la partie!`);
    }
  });

  socket.on('joinScreen', (payload) => {
    const roomId = typeof payload?.room === 'string' ? payload.room.trim() : '';
    if (!/^[A-Za-z0-9_-]{1,20}$/.test(roomId)) {
      socket.emit('screenError', 'Code de session invalide.');
      return;
    }
    const room = rooms.get(roomId);
    if (!room || room.mode !== 'team') {
      socket.emit('screenError', "Aucune partie trouvée pour ce code.");
      return;
    }
    socket.data = { roomId, screen: true };
    socket.join(screenChannel(roomId));
    socket.emit('screenJoined');
    socket.emit('roomState', engine.getState(room, null));
  });

  socket.on('leaveRoom', () => {
    leaveRoom(socket);
  });

  socket.on('startGame', async () => {
    const { roomId, token } = socket.data || {};
    const room = rooms.get(roomId);
    if (!room) return;
    if (room.hostToken !== token) {
      socket.emit('error', "Seul l'hôte peut lancer la partie.");
      return;
    }
    if (room.phase !== 'lobby' || room.starting) return;

    if (room.mode === 'team') {
      room.starting = true;
      try {
        const questionBank = await loadTeamQuestionBank();
        if (!rooms.has(roomId)) return;
        const result = engine.startMatch(room, { questionBank });
        room.starting = false;
        if (result.error) {
          socket.emit('error', result.error);
          return;
        }
        afterHostAction(socket, room, result);
      } catch (err) {
        room.starting = false;
        console.error('Error loading team questions:', err);
        socket.emit('error', err.userMessage || 'Impossible de charger les questions.');
      }
      return;
    }

    room.starting = true;
    try {
      const questions = await loadQuestions(room.category);
      if (!questions.length) {
        room.starting = false;
        socket.emit('error', 'Aucune question disponible pour cette catégorie.');
        return;
      }
      const roundsData = [{ category: room.category, questions }];

      if (!rooms.has(roomId)) return;
      const result = engine.startMatch(room, roundsData);
      room.starting = false;
      if (result.error) {
        socket.emit('error', result.error);
        return;
      }
      broadcastRoom(room);
      schedulePhase(room);
    } catch (err) {
      room.starting = false;
      console.error('Error fetching questions:', err);
      socket.emit('error', 'Impossible de charger les questions.');
    }
  });

  socket.on('chooseQuestionType', (payload) => {
    const room = getHostTeamRoom(socket);
    if (!room) return;
    afterHostAction(socket, room, engine.chooseQuestionType(room, payload?.type));
  });

  socket.on('revealQuestion', () => {
    const room = getHostTeamRoom(socket);
    if (!room) return;
    afterHostAction(socket, room, engine.revealQuestion(room));
  });

  socket.on('validateAnswer', (payload) => {
    const room = getHostTeamRoom(socket);
    if (!room) return;
    afterHostAction(socket, room, engine.validateAnswer(room, payload?.correct));
  });

  socket.on('advanceFromResult', () => {
    const room = getHostTeamRoom(socket);
    if (!room) return;
    afterHostAction(socket, room, engine.advanceFromResult(room));
  });

  socket.on('beginDuel', () => {
    const room = getHostTeamRoom(socket);
    if (!room) return;
    afterHostAction(socket, room, engine.beginDuel(room));
  });

  socket.on('revealDuel', () => {
    const room = getHostTeamRoom(socket);
    if (!room) return;
    afterHostAction(socket, room, engine.revealDuel(room));
  });

  socket.on('relaunchDuel', () => {
    const room = getHostTeamRoom(socket);
    if (!room) return;
    afterHostAction(socket, room, engine.relaunchDuel(room));
  });

  socket.on('chooseDuelWinner', (payload) => {
    const room = getHostTeamRoom(socket);
    if (!room) return;
    afterHostAction(socket, room, engine.chooseDuelWinner(room, payload?.teamId));
  });

  socket.on('awardDuelPoint', (payload) => {
    const room = getHostTeamRoom(socket);
    if (!room) return;
    afterHostAction(socket, room, engine.awardDuelPoint(room, payload?.pointType));
  });

  socket.on('advanceFromDuel', () => {
    const room = getHostTeamRoom(socket);
    if (!room) return;
    afterHostAction(socket, room, engine.advanceFromDuel(room));
  });

  socket.on('submitAnswer', (payload) => {
    const { roomId, token } = socket.data || {};
    const room = rooms.get(roomId);
    if (!room) return;

    const answerIndex = payload && typeof payload === 'object' ? payload.answerIndex : payload;
    const result = engine.submitAnswer(room, token, answerIndex);
    if (result.error) {
      socket.emit('error', result.error);
      return;
    }
    if (result.duplicate) return;

    if (result.allAnswered) {
      if (room.timer) clearTimeout(room.timer);
      room.timer = null;
      const closed = engine.closeQuestion(room);
      if (closed.error) return;
      broadcastRoom(room);
      schedulePhase(room);
      return;
    }
    broadcastRoom(room);
  });

  socket.on('disconnect', () => {
    leaveRoom(socket);
  });
});

// Express routes
app.get('/', (req, res) => {
  res.send('Bienvenue sur le serveur de jeu!');
});

server.listen(CONFIG.PORT, () => {
  console.log(`Server is running on port ${CONFIG.PORT}`);
});
