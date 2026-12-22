'use strict';

// Importe les questions d'exemple du mode 2 équipes (hors QCM) dans leurs collections MongoDB.
// Les QCM sont repris directement des collections du mode classique.
// Usage : node seedTeamQuestions.js

const mongoose = require('mongoose');
require('dotenv').config();
const { getTeamQuestionModel } = require('./teamQuestionModel');
const TEAM_QUESTIONS = require('./teamQuestions');

async function main() {
  if (!process.env.MONGO_URI) throw new Error('MONGO_URI manquant.');
  await mongoose.connect(process.env.MONGO_URI);

  let inserted = 0;
  for (const [type, questions] of Object.entries(TEAM_QUESTIONS)) {
    if (type === 'qcm') continue;
    const Model = getTeamQuestionModel(type);
    if (!Model) continue;
    for (const question of questions) {
      const { id: _ignored, ...payload } = question;
      const result = await Model.updateOne(
        { prompt: question.prompt, answer: question.answer },
        { $setOnInsert: payload },
        { upsert: true }
      );
      if (result.upsertedCount) inserted += 1;
    }
  }
  console.log(`${inserted} question(s) ajoutée(s) dans les collections team_*.`);
}

main()
  .catch((err) => {
    console.error('Seed impossible :', err.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
