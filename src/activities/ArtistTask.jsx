import React, { useState, useRef, useEffect } from 'react';

const TITLES = ['What might this symbol mean?', 'Triangle!', 'You already learned how to draw one triangle, now draw two!', 'Well, the meaning of this sign is clear', 'A Martian jewel! Draw it. You deserve it!'];
// T1 reconstructed from the supplied original screenshot: two squares, ratio 2:1.
const TARGET = [[0,0],[100,0],[100,100],[0,100],[0,0],[100,0],[100,100],[150,100],[150,150],[100,150],[100,100]];
const TYPES = ['move','turn','repeat'];
const make = type => ({ type, direction: type === 'turn' ? 'right' : 'forward', value: type === 'move' ? 100 : type === 'turn' ? 90 : 4, children: [] });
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
function updateList(list,path,fn) {
  if(!path.length)return fn(list);
  return list.map((b,i)=>i===path[0]?{...b,children:updateList(b.children,path.slice(1),fn)}:b);
}
const blockStyle={background:'#5ba58c',color:'white',padding:'8px 10px',borderRadius:6,margin:'5px 0',width:'fit-content'};
export default function ArtistTask({task,taskIndex,onTaskCompleted,completedTaskIds=[]}) {
  const position = Number(taskIndex)+1;
  const [blocks,setBlocks]=useState([]);
  const [drawn,setDrawn]=useState([]);
  const [status,setStatus]=useState('');
  const [running,setRunning]=useState(false);
  const timer=useRef(null);
  const reported=useRef(false);
  useEffect(()=>()=>clearInterval(timer.current),[]);
  const id=String(task?.id||task?.taskId||'');
  const background=task?.images?.find(i=>i.url?.endsWith('_04_css.svg'))?.url;
  const add=(type,path=[])=>{if(TYPES.includes(type)&&path.length<5&&!running)setBlocks(old=>updateList(old,path,list=>[...list,make(type)]));};
  const edit=(path,i,patch)=>setBlocks(old=>updateList(old,path,list=>list.map((b,j)=>i===j?{...b,...patch}:b)));
  const drop=(e,path)=>{e.preventDefault();e.stopPropagation();add(e.dataTransfer.getData('text/plain'),path);};
  const count=list=>list.reduce((n,b)=>n+1+count(b.children),0);
  const reset=()=>{clearInterval(timer.current);setRunning(false);setBlocks([]);setDrawn([]);setStatus('');};
  const start=()=>{
    if(running||position!==1)return;
    let points;try{points=artistRun(blocks);}catch(e){setStatus(e.message);return;}
    setStatus('');setDrawn(points.slice(0,1));setRunning(true);
    let i=1;
    timer.current=setInterval(()=>{
      setDrawn(points.slice(0,++i));
      if(i>=points.length){
        clearInterval(timer.current);setRunning(false);
        const correct=artistMatches(points);
        setStatus(correct?'Correct!':'Try again. Follow the complete outline.');
        if(correct&&!reported.current&&!completedTaskIds.includes(id)){
          reported.current=true;
          onTaskCompleted?.({taskId:id,activityType:'artist-task',completed:true,isCorrect:true,score:1,maxScore:1,autoTransition:true});
        }
      }
    },180);
  };
  function renderList(list,path=[]){
    return <div onDragOver={e=>e.preventDefault()} onDrop={e=>drop(e,path)} style={{minHeight:40,padding:8,border:'1px dashed #ccd5d0',borderRadius:6}}>
      {list.map((b,i)=><div key={i} style={{...blockStyle,background:b.type==='repeat'?'#5ba55b':'#5ba58c'}}>
        {b.type}{' '}
        {b.type!=='repeat'&&<select disabled={running} value={b.direction} onChange={e=>edit(path,i,{direction:e.target.value})}>{(b.type==='move'?['forward','backward']:['right','left']).map(v=><option key={v}>{v}</option>)}</select>}{' '}
        {b.type==='move'?'by ':''}<select disabled={running} value={b.value} onChange={e=>edit(path,i,{value:Number(e.target.value)})}>{(b.type==='move'?[25,50,75,100,125,150,200]:b.type==='turn'?[30,45,60,90,120,135,180]:[2,3,4,5,6,8,10,12]).map(v=><option key={v}>{v}</option>)}</select>{b.type==='turn'?'°':b.type==='repeat'?' times':''}
        <button disabled={running} aria-label="Remove block" onClick={()=>setBlocks(old=>updateList(old,path,l=>l.filter((_,j)=>i!==j)))} style={{marginLeft:8}}>×</button>
        {b.type==='repeat'&&<div style={{background:'#fff',color:'#333',marginTop:8}}>{renderList(b.children,[...path,i])}<div style={{display:'flex',gap:4,flexWrap:'wrap'}}>{TYPES.map(t=><button key={t} disabled={running||path.length>=4} onClick={()=>add(t,[...path,i])}>+ {t}</button>)}</div></div>}
      </div>)}
      {!list.length&&<small style={{color:'#667'}}>Drop commands here</small>}
    </div>;
  }
  // Do not silently replace missing reference geometry with invented answers.
  if(position!==1)return <section style={{padding:32,textAlign:'center'}}><h2>{TITLES[position-1]||task?.title}</h2><p>The original drawing reference for this activity is not available yet.</p><p>This task cannot be completed until its drawing reference is restored.</p></section>;
  return <section style={{display:'grid',gridTemplateColumns:'minmax(160px, 18%) minmax(260px, 1fr) minmax(280px, 42%)',minHeight:480,background:'#fff',color:'#17202b'}}>
    <aside style={{padding:16,background:'#eee'}}>{TYPES.map(t=><button key={t} draggable={!running} disabled={running} onDragStart={e=>e.dataTransfer.setData('text/plain',t)} onClick={()=>add(t)} style={{...blockStyle,display:'block',border:0,background:t==='repeat'?'#5ba55b':'#5ba58c'}}>{t==='move'?'move forward by 100':t==='turn'?'turn right 90°':'repeat 4 times'}</button>)}</aside>
    <div style={{padding:18,overflow:'auto'}}><div style={{textAlign:'right',color:'#667'}}>commands used: {count(blocks)}</div><div style={{...blockStyle,background:'#ff6300'}}>When Start clicked</div>{renderList(blocks)}</div>
    <div style={{display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',backgroundColor:'#d2edc6',backgroundImage:background?'url('+background+')':undefined,backgroundSize:'cover',backgroundPosition:'center',padding:20}}>
      <svg viewBox="-150 -120 450 390" style={{width:'100%',maxHeight:520}}><polyline points={TARGET.map(p=>p.join(',')).join(' ')} fill="none" stroke="#77927b" strokeWidth="5" strokeLinejoin="round" opacity=".7"/><polyline points={drawn.map(p=>p.join(',')).join(' ')} fill="none" stroke="#18201d" strokeWidth="3" strokeLinejoin="round"/><circle cx="0" cy="0" r="4" fill="#111"/><path d="M 0 0 L 20 0 L 15 -4 M 20 0 L 15 4" stroke="#111" strokeWidth="2" fill="none"/></svg>
      <div style={{display:'flex',gap:10}}><button disabled={running} onClick={start} style={{background:'#62a744',color:'white',border:0,padding:'12px 24px',borderRadius:24}}>▶ Run</button><button onClick={reset}>Reset</button></div><p>{TITLES[0]}</p><p role="status">{status}</p>
    </div>
  </section>;
}
