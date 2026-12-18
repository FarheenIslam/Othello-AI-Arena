export const VIEWPORT_WIDTH=720, VIEWPORT_HEIGHT=1280;
export function getBoardLayout(config={}) {
 const b=config.board||{}, size=Number(b.size)||680, cx=Number(b.x)||360, cy=Number(b.y)||640, gap=Number(b.cellGap??4);
 const cellSize=(size-gap*7)/8, gridSize=cellSize*8+gap*7;
 return {cx,cy,size,left:cx-size/2,top:cy-size/2,cellSize,cellGap:gap,gridLeft:cx-gridSize/2,gridTop:cy-gridSize/2,gridSize};
}
export function screenToCell(x,y,config={}) {
 const l=getBoardLayout(config); const rx=x-l.gridLeft, ry=y-l.gridTop, step=l.cellSize+l.cellGap;
 if(rx<0||ry<0||rx>=l.gridSize||ry>=l.gridSize) return null;
 const col=Math.floor(rx/step), row=Math.floor(ry/step);
 if(col>7||row>7||rx-col*step>l.cellSize||ry-row*step>l.cellSize) return null;
 return {row,col};
}
export function renderFrame(ctx,{config={},gameState,legalMoves=[],flipAnims=new Map(),placeAnim=null,hoveredCell=null,timeSec=0,mode='play',editorState={}}) {
 const p=config.palette||{}, l=getBoardLayout(config); const board=gameState?.board||new Int8Array(64);
 ctx.clearRect(0,0,VIEWPORT_WIDTH,VIEWPORT_HEIGHT); ctx.fillStyle=p.background||'#0a0f0e';ctx.fillRect(0,0,VIEWPORT_WIDTH,VIEWPORT_HEIGHT);
 // Header and status
 ctx.textAlign='center';ctx.fillStyle='#d8eee5';ctx.font='bold 34px system-ui';ctx.fillText('OTHELLO ARENA',360,92);
 ctx.fillStyle='#75c9a7';ctx.font='16px system-ui';ctx.fillText('SOVEREIGN CLASH',360,122);
 const counts=board.reduce((a,v)=>{if(v===1)a.black++;else if(v===-1)a.white++;return a;},{black:0,white:0});
 ctx.fillStyle='#e8efec';ctx.font='bold 22px system-ui';ctx.fillText(`BLACK  ${counts.black}     •     WHITE  ${counts.white}`,360,190);
 ctx.fillStyle='#8ca99c';ctx.font='18px system-ui';ctx.fillText(gameState?.gameOver?'GAME OVER':`TURN: ${gameState?.currentPlayer===1?'BLACK':'WHITE'}`,360,226);
 // Board frame and cells
 ctx.fillStyle=p.boardFrame||'#12201c'; roundRect(ctx,l.left-9,l.top-9,l.size+18,l.size+18,18);ctx.fill();
 for(let r=0;r<8;r++)for(let c=0;c<8;c++){
  const x=l.gridLeft+c*(l.cellSize+l.cellGap),y=l.gridTop+r*(l.cellSize+l.cellGap);
  ctx.fillStyle=p.cell||'#182e27';ctx.fillRect(x,y,l.cellSize,l.cellSize);
  const idx=r*8+c, value=board[idx];
  if(value!==0){
   let progress=1; const a=flipAnims.get(idx);if(a)progress=Math.min(1,a.elapsed/a.duration);
   const radius=l.cellSize*.38;ctx.beginPath();ctx.arc(x+l.cellSize/2,y+l.cellSize/2,radius,0,Math.PI*2);
   ctx.fillStyle=value===1?(p.blackDisk||'#14181a'):(p.whiteDisk||'#e8efec');ctx.fill();
   ctx.strokeStyle=value===1?'#52615b':'#b7c8c0';ctx.lineWidth=2;ctx.stroke();
   if(a&&progress<1){ctx.globalAlpha=.25;ctx.beginPath();ctx.arc(x+l.cellSize/2,y+l.cellSize/2,radius+5*(1-progress),0,Math.PI*2);ctx.strokeStyle='#34d399';ctx.stroke();ctx.globalAlpha=1;}
  }
 }
 for(const m of legalMoves){const x=l.gridLeft+m.col*(l.cellSize+l.cellGap)+l.cellSize/2,y=l.gridTop+m.row*(l.cellSize+l.cellGap)+l.cellSize/2;ctx.beginPath();ctx.arc(x,y,5,0,Math.PI*2);ctx.fillStyle=p.legalDot||'#34d399';ctx.fill();}
 if(hoveredCell){const x=l.gridLeft+hoveredCell.col*(l.cellSize+l.cellGap),y=l.gridTop+hoveredCell.row*(l.cellSize+l.cellGap);ctx.strokeStyle='#8cf0c4';ctx.lineWidth=2;ctx.strokeRect(x+2,y+2,l.cellSize-4,l.cellSize-4);}
 ctx.fillStyle='#78998a';ctx.font='15px system-ui';ctx.fillText('Select a glowing dot to place your disk',360,1090);
 if(gameState?.gameOver){ctx.fillStyle='#d8eee5';ctx.font='bold 26px system-ui';const winner=counts.black===counts.white?'DRAW':counts.black>counts.white?'BLACK WINS':'WHITE WINS';ctx.fillText(winner+'  •  TAP BOARD TO RESTART',360,1150);}
 if(mode==='edit'&&editorState.selected){ctx.strokeStyle='#34d399';ctx.setLineDash([8,6]);ctx.strokeRect(l.left-12,l.top-12,l.size+24,l.size+24);ctx.setLineDash([]);}
}
function roundRect(ctx,x,y,w,h,r){ctx.beginPath();ctx.roundRect(x,y,w,h,r);}
