# The Tile Club
A local-first word-board game for two, three or four players. GitHub Pages hosts the static app; matches and private dictionaries stay on the device.

## 1.7.0
- Enter the Grand Championship for three knockout rounds against seven club rivals, including Lin. Ties are replayed. Simulated fixtures use the rivals’ skill levels and stay out of personal records. The championship has its own saved bracket and trophy cabinet and does not count toward the monthly cup.
- Win the final to unlock three laurel portraits and the Midnight and Imperial boards.
- Rivals comment on past encounters, high-scoring turns and close results. Game settings → Table atmosphere controls comments, the pause before computer moves (1–30 seconds), and optional piano and fireplace loops. Both loops default to off.
- New tile, shuffle, score and celebration effects respect reduced motion. Full backups include the bracket and atmosphere settings.

## 1.6.0
- Edit your display name, portrait and title on Home. Your club history follows the profile.
- The Club Gazette updates throughout the week, beginning Monday in local time. Browse earlier editions, personal records and head-to-head results against each rival.
- Pass & Play supports two to four people on one device. Reveal a rack after passing the device. The separate shared table has its own history and does not count toward club records or cups. Full backups include the profile, shared games and racks. Keep backup files private.
- Choose Walnut or Mahogany. Finish a club match for Rosewood and solve three daily challenges for Ivory. All four finishes follow the light or dark setting.

## 1.5.0
- Solve a seven-letter anagram every day. Any matching Club English word counts. The puzzle changes at local midnight, with up to four hints.
- The first six finished matches of each calendar month decide the club championship. A win earns three points and shared first earns one. Outright wins break ties, then the leaders share the trophy. Practice and daily challenges are separate.
- Seven achievements track match milestones, daily puzzles and trophies. Archived matches count retroactively. Full device backups include solved days and the sound setting.
- Turn tile clicks and victory chimes on or off under Game settings. Both sounds are available offline.

## 1.4.1
- The app opens on Home. Resume shows the players, scores and next turn. Other unfinished games are available under Tables.
- All seven seats have portraits, including offline and on small screens.

## 1.4.0
- Tap the club title to go home. View total points, best score, match history, league standings and saved tables. Practice is excluded from match statistics.
- At the end of a game, choose Next game to change the format or rivals, Rematch to keep the lineup, or Exit to home. Game options reopens these choices from the finished board.

## 1.3.0
- Choose one, two or three of six rivals for a new game. Mira builds her rack, Hugo targets premiums and Nell prefers compact plays. Difficulty is saved separately for each player.
- Under Settings → Dictionary, switch between Club English, ENABLE and a private import. Club English remains the default. ENABLE and imports use the local search trie for both play and review.
- The optional [ENABLE1 list](https://github.com/dolph/dictionary/blob/233d25a56b9ac8bef906916ccf091a976995cce0/enable1.txt) is public domain. The game includes its 168,551 entries of 2–15 letters, uppercased. It predates modern additions such as QI and ZA and contains some offensive terms.
- For individual online checks, [Word Judge](https://wordjudge.me/?logo=nassc) offers the [school championship list](https://www.scrabblechampionship.com/lexicon). Choose NASSC for OSPD7 plus seven extra words. The game does not send any words to Word Judge.

## 1.2.1
- Computer players wait 15 seconds before each move.
- The game checks for updates on launch and when returning to a saved, idle board. A complete offline copy remains available if the network fails.

## 1.2
- Wolges WebAssembly accelerates move generation for Balanced, Competitive, Advanced, Expert and match review. The Club still controls scoring, tile draws and all table rules. Beginner and Casual retain the gentler original search; the original trie also handles private dictionaries and engine failures.
- Balanced sits between Casual and Competitive, aiming around 75% of the best available raw score. Existing saved settings and games are retained.
- Offline files, including the licensed engine and Club English graph, are cached together. The engine's licence and provenance are in engine/README.md and engine/LICENSE.txt.

Run the local regression checks with Node: `node tools/test-engine.cjs`, `node tools/test-release.cjs` and `node tools/test-rivals.cjs`. Regenerate the graph after updating the Club lexicon: `python3 tools/build-club-graph.py`.
