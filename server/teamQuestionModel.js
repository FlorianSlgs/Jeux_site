const mongoose = require('mongoose');

// Une collection MongoDB par mode de question (le QCM vient des collections du mode classique).
const TEAM_QUESTION_COLLECTIONS = {
  visuelle: 'team_visuelle',
  audio: 'team_audio',
  chronologie: 'team_chronologie',
  lettres: 'team_lettres',
};

const teamQuestionSchema = new mongoose.Schema({
  type: { type: String, index: true },
  prompt: { type: String, required: true },
  answer: mongoose.Schema.Types.Mixed,
  options: [String],
  answerIndex: Number,
  visual: String,
  imageUrl: String,
  melody: String,
  audioUrl: String,
  youtubeUrl: String,
  letters: [String],
  items: [String],
});

function getTeamQuestionModel(type) {
  const collection = TEAM_QUESTION_COLLECTIONS[type];
  if (!collection) return null;
  const modelName = `TeamQuestion_${type}`;
  if (mongoose.models[modelName]) return mongoose.models[modelName];
  return mongoose.model(modelName, teamQuestionSchema, collection);
}

module.exports = { TEAM_QUESTION_COLLECTIONS, getTeamQuestionModel };
