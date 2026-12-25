# Graph Report - Jeux_site  (2026-12-25)

## Corpus Check
- cluster-only mode — file stats not available

## Summary
- 242 nodes · 459 edges · 12 communities (7 shown, 5 thin omitted)
- Extraction: 95% EXTRACTED · 5% INFERRED · 0% AMBIGUOUS · INFERRED: 23 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `5509a9f1`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- gameEngine.js
- app.js
- seo.js
- ecran/page.jsx
- client/package.json
- server/package.json
- app/layout.jsx
- compilerOptions
- next.config.mjs
- postcss.config.mjs

## God Nodes (most connected - your core abstractions)
1. `pageMetadata()` - 12 edges
2. `ClientAccordion()` - 11 edges
3. `FeatureCard()` - 11 edges
4. `MatchScreenPage()` - 10 edges
5. `MatchPage()` - 8 edges
6. `next` - 8 edges
7. `react` - 8 edges
8. `awardDuelPoint()` - 7 edges
9. `chooseQuestionType()` - 7 edges
10. `startMatch()` - 7 edges

## Surprising Connections (you probably didn't know these)
- `advancePhase()` --calls--> `advanceFromReveal()`  [EXTRACTED]
  server/app.js → server/gameEngine.js
- `broadcastRoom()` --calls--> `getState()`  [EXTRACTED]
  server/app.js → server/gameEngine.js
- `ensureTeamCollections()` --calls--> `getTeamQuestionModel()`  [EXTRACTED]
  server/app.js → server/teamQuestionModel.js
- `main()` --calls--> `getTeamQuestionModel()`  [EXTRACTED]
  server/seedTeamQuestions.js → server/teamQuestionModel.js
- `ArticlesPage()` --calls--> `FeatureCard()`  [EXTRACTED]
  client/src/app/blog/page.jsx → client/src/app/components/FeatureCard.jsx

## Import Cycles
- None detected.

## Communities (12 total, 5 thin omitted)

### Community 0 - "gameEngine.js"
Cohesion: 0.09
Nodes (44): addPlayer(), advanceFromDuel(), advanceFromResult(), advanceFromReveal(), awardDuelPoint(), awardTeamPoint(), beginDuel(), beginQuestion() (+36 more)

### Community 1 - "app.js"
Cohesion: 0.07
Nodes (37): mongoose, advancePhase(), afterHostAction(), app, broadcastRoom(), CATEGORIES, categoryModels, classicDocToTeamQuestion() (+29 more)

### Community 2 - "seo.js"
Cohesion: 0.09
Nodes (21): ArticleActivitesAmis(), metadata, metadata, QuizBenefitsArticle(), CultureGeneraleArticle(), metadata, articles, ArticlesPage() (+13 more)

### Community 3 - "ecran/page.jsx"
Cohesion: 0.17
Nodes (24): activeNodes, getContext(), NOTE_FREQUENCIES, playMelody(), stopMelody(), unlockAudio(), AnswerBox(), POINT_TYPES (+16 more)

### Community 4 - "client/package.json"
Cohesion: 0.11
Nodes (23): dependencies, next@^16.5.3, next-sitemap@^4.2.3, react-dom@^19.0.0, react-toastify@^11.0.3, socket.io-client@^4.8.1, devDependencies, postcss@^8 (+15 more)

### Community 5 - "server/package.json"
Cohesion: 0.11
Nodes (21): cors, dotenv, express, nodemon, socket.io, author, dependencies, cors@^2.8.5 (+13 more)

### Community 6 - "app/layout.jsx"
Cohesion: 0.17
Nodes (11): react@^19.0.0, Footer(), Header(), HomeButton(), JouerPage(), RulesRecap(), metadata, RootLayout() (+3 more)

## Knowledge Gaps
- **5 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `react` connect `app/layout.jsx` to `seo.js`, `ecran/page.jsx`, `client/package.json`?**
  _High betweenness centrality (0.082) - this node is a cross-community bridge._
- **Should `gameEngine.js` be split into smaller, more focused modules?**
  _Cohesion score 0.09219858156028368 - nodes in this community are weakly interconnected._
- **Why does `next` connect `app/layout.jsx` to `seo.js`, `ecran/page.jsx`, `client/package.json`?**
  _High betweenness centrality (0.055) - this node is a cross-community bridge._
- **Should `app.js` be split into smaller, more focused modules?**
  _Cohesion score 0.06763285024154589 - nodes in this community are weakly interconnected._
- **Why does `pageMetadata()` connect `seo.js` to `app/layout.jsx`?**
  _High betweenness centrality (0.029) - this node is a cross-community bridge._
- **Should `seo.js` be split into smaller, more focused modules?**
  _Cohesion score 0.09390243902439024 - nodes in this community are weakly interconnected._
- **Should `client/package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.10507246376811594 - nodes in this community are weakly interconnected._