import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialBoard, getLegalMoves, BLACK } from '../src/othello.js';
import { HEURISTICS, chooseAIMove, playAIGame, runRoundRobin } from '../src/ai.js';

test('all four heuristic agents choose a legal opening move', () => {
  const board = createInitialBoard();
  for (const id of Object.keys(HEURISTICS)) {
    const move = chooseAIMove(board, BLACK, id, 2);
    assert.ok(move);
    assert.ok(getLegalMoves(board, BLACK).some(m => m.row === move.row && m.col === move.col));
    assert.ok(move.nodes > 0);
  }
});

test('AI vs AI match reaches a valid terminal score', () => {
  const result = playAIGame('positional', 'mobility', { depth: 1 });
  assert.equal(result.black + result.white, 64);
  assert.ok(['black', 'white', 'draw'].includes(result.winner));
  assert.ok(result.moves <= 60);
});

test('round robin runs all six pairings and records actual games', async () => {
  const result = await runRoundRobin({ gamesPerPair: 2, depth: 1 });
  assert.equal(result.results.length, 6);
  assert.equal(result.totalGames, 12);
  assert.equal(result.leaderboard.length, 4);
  assert.equal(result.gameRecords.length, 12);
  assert.ok(result.gameRecords.every(game => game.blackScore + game.whiteScore === 64));
  for (const row of result.results) {
    assert.equal(row.games, 2);
    assert.equal(row.aWins + row.bWins + row.draws, 2);
  }
});
