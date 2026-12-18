import {BLACK,WHITE,createInitialGameState,getLegalMoves,applyMove,countDisks,otherPlayer} from './othello.js';
import {HEURISTICS,chooseAIMove,runRoundRobin} from './ai.js';

const $ = id => document.getElementById(id);
const LETTERS = 'ABCDEFGH';
const HUMAN_TARGET_PER_HEURISTIC = 10;
const HUMAN_TARGET_PER_COLOR = 5;
const HUMAN_STORAGE_KEY = 'othello_ai_arena_human_matches_v1';
const TOURNAMENT_STORAGE_KEY = 'othello_ai_arena_tournament_v1';

function loadJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (error) {
    console.warn(`Could not load ${key}`, error);
    return fallback;
  }
}
function saveJSON(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (error) {
    console.error(`Could not save ${key}`, error);
    toast('Browser storage is full or unavailable. Export your results now.');
    return false;
  }
}

let state = createInitialGameState();
let history = [];
let mode = 'local';
let humanColor = BLACK;
let thinking = false;
let runToken = 0;
let lastTournament = loadJSON(TOURNAMENT_STORAGE_KEY, null);
let humanGames = loadJSON(HUMAN_STORAGE_KEY, []);
let matchStartedAt = new Date().toISOString();
let matchRecorded = false;
let currentMatchCode = 'OT-001';

const toast = message => {
  const el = $('toast');
  el.textContent = message;
  el.classList.add('show');
  setTimeout(() => el.classList.remove('show'), 2400);
};
const playerName = player => player === BLACK ? 'Black' : 'White';
const isHumanTurn = () => mode === 'local' || (mode === 'humanAI' && state.currentPlayer === humanColor);
const formatRatio = (wins, losses) => losses === 0 ? (wins ? `${wins}:0` : '—') : `${(wins / losses).toFixed(2)}:1`;
const escapeCSV = value => `"${String(value ?? '').replaceAll('"', '""')}"`;

