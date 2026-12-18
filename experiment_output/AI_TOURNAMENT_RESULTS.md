# AI vs AI Tournament — Actual Run

This file summarizes an actual run of the project JavaScript engine, using `runRoundRobin({ gamesPerPair: 100, depth: 2 })`.

- Game: Othello (8×8)
- Search: Minimax with Alpha-Beta pruning
- Search depth: 2
- Heuristics: 4
- Unique pairings: 6
- Games per pairing: 100
- Total games: 600
- Colour assignment: each heuristic alternated Black/White by game number within each pairing
- Draws: 0

## Aggregate results

| Heuristic | Wins | Losses | Draws | Games | Win rate | Win-loss ratio |
|---|---:|---:|---:|---:|---:|---:|
| Corner & Edge Control (H3) | 300 | 0 | 0 | 300 | 100.00% | No losses (∞) |
| Positional Weight (H1) | 200 | 100 | 0 | 300 | 66.67% | 2.00:1 |
| Mobility (H2) | 50 | 250 | 0 | 300 | 16.67% | 0.20:1 |
| Disk Parity & Endgame (H4) | 50 | 250 | 0 | 300 | 16.67% | 0.20:1 |

## Pairwise results

| Pairing | First heuristic wins | Second heuristic wins | Draws |
|---|---:|---:|---:|
| H1 vs H2 | 100 | 0 | 0 |
| H1 vs H3 | 0 | 100 | 0 |
| H1 vs H4 | 100 | 0 | 0 |
| H2 vs H3 | 0 | 100 | 0 |
| H2 vs H4 | 50 | 50 | 0 |
| H3 vs H4 | 100 | 0 | 0 |

## Interpretation and limitation

Under this particular implementation and depth-2 search setting, H3 had the strongest observed result, winning all 300 of its games. H1 ranked second. H2 and H4 had identical aggregate results. This finding is limited to the implemented evaluation functions, search depth, and tested pairings; it does not establish that H3 is universally the best Othello strategy. The game-level CSV and JSON preserve the individual outcomes and move-search statistics for audit and further analysis.

## Files

- `ai_tournament_full.json`: complete tournament object, including all 600 individual game records.
- `ai_tournament_game_records.csv`: one row per game.
- `ai_tournament_pair_summary.csv`: six pairwise aggregate rows.
- `ai_tournament_leaderboard.csv`: aggregate heuristic leaderboard.
