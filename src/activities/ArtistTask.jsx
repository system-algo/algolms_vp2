import React, { useState, useRef, useEffect } from 'react';
import BlockWorkspace from '../components/BlockGame/BlockWorkspace/BlockWorkspace.jsx';
import { BLOCK_TYPES } from '../components/BlockGame/BlockWorkspace/blockDefinitions.js';
import './ArtistTask.css';


const TITLES = ['What might this symbol mean?', 'Triangle!', 'You already learned how to draw one triangle, now draw two!', 'Well, the meaning of this sign is clear', 'A Martian jewel! Draw it. You deserve it!'];
// T1 reconstructed from the supplied original screenshot: two squares, ratio 2:1.
const TARGET = [[0,0],[100,0],[100,100],[0,100],[0,0],[100,0],[100,100],[150,100],[150,150],[100,150],[100,100]];
const segments = points => points.slice(1).map((p,i)=>[points[i],p]);
function distance(p,[a,b]) {
  const dx=b[0]-a[0],dy=b[1]-a[1],len=dx*dx+dy*dy;
  const t=len ? Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/len)) : 0;
  return Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dy);
}
function covered(a,b) {
  return a.length>0 && b.length>0 && a.every(([p,q])=>{
    const n=Math.max(1,Math.ceil(Math.hypot(q[0]-p[0],q[1]-p[1])/2));
    return Array.from({length:n+1},(_,i)=>[p[0]+(q[0]-p[0])*i/n,p[1]+(q[1]-p[1])*i/n]).every(s=>b.some(edge=>distance(s,edge)<2));
  });
}
export function artistRun(blocks) {
  let x=0,y=0,angle=0,steps=0;
  const points=[[x,y]];
  function run(list) {
    for(const b of list) {
      if (++steps>2000) throw Error('Too many commands');
      if (b.type==='repeat') for(let i=0;i<b.value;i++) run(b.children);
      else if(b.type==='turn') angle+=(b.direction==='right'?1:-1)*b.value*Math.PI/180;
      else if(b.type==='move') {
        const d=(b.direction==='forward'?1:-1)*b.value;
        x+=d*Math.cos(angle); y+=d*Math.sin(angle); points.push([x,y]);
      }
    }
  }
  run(blocks); return points;
}
export function artistMatches(points) {
  return covered(segments(points),segments(TARGET)) && covered(segments(TARGET),segments(points));
}

