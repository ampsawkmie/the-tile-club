# The Tile Club
A local-first word-board game for two, three or four players. GitHub Pages hosts the static app; matches and private dictionaries stay on the device.

## 1.2.1
- Computer players wait 15 seconds before each move.
- The game checks for updates on launch and when returning to a saved, idle board. A complete offline copy remains available if the network fails.

## 1.2
- Wolges WebAssembly accelerates move generation for Balanced, Competitive, Advanced, Expert and match review. The Club still controls scoring, tile draws and all table rules. Beginner and Casual retain the gentler original search; the original trie also handles private dictionaries and engine failures.
- Balanced sits between Casual and Competitive, aiming around 75% of the best available raw score. Existing saved settings and games are retained.
- Offline files, including the licensed engine and Club English graph, are cached together. The engine's licence and provenance are in engine/README.md and engine/LICENSE.txt.

Run the local regression checks with Node: `node tools/test-engine.cjs` and `node tools/test-release.cjs`. Regenerate the graph after updating the Club lexicon: `python3 tools/build-club-graph.py`.
