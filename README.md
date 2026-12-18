# Othello AI Arena — CSE 4383

A local-first Othello/Reversi application for the CSE 4383 adversarial-search assignment. It includes Minimax with Alpha-Beta pruning, four independent heuristic evaluation functions, an AI-vs-AI round-robin tournament, and a Human-vs-AI experiment tracker.

## Run on Windows

1. Extract this ZIP.
2. Open the `Othello-AI-Arena` folder in VS Code.
3. Open a terminal in this folder and run `py -m http.server 8000`.
4. Open `http://localhost:8000` in Chrome.

No npm packages or backend service are required for the web application.

## Game modes

- **Local duel:** two people play on one device.
- **Human vs AI:** one person plays against one of the four heuristic agents.
- **AI vs AI demo:** watch the selected AI heuristic play against itself.

## Pre-run AI tournament result

The ZIP includes a reproducible 600-game AI-vs-AI run from the current JavaScript engine at depth 2. Its actual results are in `experiment_output/AI_TOURNAMENT_RESULTS.md`, with all 600 game records in CSV/JSON and a win-rate graph. The app loads this bundled tournament JSON automatically when there is no newer saved tournament in the browser. You can rerun it from the AI TOURNAMENT tab.

## Human vs AI experiment tracker

The tracker appears below the game board. Click **START NEXT PLANNED MATCH**. The app automatically selects the next heuristic and player colour according to this balanced plan:

- H1 Positional Weight: 5 games as Black and 5 as White.
- H2 Mobility: 5 games as Black and 5 as White.
- H3 Corner & Edge Control: 5 games as Black and 5 as White.
- H4 Disk Parity & Endgame: 5 games as Black and 5 as White.

This is a recommended 40-game human experiment plan; the assignment asks students to play against all designed heuristics and report scores but does not prescribe an exact number of human games.

Every **completed** Human-vs-AI match is saved to browser `localStorage`, including:

- match ID, start and completion times, duration;
- heuristic, search depth and human colour;
- Black and White scores, Human and AI scores, winner and move count;
- the complete sequence of played moves and number of disks flipped on each move.

Unfinished games are not counted. Records persist when the page is refreshed, provided the same browser and local site address are used. Export backups before clearing browser data or switching browsers.

Available exports:

- `human_vs_ai_game_records.csv` — one row per completed game, including the move sequence;
- `human_vs_ai_summary.csv` — aggregate results for each heuristic;
- `human_vs_ai_full_report.json` — full match records and move histories;
- `human_vs_ai_experiment_report.txt` — readable summary for review.

## AI vs AI tournament

Open **AI TOURNAMENT**. Select 100 games per pairing and depth 2, then click **RUN EXPERIMENT**. The four heuristics create six unique pairings, giving 600 games total. The first heuristic alternates Black/White across games in each pairing.

The app saves the completed tournament in browser storage and provides:

- pair summary CSV;
- all individual game records CSV;
- full JSON output.

The game-level data includes both heuristic identities, colour assignment, score, winner, move count, node count, decision time and depth.

## Heuristics

1. **Positional Weight:** evaluates the strategic value of occupied board squares and mobility.
2. **Mobility:** emphasizes legal-move options and potential mobility.
3. **Corner & Edge Control:** prioritizes corners, stable edges and corner-adjacent danger squares.
4. **Disk Parity & Endgame:** changes the importance of disk difference as the board fills.

All four use the same Minimax/Alpha-Beta framework at the selected depth. Comparisons should state the search depth and sample size.

## Tests

Requires Node.js. From the project folder run:

```bash
node --test tests/*.test.mjs
```

## Important academic note

The Human-vs-AI experiment must be played by the student. The software records actual completed games; it does not invent or auto-generate human performance. Use the exported results to write the final analysis and report.