function snapshot() {
  return {...state, board: new Int8Array(state.board)};
}
function resetGame() {
  runToken++;
  thinking = false;
  state = createInitialGameState();
  history = [];
  matchRecorded = false;
  matchStartedAt = new Date().toISOString();
  currentMatchCode = `OT-${String(Math.floor(Math.random() * 900) + 100)}-${Date.now().toString().slice(-4)}`;
  $('matchCode').textContent = currentMatchCode;
  render();
  if (mode === 'aiAI' || (mode === 'humanAI' && state.currentPlayer !== humanColor)) scheduleAI();
}
function addHistory(player, row, col, flipped) {
  history.push({state:snapshot(), player, row, col, flipped});
}
function doMove(row, col) {
  if (state.gameOver || thinking || !isHumanTurn()) return;
  const player = state.currentPlayer;
  const result = applyMove(state, row, col);
  if (!result.valid) return;
  addHistory(player, row, col, result.flipped.length);
  state = result.state;
  if (result.passedBy !== null) toast(`${playerName(result.passedBy)} has no legal move. Turn skipped.`);
  render();
  if (state.gameOver) { finishGame(); return; }
  if (mode === 'aiAI' || (mode === 'humanAI' && state.currentPlayer !== humanColor)) scheduleAI();
}
function doAIMove() {
  if (state.gameOver) return;
  const player = state.currentPlayer;
  const heuristic = $('heuristicSelect').value;
  const depth = Number($('depthSelect').value);
  const move = chooseAIMove(state.board, player, heuristic, depth);
  if (!move) {
    const next = otherPlayer(player);
    if (getLegalMoves(state.board, next).length === 0) {
      state = {...state, currentPlayer:null, gameOver:true};
      finishGame();
    } else {
      state = {...state, currentPlayer:next};
      render();
      if (mode === 'aiAI' || (mode === 'humanAI' && state.currentPlayer !== humanColor)) scheduleAI();
    }
    return;
  }
  const result = applyMove(state, move.row, move.col);
  addHistory(player, move.row, move.col, result.flipped.length);
  state = result.state;
  toast(`AI · ${LETTERS[move.col]}${move.row + 1} · ${move.nodes} nodes`);
  render();
  if (state.gameOver) { finishGame(); return; }
  if (mode === 'aiAI' || (mode === 'humanAI' && state.currentPlayer !== humanColor)) scheduleAI();
}
function scheduleAI() {
  const token = runToken;
  thinking = true;
  render();
  setTimeout(() => {
    if (token !== runToken) return;
    thinking = false;
    if (!state.gameOver) doAIMove();
  }, 350);
}
function buildHumanMatchRecord(counts) {
  const humanScore = humanColor === BLACK ? counts.black : counts.white;
  const aiScore = humanColor === BLACK ? counts.white : counts.black;
  const result = humanScore > aiScore ? 'HUMAN_WIN' : humanScore < aiScore ? 'AI_WIN' : 'DRAW';
  const heuristic = $('heuristicSelect').value;
  const completedAt = new Date().toISOString();
  return {
    matchId: currentMatchCode,
    startedAt: matchStartedAt,
    completedAt,
    durationSeconds: Math.max(0, Math.round((new Date(completedAt) - new Date(matchStartedAt)) / 1000)),
    mode: 'Human vs AI',
    heuristicId: heuristic,
    heuristicName: HEURISTICS[heuristic].name,
    depth: Number($('depthSelect').value),
    humanColor: humanColor === BLACK ? 'Black' : 'White',
    aiColor: humanColor === BLACK ? 'White' : 'Black',
    blackScore: counts.black,
    whiteScore: counts.white,
    humanScore,
    aiScore,
    result,
    winner: result === 'DRAW' ? 'Draw' : result === 'HUMAN_WIN' ? 'Human' : 'AI',
    moves: state.moveCount,
    moveHistory: history.map((item, index) => ({
      moveNumber: index + 1,
      player: playerName(item.player),
      coordinate: `${LETTERS[item.col]}${item.row + 1}`,
      row: item.row + 1,
      column: LETTERS[item.col],
      disksFlipped: item.flipped
    }))
  };
}
function finishGame() {
  const counts = countDisks(state.board);
  if (mode === 'humanAI' && !matchRecorded) {
    const record = buildHumanMatchRecord(counts);
    humanGames.push(record);
    matchRecorded = true;
    saveJSON(HUMAN_STORAGE_KEY, humanGames);
    renderHumanRecord();
    renderHumanExperiment();
  }
  const winner = counts.black === counts.white ? 'Draw' : `${playerName(counts.black > counts.white ? BLACK : WHITE)} wins`;
  toast(`${winner} · ${counts.black}–${counts.white}`);
  render();
}
function render() {
  const counts = countDisks(state.board);
  const legal = state.gameOver ? [] : getLegalMoves(state.board, state.currentPlayer);
  const legalMap = new Set(legal.map(move => move.row * 8 + move.col));
  $('board').innerHTML = '';
  for (let index = 0; index < 64; index++) {
    const value = state.board[index];
    const button = document.createElement('button');
    button.className = 'cell' + (legalMap.has(index) ? ' legal' : '') + (state.lastPlaced === index ? ' last' : '');
    button.setAttribute('role', 'gridcell');
    if (value) {
      const disk = document.createElement('span');
      disk.className = 'disk ' + (value === BLACK ? 'black' : 'white');
      button.append(disk);
    } else if (legalMap.has(index)) {
      const dot = document.createElement('span');
      dot.className = 'legal-dot';
      button.append(dot);
    }
    button.setAttribute('aria-label', `${LETTERS[index % 8]}${Math.floor(index / 8) + 1} ${value === BLACK ? 'black' : value === WHITE ? 'white' : legalMap.has(index) ? 'legal' : 'empty'}`);
    button.addEventListener('click', () => doMove(Math.floor(index / 8), index % 8));
    $('board').append(button);
  }
  $('blackScore').textContent = counts.black;
  $('whiteScore').textContent = counts.white;
  $('moveCount').textContent = String(state.moveCount).padStart(2, '0') + ' MOVES';
  $('emptyCount').textContent = counts.empty + ' EMPTY';
  $('blackCard').classList.toggle('active', state.currentPlayer === BLACK && !state.gameOver);
  $('whiteCard').classList.toggle('active', state.currentPlayer === WHITE && !state.gameOver);
  $('blackTurn').classList.toggle('hidden', state.currentPlayer !== BLACK || state.gameOver);
  $('whiteTurn').classList.toggle('hidden', state.currentPlayer !== WHITE || state.gameOver);
  $('blackTurn').textContent = mode === 'humanAI' && humanColor !== BLACK ? 'AI TURN' : 'YOUR TURN';
  $('whiteTurn').textContent = mode === 'humanAI' && humanColor !== WHITE ? 'AI TURN' : 'YOUR TURN';
  $('blackName').textContent = mode === 'humanAI' && humanColor !== BLACK ? 'AI · ' + HEURISTICS[$('heuristicSelect').value].name : 'Obsidian';
  $('whiteName').textContent = mode === 'humanAI' && humanColor !== WHITE ? 'AI · ' + HEURISTICS[$('heuristicSelect').value].name : 'Ivory';
  $('statusText').textContent = state.gameOver ? `Match complete · ${counts.black}–${counts.white}` : `${playerName(state.currentPlayer)} to move · ${legal.length} legal moves${thinking ? ' · AI thinking' : ''}`;
  $('turnLabel').textContent = state.gameOver ? 'MATCH COMPLETE' : playerName(state.currentPlayer).toUpperCase() + ' TO MOVE';
  $('lastMove').textContent = state.moveCount ? `LAST MOVE · ${LETTERS[state.lastPlaced % 8]}${Math.floor(state.lastPlaced / 8) + 1}` : 'OPENING POSITION';
  $('historyCount').textContent = history.length;
  $('history').innerHTML = history.length ? history.slice().reverse().map(item => `<div class="history-row"><i class="piece ${item.player === BLACK ? 'black' : 'white'}"></i>${playerName(item.player).toUpperCase()}<b>${LETTERS[item.col]}${item.row + 1}</b><span>+${item.flipped}</span></div>`).join('') : '<p class="empty">Your match timeline appears here.</p>';
  $('undo').disabled = !history.length || mode === 'aiAI' || state.gameOver;
}
function undo() {
  if (!history.length || mode === 'aiAI' || state.gameOver) return;
  runToken++;
  thinking = false;
  if (mode === 'humanAI' && history.length >= 2) history.pop();
  const previous = history.pop();
  if (!previous) return;
  state = previous.state;
  render();
  toast('Move undone.');
  if (mode === 'humanAI' && state.currentPlayer !== humanColor) scheduleAI();
}
function setMode() {
  mode = $('modeSelect').value;
  humanColor = Number($('humanColor').value);
  $('humanColor').disabled = mode === 'local' || mode === 'aiAI';
  $('heuristicSelect').disabled = mode === 'local';
  $('depthSelect').disabled = mode === 'local';
  resetGame();
}

