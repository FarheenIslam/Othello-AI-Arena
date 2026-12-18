
import { BLACK, WHITE, getLegalMoves, applyMove, countDisks, otherPlayer } from './othello.js';

export const HEURISTICS = {
  positional: { name: 'Positional Weight', description: 'Values stable squares, especially corners, and penalizes dangerous corner-adjacent squares.' },
  mobility: { name: 'Mobility', description: 'Rewards having more legal options while restricting the opponent.' },
  corners: { name: 'Corner & Edge Control', description: 'Prioritizes permanent corners and stable edge occupancy.' },
  parity: { name: 'Disk Parity & Endgame', description: 'Shifts from mobility early to disk-count advantage as the board fills.' }
};
const W = [
  [120,-25,20,5,5,20,-25,120],
  [-25,-45,-5,-5,-5,-5,-45,-25],
  [20,-5,15,3,3,15,-5,20],
  [5,-5,3,3,3,3,-5,5],
  [5,-5,3,3,3,3,-5,5],
  [20,-5,15,3,3,15,-5,20],
  [-25,-45,-5,-5,-5,-5,-45,-25],
  [120,-25,20,5,5,20,-25,120]
];
const corners = [0,7,56,63];
const edges = [];
for(let i=0;i<8;i++){edges.push(i,56+i); if(i>0&&i<7) edges.push(i*8,i*8+7);}
const clamp=(x)=>Math.max(-1,Math.min(1,x));
const norm=(x)=>x===0?0:x/(Math.abs(x)+4);
function terminalScore(board, player){
  const c=countDisks(board), diff=player===BLACK?c.black-c.white:c.white-c.black;
  return diff>0?100000+diff:diff<0?-100000+diff:0;
}
export function evaluateBoard(board, player, heuristic='positional'){
  const opp=-player, c=countDisks(board), total=c.black+c.white, empties=c.empty;
  const diskDiff=(player===BLACK?c.black-c.white:c.white-c.black);
  const myMoves=getLegalMoves(board,player).length, oppMoves=getLegalMoves(board,opp).length;
  const mobility=norm(myMoves-oppMoves);
  if(heuristic==='positional'){
    let score=0;
    for(let i=0;i<64;i++) if(board[i]) score += board[i]===player?W[Math.floor(i/8)][i%8]:-W[Math.floor(i/8)][i%8];
    return score + 18*(myMoves-oppMoves);
  }
  if(heuristic==='mobility'){
    let potential=0;
    for(let i=0;i<64;i++) if(board[i]===0){
      const r=Math.floor(i/8), col=i%8;
      let nearMy=false,nearOpp=false;
      for(let dr=-1;dr<=1;dr++)for(let dc=-1;dc<=1;dc++){
        const rr=r+dr,cc=col+dc;if(rr<0||rr>7||cc<0||cc>7)continue;
        if(board[rr*8+cc]===player)nearMy=true;
        if(board[rr*8+cc]===opp)nearOpp=true;
      }
      if(nearOpp)potential++; if(nearMy)potential--;
    }
    return 100*mobility + 8*potential + 4*diskDiff;
  }
  if(heuristic==='corners'){
    let cornerScore=0, edgeScore=0, danger=0;
    for(const i of corners) cornerScore += board[i]===player?1:board[i]===opp?-1:0;
    for(const i of edges) edgeScore += board[i]===player?1:board[i]===opp?-1:0;
    const cornerAdj=[[1,8,9],[6,14,15],[48,49,57],[54,55,62]];
    cornerAdj.forEach((arr,k)=>{if(board[corners[k]]===0)for(const i of arr)danger += board[i]===player?-1:board[i]===opp?1:0;});
    return 900*cornerScore + 35*edgeScore + 100*danger + 12*mobility;
  }
  // Parity/endgame: disk count has little influence early, then dominates late.
  const phase=(64-empties)/64;
  const diskWeight=8 + 180*phase*phase*phase;
  const emptyParity=(empties%2===0?1:-1);
  return diskWeight*diskDiff + 45*mobility + emptyParity*12*phase;
}
function orderedMoves(board, moves){
  return [...moves].sort((a,b)=>{
    const va=(corners.includes(a.row*8+a.col)?1000:W[a.row][a.col]);
    const vb=(corners.includes(b.row*8+b.col)?1000:W[b.row][b.col]);
    return vb-va;
  });
}
function search(board, player, root, depth, alpha, beta, heuristic, stats){
  stats.nodes++;
  const moves=getLegalMoves(board,player);
  const oppMoves=getLegalMoves(board,-player);
  if(depth===0 || (!moves.length&&!oppMoves.length)) {
    if(!moves.length&&!oppMoves.length) return terminalScore(board,root);
    return evaluateBoard(board,root,heuristic);
  }
  if(!moves.length) return search(board,-player,root,depth-1,alpha,beta,heuristic,stats);
  const maximizing=player===root;
  let best=maximizing?-Infinity:Infinity;
  for(const m of orderedMoves(board,moves)){
    const state={board,currentPlayer:player,gameOver:false,moveCount:0,lastPlaced:-1};
    const next=applyMove(state,m.row,m.col).state;
    const val=search(next.board,next.currentPlayer,root,depth-1,alpha,beta,heuristic,stats);
    if(maximizing){best=Math.max(best,val);alpha=Math.max(alpha,best);}
    else {best=Math.min(best,val);beta=Math.min(beta,best);}
    if(beta<=alpha){stats.cutoffs++;break;}
  }
  return best;
}
export function chooseAIMove(board, player, heuristic='positional', depth=3){
  const moves=getLegalMoves(board,player);
  if(!moves.length)return null;
  const stats={nodes:0,cutoffs:0};
  let bestMove=moves[0], best=-Infinity, alpha=-Infinity, beta=Infinity;
  for(const m of orderedMoves(board,moves)){
    const state={board,currentPlayer:player,gameOver:false,moveCount:0,lastPlaced:-1};
    const next=applyMove(state,m.row,m.col).state;
    const value=search(next.board,next.currentPlayer,player,Math.max(0,depth-1),alpha,beta,heuristic,stats);
    if(value>best){best=value;bestMove=m;}
    alpha=Math.max(alpha,best);
  }
  return {...bestMove, score:best, nodes:stats.nodes, cutoffs:stats.cutoffs};
}
export function playAIGame(blackHeuristic, whiteHeuristic, options={}){
  const depth=options.depth??2, maxMoves=60;
  let state={board:new Int8Array(64),currentPlayer:BLACK,gameOver:false,moveCount:0,lastPlaced:-1};
  state.board[27]=-1;state.board[28]=1;state.board[35]=1;state.board[36]=-1;
  let turns=0, nodes=0, decisionMs=0;
  while(!state.gameOver && turns<maxMoves+4){
    const h=state.currentPlayer===BLACK?blackHeuristic:whiteHeuristic;
    const t0=performance.now();
    const move=chooseAIMove(state.board,state.currentPlayer,h,depth);
    decisionMs+=performance.now()-t0;
    if(move){nodes+=move.nodes;state=applyMove(state,move.row,move.col).state;}
    else {
      const next=-state.currentPlayer;
      if(getLegalMoves(state.board,next).length===0) state={...state,currentPlayer:null,gameOver:true};
      else state={...state,currentPlayer:next};
    }
    turns++;
  }
  const c=countDisks(state.board);
  return {black:c.black,white:c.white,winner:c.black>c.white?'black':c.white>c.black?'white':'draw',moves:state.moveCount,nodes,decisionMs};
}
export async function runRoundRobin({gamesPerPair=100,depth=2,onProgress=()=>{}}={}){
  const ids=Object.keys(HEURISTICS), results=[], gameRecords=[], totals={games:0,nodes:0,decisionMs:0};
  const pairs=[];
  for(let i=0;i<ids.length;i++)for(let j=i+1;j<ids.length;j++)pairs.push([ids[i],ids[j]]);
  for(const [a,b] of pairs){
    const row={heuristicA:a,heuristicB:b,aWins:0,bWins:0,draws:0,games:0,avgMoves:0,avgDecisionMs:0,nodes:0};
    for(let g=0;g<gamesPerPair;g++){
      // Balanced colors: each pairing gets an even number of games, swapping colors.
      const aBlack=g%2===0;
      const black=aBlack?a:b, white=aBlack?b:a;
      const r=playAIGame(black,white,{depth});
      const aWon=(r.winner==='black'&&aBlack)||(r.winner==='white'&&!aBlack);
      const bWon=(r.winner==='black'&&!aBlack)||(r.winner==='white'&&aBlack);
      if(aWon)row.aWins++; else if(bWon)row.bWins++; else row.draws++;
      const winnerHeuristic = r.winner === 'draw' ? 'draw' : (r.winner === 'black' ? black : white);
      gameRecords.push({
        gameNumber:g+1, heuristicA:a, heuristicB:b, blackHeuristic:black, whiteHeuristic:white,
        heuristicAColor:aBlack?'Black':'White', blackScore:r.black, whiteScore:r.white,
        winner:r.winner, winnerHeuristic, moves:r.moves, nodes:r.nodes, decisionMs:Number(r.decisionMs.toFixed(3)), depth
      });
      row.games++;row.avgMoves+=r.moves;row.avgDecisionMs+=r.decisionMs;row.nodes+=r.nodes;
      totals.games++;totals.nodes+=r.nodes;totals.decisionMs+=r.decisionMs;
      if(totals.games%10===0){onProgress({completed:totals.games,total:pairs.length*gamesPerPair,pair:`${HEURISTICS[a].name} vs ${HEURISTICS[b].name}`});await new Promise(r=>setTimeout(r,0));}
    }
    row.avgMoves/=row.games;row.avgDecisionMs/=row.games;row.winRateA=100*row.aWins/row.games;row.winRateB=100*row.bWins/row.games;
    results.push(row);
  }
  const scores={};ids.forEach(id=>scores[id]={wins:0,losses:0,draws:0,games:0});
  results.forEach(r=>{scores[r.heuristicA].wins+=r.aWins;scores[r.heuristicA].losses+=r.bWins;scores[r.heuristicA].draws+=r.draws;scores[r.heuristicA].games+=r.games;scores[r.heuristicB].wins+=r.bWins;scores[r.heuristicB].losses+=r.aWins;scores[r.heuristicB].draws+=r.draws;scores[r.heuristicB].games+=r.games;});
  const leaderboard=ids.map(id=>({id,name:HEURISTICS[id].name,...scores[id],winRate:100*scores[id].wins/scores[id].games})).sort((a,b)=>b.winRate-a.winRate);
  return {createdAt:new Date().toISOString(),gamesPerPair,depth,totalGames:totals.games,results,leaderboard,gameRecords,totals};
}