const TOOLBOX = ['artist_move','artist_turn',{type:BLOCK_TYPES.REPEAT,params:{times:4}}];
const INITIAL={x:0,y:0,angle:0};
export function artistCommands(blocks) {
  const commands=[];
  let visits=0;
  function walk(list,depth=0) {
    if(depth>20) throw Error('Too many nested repeats');
    for(const b of list) {
      if(++visits>2000) throw Error('Too many commands');
      if(b.type==='repeat'){
        const n=Number(b.params?.times??4);
        if(!Number.isInteger(n)||n<1||n>100) throw Error('Invalid repeat count');
        for(let i=0;i<n;i++)walk(b.children||[],depth+1);
      } else if(b.type==='artist_move'||b.type==='artist_turn'){
        commands.push({id:b.id,type:b.type==='artist_move'?'move':'turn',direction:b.params?.direction??(b.type==='artist_move'?'forward':'right'),value:Number(b.params?.[b.type==='artist_move'?'distance':'angle']??(b.type==='artist_move'?100:90))});
      }
    }
  }
  walk(blocks);return commands;
}
export default function ArtistTask({task,taskIndex,onTaskCompleted,completedTaskIds=[]}) {
  const position=Number(taskIndex)+1;
  const [blocks,setBlocks]=useState([]);
  const [drawn,setDrawn]=useState([[0,0]]);
  const [pen,setPen]=useState(INITIAL);
  const [status,setStatus]=useState('');
  const [running,setRunning]=useState(false);
  const [activeBlockId,setActiveBlockId]=useState(null);
  const [hint,setHint]=useState(true);
  const frame=useRef(null);
  const runToken=useRef(0);
  const reported=useRef(false);
  useEffect(()=>()=>{runToken.current++;cancelAnimationFrame(frame.current);},[]);
  const id=String(task?.id||task?.taskId||'');
  const background=task?.images?.find(i=>i.url?.endsWith('_04_css.svg'))?.url;
  function stop(){
    runToken.current++;cancelAnimationFrame(frame.current);setRunning(false);setActiveBlockId(null);
  }
  function reset(){stop();setPen(INITIAL);setDrawn([[0,0]]);setStatus('');}
  function start(){
    if(running||position!==1)return;
    let commands;try{commands=artistCommands(blocks);}catch(e){setStatus(e.message);return;}
    if(!commands.length){setStatus('Add commands to draw the symbol.');return;}
    const token=++runToken.current;
    let current={...INITIAL},trail=[[0,0]],i=0;
    setHint(false);setRunning(true);setStatus('');setPen(current);setDrawn(trail);
    function advance(){
      if(token!==runToken.current)return;
      if(i===commands.length){
        setRunning(false);setActiveBlockId(null);
        const correct=artistMatches(trail);
        setStatus(correct?'Correct!':'Try again. Follow the complete outline.');
        if(correct&&!reported.current&&!completedTaskIds.includes(id)){
          reported.current=true;
          onTaskCompleted?.({taskId:id,activityType:'artist-task',completed:true,isCorrect:true,score:1,maxScore:1,autoTransition:true});
        }
        return;
      }
      const cmd=commands[i++],from={...current},to={...current};
      setActiveBlockId(cmd.id);
      if(cmd.type==='turn')to.angle+=(cmd.direction==='right'?1:-1)*cmd.value;
      else {
        const d=(cmd.direction==='forward'?1:-1)*cmd.value;
        to.x+=d*Math.cos(from.angle*Math.PI/180);to.y+=d*Math.sin(from.angle*Math.PI/180);
      }
      const duration=cmd.type==='turn'?Math.max(100,cmd.value*3):Math.max(120,cmd.value*5);
      let started=null;
      function tick(now){
        if(token!==runToken.current)return;
        if(started===null)started=now;
        const t=Math.min(1,(now-started)/duration);
        const next={x:from.x+(to.x-from.x)*t,y:from.y+(to.y-from.y)*t,angle:from.angle+(to.angle-from.angle)*t};
        setPen(next);
        if(cmd.type==='move')setDrawn([...trail,[next.x,next.y]]);
        if(t<1)frame.current=requestAnimationFrame(tick);
        else {current=to;if(cmd.type==='move')trail=[...trail,[to.x,to.y]];advance();}
      }
      frame.current=requestAnimationFrame(tick);
    }
    advance();
  }
  if(position!==1)return <section style={{padding:32,textAlign:'center'}}><h2>{TITLES[position-1]||task?.title}</h2><p>The original drawing reference for this activity is not available yet.</p><p>This task cannot be completed until its drawing reference is restored.</p></section>;
  return <section className="artist-task">
    <div className="artist-workspace"><BlockWorkspace blocks={blocks} onChangeBlocks={setBlocks} toolboxBlockTypes={TOOLBOX} compact activeBlockId={activeBlockId} isExecuting={running}/></div>
    <div className="artist-board" style={{backgroundImage:background?'url('+background+')':undefined}}>
      <svg viewBox="-300 -220 600 520" role="img" aria-label="Artist drawing board">
        <polyline points={TARGET.map(p=>p.join(',')).join(' ')} fill="none" stroke="#77927b" strokeWidth="5" strokeLinejoin="round" opacity=".7"/>
        <polyline points={drawn.map(p=>p.join(',')).join(' ')} fill="none" stroke="#db2828" strokeWidth="3" strokeLinejoin="round"/>
        <g transform={'translate('+pen.x+' '+pen.y+') rotate('+pen.angle+')'} fill={running||drawn.length>1?'#db2828':'#111'}>
          <circle r="3.5"/><path d="M0 -2 H18 V-5 L24 0 L18 5 V2 H0Z"/>
        </g>
      </svg>
      {hint&&<div className="artist-hint"><button aria-label="Close hint" onClick={()=>setHint(false)}>×</button>The life of a robot artist is full of trial and error (but they can handle it!)</div>}
      <div className="artist-controls"><button className="artist-play" aria-label={running?'Stop':'Run'} onClick={running?stop:start}>{running?'■':'▶'}</button><div>{TITLES[0]}</div><div role="status">{status}</div><button className="artist-reset" onClick={reset}>Reset</button></div>
    </div>
  </section>;
}
