# Graph Report - Jeux_site  (2027-01-01)

## Corpus Check
- 50 files · ~202,561 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 7 file(s) not represented in the graph (top: (none) 2, .ico 2, .xml 2)

## Summary
- 245 nodes · 464 edges · 12 communities (7 shown, 5 thin omitted)
- Extraction: 95% EXTRACTED · 5% INFERRED · 0% AMBIGUOUS · INFERRED: 24 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `5875cbf6`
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
8. `startMatch()` - 7 edges
9. `chooseQuestionType()` - 7 edges
10. `awardDuelPoint()` - 7 edges

## Surprising Connections (you probably didn't know these)
- `ensureTeamCollections()` --calls--> `getTeamQuestionModel()`  [EXTRACTED]
  server/app.js → server/teamQuestionModel.js
- `loadTeamQuestionBank()` --calls--> `getTeamQuestionModel()`  [EXTRACTED]
  server/app.js → server/teamQuestionModel.js
- `broadcastRoom()` --calls--> `getState()`  [EXTRACTED]
  server/app.js → server/gameEngine.js
- `advancePhase()` --calls--> `advanceFromReveal()`  [EXTRACTED]
  server/app.js → server/gameEngine.js
- `main()` --calls--> `getTeamQuestionModel()`  [EXTRACTED]
  server/seedTeamQuestions.js → server/teamQuestionModel.js

## Import Cycles
- None detected.

## Communities (12 total, 5 thin omitted)

### Community 0 - "gameEngine.js"
Cohesion: 0.09
Nodes (45): addPlayer(), advanceFromDuel(), advanceFromResult(), advanceFromReveal(), awardDuelPoint(), awardTeamPoint(), beginDuel(), beginQuestion() (+37 more)

### Community 1 - "app.js"
Cohesion: 0.08
Nodes (30): advancePhase(), afterHostAction(), app, broadcastRoom(), CATEGORIES, categoryModels, classicDocToTeamQuestion(), CONFIG (+22 more)

### Community 2 - "seo.js"
Cohesion: 0.09
Nodes (21): ArticleActivitesAmis(), metadata, metadata, QuizBenefitsArticle(), CultureGeneraleArticle(), metadata, articles, ArticlesPage() (+13 more)

### Community 3 - "ecran/page.jsx"
Cohesion: 0.16
Nodes (26): react-toastify@^11.0.3, activeNodes, getContext(), NOTE_FREQUENCIES, playMelody(), stopMelody(), unlockAudio(), AnswerBox() (+18 more)

### Community 4 - "client/package.json"
Cohesion: 0.11
Nodes (21): dependencies, next@^16.5.3, next-sitemap@^4.2.3, react-dom@^19.0.0, socket.io-client@^4.8.1, devDependencies, postcss@^8, tailwindcss@^3.4.1 (+13 more)

### Community 5 - "server/package.json"
Cohesion: 0.08
Nodes (30): cors, dotenv, express, mongoose, nodemon, socket.io, ensureTeamCollections(), author (+22 more)

### Community 6 - "app/layout.jsx"
Cohesion: 0.17
Nodes (11): react@^19.0.0, Footer(), Header(), HomeButton(), JouerPage(), RulesRecap(), metadata, RootLayout() (+3 more)

## Knowledge Gaps
- **5 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `react` connect `app/layout.jsx` to `seo.js`, `ecran/page.jsx`, `client/package.json`?**
  _High betweenness centrality (0.080) - this node is a cross-community bridge._
- **Should `gameEngine.js` be split into smaller, more focused modules?**
  _Cohesion score 0.09098639455782313 - nodes in this community are weakly interconnected._
- **Why does `next` connect `app/layout.jsx` to `seo.js`, `ecran/page.jsx`, `client/package.json`?**
  _High betweenness centrality (0.054) - this node is a cross-community bridge._
- **Should `app.js` be split into smaller, more focused modules?**
  _Cohesion score 0.08253968253968254 - nodes in this community are weakly interconnected._
- **Why does `pageMetadata()` connect `seo.js` to `app/layout.jsx`?**
  _High betweenness centrality (0.028) - this node is a cross-community bridge._
- **Should `seo.js` be split into smaller, more focused modules?**
  _Cohesion score 0.09390243902439024 - nodes in this community are weakly interconnected._
- **Should `client/package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.11255411255411256 - nodes in this community are weakly interconnected._