function getHumanSummary() {
  const ids = Object.keys(HEURISTICS);
  const byHeuristic = ids.map(id => {
    const games = humanGames.filter(game => game.heuristicId === id);
    const humanWins = games.filter(game => game.result === 'HUMAN_WIN').length;
    const aiWins = games.filter(game => game.result === 'AI_WIN').length;
    const draws = games.filter(game => game.result === 'DRAW').length;
    const blackGames = games.filter(game => game.humanColor === 'Black').length;
    const whiteGames = games.filter(game => game.humanColor === 'White').length;
    return {id, name:HEURISTICS[id].name, games:games.length, humanWins, aiWins, draws, blackGames, whiteGames,
      humanWinRate:games.length ? 100 * humanWins / games.length : 0,
      winLossRatio:formatRatio(humanWins, aiWins)};
  });
  return {
    games:humanGames.length,
    wins:humanGames.filter(game => game.result === 'HUMAN_WIN').length,
    losses:humanGames.filter(game => game.result === 'AI_WIN').length,
    draws:humanGames.filter(game => game.result === 'DRAW').length,
    byHeuristic
  };
}
function renderHumanRecord() {
  const summary = getHumanSummary();
  $('humanStats').textContent = `${summary.games} completed games · ${summary.wins} human wins · ${summary.losses} AI wins · ${summary.draws} draws · saved on this browser`;
  if ($('humanSummaryTable')) {
    $('humanSummaryTable').innerHTML = summary.byHeuristic.map(row => `<tr><td>${row.id.toUpperCase()} · ${row.name}</td><td>${row.games}</td><td>${row.humanWins}</td><td>${row.aiWins}</td><td>${row.draws}</td><td>${row.humanWinRate.toFixed(1)}%</td><td>${row.winLossRatio}</td></tr>`).join('');
  }
  if ($('humanGameLog')) {
    $('humanGameLog').innerHTML = humanGames.length ? humanGames.slice().reverse().map(game => `<tr><td>${new Date(game.completedAt).toLocaleString()}</td><td>${game.heuristicId.toUpperCase()}</td><td>${game.humanColor}</td><td>${game.winner}</td><td>${game.humanScore}–${game.aiScore}</td><td>${game.moves}</td></tr>`).join('') : '<tr><td colspan="6" class="empty">No completed Human vs AI games recorded yet.</td></tr>';
  }
}
function renderHumanExperiment() {
  const summary = getHumanSummary();
  const totalTarget = Object.keys(HEURISTICS).length * HUMAN_TARGET_PER_HEURISTIC;
  $('humanCompleted').textContent = `${summary.games} / ${totalTarget}`;
  $('humanWins').textContent = summary.wins;
  $('humanLosses').textContent = summary.losses;
  $('humanDraws').textContent = summary.draws;
  $('humanProgressGrid').innerHTML = summary.byHeuristic.map(row => {
    const blackDone = Math.min(row.blackGames, HUMAN_TARGET_PER_COLOR);
    const whiteDone = Math.min(row.whiteGames, HUMAN_TARGET_PER_COLOR);
    const done = Math.min(row.games, HUMAN_TARGET_PER_HEURISTIC);
    return `<div class="human-progress-item"><div class="human-progress-title"><b>${row.id.toUpperCase()} · ${row.name}</b><strong>${done}/${HUMAN_TARGET_PER_HEURISTIC}</strong></div><div class="progress"><span style="width:${100 * done / HUMAN_TARGET_PER_HEURISTIC}%"></span></div><small>Human Black: ${blackDone}/5 · Human White: ${whiteDone}/5</small></div>`;
  }).join('');
  const next = getNextPlannedMatch();
  $('nextHumanGame').disabled = !next;
  $('nextHumanGame').textContent = next ? `START NEXT MATCH · ${next.id.toUpperCase()} · HUMAN ${next.color.toUpperCase()}` : '40 MATCHES COMPLETED';
  $('humanSaveStatus').textContent = `Auto-save is active. ${summary.games} completed match record(s) are stored in this browser. Export a backup before clearing browser data.`;
  renderHumanRecord();
}
function getNextPlannedMatch() {
  for (const id of Object.keys(HEURISTICS)) {
    const games = humanGames.filter(game => game.heuristicId === id);
    const blackGames = games.filter(game => game.humanColor === 'Black').length;
    const whiteGames = games.filter(game => game.humanColor === 'White').length;
    if (blackGames < HUMAN_TARGET_PER_COLOR) return {id, color:'Black'};
    if (whiteGames < HUMAN_TARGET_PER_COLOR) return {id, color:'White'};
  }
  return null;
}
function startNextPlannedMatch() {
  if (!state.gameOver && state.moveCount > 0 && mode === 'humanAI') {
    const proceed = window.confirm('The current match is unfinished. Start another match and discard this unfinished game? It will not be included in the results.');
    if (!proceed) return;
  }
  const next = getNextPlannedMatch();
  if (!next) { toast('All 40 planned Human vs AI matches are complete.'); return; }
  $('modeSelect').value = 'humanAI';
  $('humanColor').value = String(next.color === 'Black' ? BLACK : WHITE);
  $('heuristicSelect').value = next.id;
  $('depthSelect').value = '3';
  mode = 'humanAI';
  humanColor = next.color === 'Black' ? BLACK : WHITE;
  $('humanColor').disabled = false;
  $('heuristicSelect').disabled = false;
  $('depthSelect').disabled = false;
  showTab('game');
  resetGame();
  toast(`${next.id.toUpperCase()} started · you play ${next.color}.`);
}
function showTab(name) {
  document.querySelectorAll('.tab').forEach(button => button.classList.toggle('active', button.dataset.tab === name));
  document.querySelectorAll('.view').forEach(view => view.classList.remove('active'));
  $(`${name}View`).classList.add('active');
}
function download(name, data, type) {
  const blob = new Blob([data], {type});
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = name;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function downloadHumanMatchesCSV() {
  if (!humanGames.length) return toast('Complete at least one Human vs AI game first.');
  const columns = ['matchId','startedAt','completedAt','durationSeconds','heuristicId','heuristicName','depth','humanColor','aiColor','blackScore','whiteScore','humanScore','aiScore','result','winner','moves','moveSequence'];
  const rows = humanGames.map(game => ({...game, moveSequence:game.moveHistory.map(move => `${move.player}:${move.coordinate}(+${move.disksFlipped})`).join(' | ')}));
  const csv = [columns.map(escapeCSV).join(','), ...rows.map(row => columns.map(column => escapeCSV(row[column])).join(','))].join('\r\n');
  download('human_vs_ai_game_records.csv', '\ufeff' + csv, 'text/csv;charset=utf-8');
}
function downloadHumanSummaryCSV() {
  const summary = getHumanSummary();
  const columns = ['heuristicId','heuristicName','games','humanWins','aiWins','draws','humanWinRatePercent','humanWinLossRatio','humanBlackGames','humanWhiteGames'];
  const rows = summary.byHeuristic.map(row => ({heuristicId:row.id,heuristicName:row.name,games:row.games,humanWins:row.humanWins,aiWins:row.aiWins,draws:row.draws,humanWinRatePercent:row.humanWinRate.toFixed(2),humanWinLossRatio:row.winLossRatio,humanBlackGames:row.blackGames,humanWhiteGames:row.whiteGames}));
  const csv = [columns.map(escapeCSV).join(','), ...rows.map(row => columns.map(column => escapeCSV(row[column])).join(','))].join('\r\n');
  download('human_vs_ai_summary.csv', '\ufeff' + csv, 'text/csv;charset=utf-8');
}
function downloadHumanJSON() {
  if (!humanGames.length) return toast('Complete at least one Human vs AI game first.');
  const payload = {exportedAt:new Date().toISOString(),targetGamesPerHeuristic:HUMAN_TARGET_PER_HEURISTIC,targetGamesPerColor:HUMAN_TARGET_PER_COLOR,summary:getHumanSummary(),games:humanGames};
  download('human_vs_ai_full_report.json', JSON.stringify(payload, null, 2), 'application/json');
}
function downloadHumanTextReport() {
  const summary = getHumanSummary();
  const lines = [
    'CSE 4383 — OTHELLO HUMAN VS AI EXPERIMENT',
    `Exported: ${new Date().toLocaleString()}`,
    `Completed games: ${summary.games}/40`,
    `Human wins: ${summary.wins}; AI wins: ${summary.losses}; Draws: ${summary.draws}`,
    '', 'RESULTS BY HEURISTIC',
    'Heuristic | Games | Human wins | AI wins | Draws | Human win rate | Human W-L ratio',
    ...summary.byHeuristic.map(row => `${row.id} ${row.name} | ${row.games} | ${row.humanWins} | ${row.aiWins} | ${row.draws} | ${row.humanWinRate.toFixed(2)}% | ${row.winLossRatio}`),
    '', 'INDIVIDUAL MATCHES',
    ...humanGames.map(game => `${game.matchId} | ${game.heuristicId} | Human ${game.humanColor} | ${game.winner} | Human ${game.humanScore}–AI ${game.aiScore} | ${game.moves} moves | ${game.completedAt}`),
    '', 'Note: These results include only completed games actually played and saved by this browser.'
  ];
  download('human_vs_ai_experiment_report.txt', lines.join('\n'), 'text/plain;charset=utf-8');
}
function renderTournamentResults() {
  if (!lastTournament) return;
  $('pairResults').innerHTML = lastTournament.results.map(row => `<tr><td>${HEURISTICS[row.heuristicA].name}</td><td>${HEURISTICS[row.heuristicB].name}</td><td>${row.aWins}</td><td>${row.bWins}</td><td>${row.draws}</td><td>${row.winRateA.toFixed(1)}%</td><td>${row.avgMoves.toFixed(1)}</td></tr>`).join('');
  $('analyticsGames').textContent = lastTournament.totalGames;
  const best = lastTournament.leaderboard[0];
  $('bestRate').textContent = best.winRate.toFixed(1) + '%';
  $('bestName').textContent = best.name;
  $('avgDecision').textContent = (lastTournament.totals.decisionMs / lastTournament.totalGames).toFixed(1) + ' ms';
  $('leaderboard').innerHTML = lastTournament.leaderboard.map((row, index) => `<div class="leader-row"><strong>${index + 1}. ${row.name}</strong><div class="bar-track"><div class="bar-fill" style="width:${row.winRate}%"></div></div><b>${row.winRate.toFixed(1)}%</b></div>`).join('');
  $('bars').innerHTML = lastTournament.leaderboard.map(row => `<div class="leader-row"><strong>${row.name}</strong><div class="bar-track"><div class="bar-fill" style="width:${row.winRate}%"></div></div><b>${row.wins} W</b></div>`).join('');
  $('completedGames').textContent = lastTournament.totalGames;
  $('plannedGames').textContent = lastTournament.totalGames;
  $('progressBar').style.width = '100%';
  $('progressLabel').textContent = 'Saved experiment';
  $('experimentStatus').textContent = `Loaded saved experiment: ${lastTournament.totalGames} completed matches at depth ${lastTournament.depth}.`;
}

// Navigation and game controls.
document.querySelectorAll('.tab').forEach(button => button.addEventListener('click', () => showTab(button.dataset.tab)));
$('newGame').addEventListener('click', () => {
  if (mode === 'humanAI' && !state.gameOver && state.moveCount > 0) {
    if (!window.confirm('Start a new match? The unfinished game will not be included in your experiment.')) return;
  }
  resetGame();
});
$('undo').addEventListener('click', undo);
$('modeSelect').addEventListener('change', setMode);
$('humanColor').addEventListener('change', () => { humanColor = Number($('humanColor').value); resetGame(); });
$('heuristicSelect').addEventListener('change', () => { if (mode === 'humanAI') resetGame(); });
$('helpBtn').addEventListener('click', () => $('rules').showModal());
$('closeRules').addEventListener('click', () => $('rules').close());
$('gamesPerPair').addEventListener('change', () => { $('plannedGames').textContent = Number($('gamesPerPair').value) * 6; });
$('nextHumanGame').addEventListener('click', startNextPlannedMatch);
$('exportHumanCSV').addEventListener('click', downloadHumanMatchesCSV);
$('exportHumanSummaryCSV').addEventListener('click', downloadHumanSummaryCSV);
$('exportHumanJSON').addEventListener('click', downloadHumanJSON);
$('exportHumanReport').addEventListener('click', downloadHumanTextReport);
$('clearHumanRecords').addEventListener('click', () => {
  if (!humanGames.length) return toast('There are no saved Human vs AI records to clear.');
  if (!window.confirm('Delete all saved Human vs AI match records from this browser? Export a backup first if needed.')) return;
  humanGames = [];
  saveJSON(HUMAN_STORAGE_KEY, humanGames);
  renderHumanExperiment();
  toast('Human vs AI records cleared.');
});

$('runTournament').addEventListener('click', async () => {
  const button = $('runTournament');
  button.disabled = true;
  button.textContent = 'RUNNING…';
  $('pairResults').innerHTML = '<tr><td colspan="7">Experiment running…</td></tr>';
  const gamesPerPair = Number($('gamesPerPair').value);
  const depth = Number($('tournamentDepth').value);
  $('plannedGames').textContent = gamesPerPair * 6;
  $('completedGames').textContent = '0';
  $('progressBar').style.width = '0%';
  try {
    lastTournament = await runRoundRobin({gamesPerPair, depth, onProgress:progress => {
      $('completedGames').textContent = progress.completed;
      $('progressBar').style.width = (100 * progress.completed / progress.total) + '%';
      $('progressLabel').textContent = `${Math.round(100 * progress.completed / progress.total)}% · ${progress.pair}`;
      $('experimentStatus').textContent = `Completed ${progress.completed} of ${progress.total} matches`;
    }});
    saveJSON(TOURNAMENT_STORAGE_KEY, lastTournament);
    $('experimentStatus').textContent = `Completed ${lastTournament.totalGames} actual matches. Results saved in this browser.`;
    renderTournamentResults();
    showTab('analytics');
    toast('AI tournament completed and saved.');
  } catch (error) {
    $('experimentStatus').textContent = 'Experiment failed: ' + error.message;
    console.error(error);
  } finally {
    button.disabled = false;
    button.textContent = '↻ RUN AGAIN';
  }
});

$('exportJSON').addEventListener('click', () => {
  if (!lastTournament) return toast('Run an experiment first.');
  download('othello_ai_tournament_results.json', JSON.stringify(lastTournament, null, 2), 'application/json');
});
$('exportCSV').addEventListener('click', () => {
  if (!lastTournament) return toast('Run an experiment first.');
  const columns = ['heuristicA','heuristicB','games','aWins','bWins','draws','winRateA','avgMoves','avgDecisionMs','nodes'];
  const csv = [columns.map(escapeCSV).join(','), ...lastTournament.results.map(row => columns.map(column => escapeCSV(row[column])).join(','))].join('\r\n');
  download('othello_ai_tournament_results.csv', '\ufeff' + csv, 'text/csv;charset=utf-8');
});
$('exportGameCSV').addEventListener('click', () => {
  if (!lastTournament || !lastTournament.gameRecords?.length) return toast('Run the AI tournament first.');
  const columns = ['gameNumber','heuristicA','heuristicB','blackHeuristic','whiteHeuristic','heuristicAColor','blackScore','whiteScore','winner','winnerHeuristic','moves','nodes','decisionMs','depth'];
  const csv = [columns.map(escapeCSV).join(','), ...lastTournament.gameRecords.map(row => columns.map(column => escapeCSV(row[column])).join(','))].join('\r\n');
  download('othello_ai_tournament_game_records.csv', '\ufeff' + csv, 'text/csv;charset=utf-8');
});

// Restore saved tournament and human experiment records after page reload.
renderHumanExperiment();
renderHumanRecord();
render();
setMode();
if (lastTournament?.gameRecords?.length) {
  renderTournamentResults();
} else {
  fetch('./experiment_output/ai_tournament_full.json')
    .then(response => { if (!response.ok) throw new Error('No bundled tournament result'); return response.json(); })
    .then(result => { lastTournament = result; saveJSON(TOURNAMENT_STORAGE_KEY, result); renderTournamentResults(); })
    .catch(() => { /* The user can run the tournament from the AI TOURNAMENT tab. */ });
}
