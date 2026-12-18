export const EMPTY = 0;
export const BLACK = 1;
export const WHITE = -1;
const DIRS = [[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]];
export const rcToIndex = (row, col) => row * 8 + col;
export function createInitialBoard() {
  const b = new Int8Array(64);
  b[rcToIndex(3,3)] = WHITE; b[rcToIndex(3,4)] = BLACK;
  b[rcToIndex(4,3)] = BLACK; b[rcToIndex(4,4)] = WHITE;
  return b;
}
export function createInitialGameState() {
  return { board:createInitialBoard(), currentPlayer:BLACK, passedBy:null, gameOver:false, moveCount:0, lastPlaced:-1 };
}
function flipsFor(board,row,col,player) {
  if(row<0||row>7||col<0||col>7||board[rcToIndex(row,col)]!==EMPTY) return [];
  const flips=[];
  for(const [dr,dc] of DIRS) {
    let r=row+dr,c=col+dc, ray=[];
    while(r>=0&&r<8&&c>=0&&c<8&&board[rcToIndex(r,c)]===-player) { ray.push(rcToIndex(r,c)); r+=dr;c+=dc; }
    if(ray.length && r>=0&&r<8&&c>=0&&c<8&&board[rcToIndex(r,c)]===player) flips.push(...ray);
  }
  return flips;
}
export function getLegalMoves(board,player) {
  const moves=[];
  for(let r=0;r<8;r++) for(let c=0;c<8;c++) { const flipped=flipsFor(board,r,c,player); if(flipped.length) moves.push({row:r,col:c,flipped}); }
  return moves;
}
export function otherPlayer(p){ return p===BLACK?WHITE:BLACK; }
export function countDisks(board){ let black=0,white=0,empty=0; for(const v of board){if(v===BLACK)black++;else if(v===WHITE)white++;else empty++;} return {black,white,empty}; }
export function applyMove(state,row,col) {
  if(!state || state.gameOver) return {valid:false,state,flipped:[],placed:-1};
  const player=state.currentPlayer, flipped=flipsFor(state.board,row,col,player);
  if(!flipped.length) return {valid:false,state,flipped:[],placed:-1};
  const board=new Int8Array(state.board); const placed=rcToIndex(row,col); board[placed]=player; for(const i of flipped) board[i]=player;
  let next=otherPlayer(player), passedBy=null;
  if(getLegalMoves(board,next).length===0) {
    passedBy=next;
    if(getLegalMoves(board,player).length>0) next=player;
    else next=null;
  }
  const gameOver=next===null;
  const nextState={...state,board,currentPlayer:next,passedBy,gameOver,moveCount:(state.moveCount||0)+1,lastPlaced:placed};
  return {valid:true,state:nextState,flipped,placed,passedBy};
}
