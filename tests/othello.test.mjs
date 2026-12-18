import test from 'node:test';
import assert from 'node:assert/strict';

import {
    EMPTY,
    BLACK,
    WHITE,
    rcToIndex,
    createInitialBoard,
    createInitialGameState,
    getLegalMoves,
    applyMove,
    countDisks
} from '../src/othello.js';
import { screenToCell, getBoardLayout } from '../src/renderer.js';

test('initial board has 4 center disks and 4 legal moves for Black', () => {
    const state = createInitialGameState();
    const counts = countDisks(state.board);
    assert.equal(counts.black, 2);
    assert.equal(counts.white, 2);
    assert.equal(counts.empty, 60);
    assert.equal(state.currentPlayer, BLACK);

    const moves = getLegalMoves(state.board, BLACK);
    const coords = moves.map((m) => `${m.row},${m.col}`).sort();
    assert.deepEqual(coords, ['2,3', '3,2', '4,5', '5,4']);
});

test('applyMove flips bracketed opponent disks and alternates turn', () => {
    const state = createInitialGameState();
    const result = applyMove(state, 2, 3);
    assert.equal(result.valid, true);
    assert.equal(result.flipped.length, 1);
    assert.equal(result.flipped[0], rcToIndex(3, 3));
    assert.equal(result.state.board[rcToIndex(2, 3)], BLACK);
    assert.equal(result.state.board[rcToIndex(3, 3)], BLACK);
    assert.equal(result.state.currentPlayer, WHITE);

    const counts = countDisks(result.state.board);
    assert.equal(counts.black, 4);
    assert.equal(counts.white, 1);
});

test('applyMove rejects occupied and non-flanking cells', () => {
    const state = createInitialGameState();
    const occupied = applyMove(state, 3, 3);
    assert.equal(occupied.valid, false);

    const nonFlanking = applyMove(state, 0, 0);
    assert.equal(nonFlanking.valid, false);
});

test('multi-direction capture flips disks along both rays', () => {
    const board = createInitialBoard();
    // Setup a board where Black at (2, 2) flips (2, 3) horizontally and (3, 2) vertically
    board.fill(EMPTY);
    board[rcToIndex(2, 3)] = WHITE;
    board[rcToIndex(2, 4)] = BLACK;
    board[rcToIndex(3, 2)] = WHITE;
    board[rcToIndex(4, 2)] = BLACK;

    const state = {
        board,
        currentPlayer: BLACK,
        passedBy: null,
        gameOver: false,
        moveCount: 0,
        lastPlaced: -1
    };

    const res = applyMove(state, 2, 2);
    assert.equal(res.valid, true);
    assert.equal(res.flipped.length, 2);
    assert.equal(res.state.board[rcToIndex(2, 3)], BLACK);
    assert.equal(res.state.board[rcToIndex(3, 2)], BLACK);
});

test('automatic pass occurs when opponent has no legal moves but current player does', () => {
    const board = new Int8Array(64);
    // Row 0: BLACK at 0,0, WHITE at 0,1, EMPTY at 0,2
    // Playing BLACK at 0,2 leaves only BLACK disks? Wait: add a WHITE disk isolated?
    // Actually if WHITE has no disks left, neither has moves. Let's leave a WHITE disk with no moves:
    // Row 0: BLACK(0,0), WHITE(0,1), EMPTY(0,2)
    // Row 2: WHITE(2,0), BLACK(2,1), BLACK(2,2) -> wait: if BLACK plays (0,2), WHITE at (2,0) has no empty adjacent flanking squares,
    // while BLACK can play (2,3)? Wait: WHITE is at (2,0), BLACK at (2,1), EMPTY at (2,3)? No, BLACK can't flank BLACK.
    // Let's construct cleanly:
    // Row 0: BLACK(0,0), WHITE(0,1), EMPTY(0,2)
    // Row 7: BLACK(7,0), WHITE(7,1), WHITE(7,2) -> WHITE can't play (7,3) because (7,3) is EMPTY and (7,0) is BLACK -> WHITE plays (7,3)? No, BLACK is at (7,0) so WHITE at (7,1)-(7,2) can't flank BLACK from (7,3)!
    // Wait: BLACK at (7,3) EMPTY, so BLACK can play (7,3) to flip (7,1) & (7,2)! Meanwhile WHITE has NO legal moves anywhere.
    board[rcToIndex(0, 0)] = BLACK;
    board[rcToIndex(0, 1)] = WHITE;
    board[rcToIndex(7, 0)] = BLACK;
    board[rcToIndex(7, 1)] = WHITE;
    board[rcToIndex(7, 2)] = WHITE;

    const state = {
        board,
        currentPlayer: BLACK,
        passedBy: null,
        gameOver: false,
        moveCount: 0,
        lastPlaced: -1
    };

    const res = applyMove(state, 0, 2);
    assert.equal(res.valid, true);
    assert.equal(res.passedBy, WHITE);
    assert.equal(res.state.currentPlayer, BLACK);
    assert.equal(res.state.gameOver, false);
});

test('gameOver is set when neither player has legal moves', () => {
    const board = new Int8Array(64);
    board[rcToIndex(0, 0)] = BLACK;
    board[rcToIndex(0, 1)] = WHITE;

    const state = {
        board,
        currentPlayer: BLACK,
        passedBy: null,
        gameOver: false,
        moveCount: 0,
        lastPlaced: -1
    };

    const res = applyMove(state, 0, 2);
    assert.equal(res.valid, true);
    assert.equal(res.state.gameOver, true);
    assert.equal(res.state.currentPlayer, null);
});

test('screenToCell maps center of cells accurately and rejects outside board', () => {
    const config = { board: { x: 360, y: 640, size: 680, cellGap: 4 } };
    const layout = getBoardLayout(config);
    const step = layout.cellSize + layout.cellGap;

    const cell = screenToCell(
        layout.gridLeft + 3 * step + layout.cellSize / 2,
        layout.gridTop + 4 * step + layout.cellSize / 2,
        config
    );
    assert.deepEqual(cell, { row: 4, col: 3 });

    assert.equal(screenToCell(10, 10, config), null);
});
