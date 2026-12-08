import React, { useState, useRef, useEffect } from 'react';
import BlockWorkspace from '../components/BlockGame/BlockWorkspace/BlockWorkspace.jsx';
import { BLOCK_TYPES, createBlockInstance } from '../components/BlockGame/BlockWorkspace/blockDefinitions.js';
import { ARTIST_LEVELS, ARTIST_FAIL_MESSAGE, artistCommands, applyArtistCommand } from './artistLevels.js';
import { checkArtistAnswer } from '../lib/supabaseProgress.js';
import './ArtistTask.css';

const TOOLBOX = ['artist_move', 'artist_turn', { type: BLOCK_TYPES.REPEAT, params: { times: 4 } }];
const MASCOT = '/vp-assets/excursion/mascot.svg';
const CHECK_ERROR_MESSAGE = 'Cannot check your answer now. Please try again.';

function TriangleHint() {
  // Hint from the original level 2 popup: exterior angle of the triangle is 120°.
  return <svg className="artist-hint-diagram" viewBox="0 0 250 140" aria-label="Triangle with a 120 degree turn">
    <path d="M10 128 L150 128 L80 7 Z" fill="none" stroke="#888" strokeWidth="1.5"/>
    <path d="M150 128 H245" stroke="#888" strokeWidth="1.5"/>
    <path d="M170 128 A20 20 0 0 0 140 111" fill="none" stroke="#888"/>
    <text x="163" y="104" fontSize="10" fill="#555" transform="rotate(35 163 104)">120°</text>
    <path d="M142 128 H160 M155 124 L161 128 L155 132" stroke="#2ecc40" strokeWidth="4" fill="none"/>
  </svg>;
}

export default function ArtistTask({ task, taskIndex, lessonId, pageId, onTaskCompleted, onNextTask, completedTaskIds = [] }) {
  const index = Number(taskIndex) || 0;
  const level = ARTIST_LEVELS[index];
  const initialPen = { x: 0, y: 0, angle: level?.heading ?? 0 };
  const [blocks, setBlocks] = useState(() => [createBlockInstance(BLOCK_TYPES.START_HAT)]);
  const [segments, setSegments] = useState([]);
  const [pen, setPen] = useState(initialPen);
  const [running, setRunning] = useState(false);
  const [hasRun, setHasRun] = useState(false);
  const [activeBlockId, setActiveBlockId] = useState(null);
  const [dialog, setDialog] = useState('intro'); // intro | success | fail | empty | error | null
  const frame = useRef(null);
  const runToken = useRef(0);
  useEffect(() => () => { runToken.current++; cancelAnimationFrame(frame.current); }, []);
  const id = String(task?.id || task?.taskId || '');
  const background = task?.images?.find((i) => i.url?.endsWith('_04_css.svg'))?.url;

  function stop() {
    runToken.current++; cancelAnimationFrame(frame.current); setRunning(false); setActiveBlockId(null);
  }
  function reset() { stop(); setPen(initialPen); setSegments([]); setHasRun(false); }

  function start() {
    if (running || !level) return;
    let commands;
    try { commands = artistCommands(blocks); } catch { setDialog('fail'); return; }
    if (!commands.length) { setDialog('empty'); return; }
    const token = ++runToken.current;
    // Graded on the server (Supabase) while the pen is animating.
    const grading = checkArtistAnswer({ lessonId, pageId, taskId: id, blocks })
      .then((result) => (result.isCorrect === true ? 'success' : 'fail'), () => 'error');
    let current = { ...initialPen }, trail = [], i = 0;
    setDialog(null); setRunning(true); setHasRun(true); setPen(current); setSegments(trail);
    function advance() {
      if (token !== runToken.current) return;
      if (i === commands.length) {
        setRunning(false); setActiveBlockId(null);
        grading.then((outcome) => {
          if (token !== runToken.current) return;
          setDialog(outcome);
          if (outcome === 'success') onTaskCompleted?.({ taskId: id, activityType: 'artist-task', completed: true, isCorrect: true, score: 1, maxScore: 1, autoTransition: false, alreadyCompleted: completedTaskIds.includes(id) });
        });
        return;
      }
      const cmd = commands[i++], from = { ...current }, to = applyArtistCommand(current, cmd);
      setActiveBlockId(cmd.id);
      const duration = cmd.type === 'turn' ? Math.max(100, cmd.value * 3) : Math.max(120, cmd.value * 5);
      let started = null;
      function tick(now) {
        if (token !== runToken.current) return;
        if (started === null) started = now;
        const t = Math.min(1, (now - started) / duration);
        const next = { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t, angle: from.angle + (to.angle - from.angle) * t };
        setPen(next);
        if (cmd.type === 'move') setSegments([...trail, [[from.x, from.y], [next.x, next.y]]]);
        if (t < 1) frame.current = requestAnimationFrame(tick);
        else {
          current = to;
          if (cmd.type === 'move') trail = [...trail, [[from.x, from.y], [to.x, to.y]]];
          advance();
        }
      }
      frame.current = requestAnimationFrame(tick);
    }
    advance();
  }

  if (!level) return null;
  const dialogText = dialog === 'intro' ? level.title
    : dialog === 'success' ? 'Congratulations! You drew it!'
    : dialog === 'empty' ? 'Add commands to draw the symbol.'
    : dialog === 'error' ? CHECK_ERROR_MESSAGE
    : ARTIST_FAIL_MESSAGE;
  function closeDialog() {
    const wasSuccess = dialog === 'success';
    setDialog(null);
    if (dialog === 'fail' || dialog === 'error') reset();
    if (wasSuccess) onNextTask?.();
  }

  return <section className="artist-task">
    <div className="artist-workspace"><BlockWorkspace blocks={blocks} onChangeBlocks={setBlocks} toolboxBlockTypes={TOOLBOX} compact activeBlockId={activeBlockId} isExecuting={running}/></div>
    <div className="artist-board" style={{ backgroundImage: background ? 'url(' + background + ')' : undefined }}>
      <svg viewBox="-200 -200 400 400" role="img" aria-label="Artist drawing board">
        {level.guide.map((path, k) => <polyline key={k} points={path.map((p) => p.join(',')).join(' ')} fill="none" stroke="#77927b" strokeWidth="4" strokeLinejoin="round" strokeLinecap="round" opacity=".75"/>)}
        {segments.map(([a, b], k) => <line key={k} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke="#db2828" strokeWidth="3" strokeLinecap="round"/>)}
        <g transform={'translate(' + pen.x + ' ' + pen.y + ') rotate(' + pen.angle + ')'} fill="#111" stroke="#111">
          <circle r="3"/><path d="M0 0 H14" strokeWidth="2"/><path d="M12 -4 L19 0 L12 4 Z" strokeWidth="0"/>
        </g>
      </svg>
      <div className="artist-controls">
        <button className={'artist-play' + (running ? ' is-running' : '')} aria-label={running ? 'Stop' : 'Start'} onClick={running ? stop : start}>
          {running ? <span className="artist-stop-icon"/> : <span className="artist-play-icon"/>}
        </button>
        <div className="artist-title">{level.title}</div>
        {hasRun && !running && <button className="artist-reset" onClick={reset}>Reset</button>}
      </div>
    </div>
    {dialog && <div className="artist-overlay">
      <div className="artist-dialog" role="dialog" aria-modal="true" aria-label={dialog === 'success' ? 'Congratulations!' : 'Task instructions'}>
        <img className="artist-mascot" src={MASCOT} alt=""/>
        <p>{dialogText}</p>
        {dialog === 'intro' && level.hintDiagram === 'triangle-120' && <TriangleHint/>}
        <button type="button" onClick={closeDialog}>{dialog === 'fail' || dialog === 'error' ? 'Try again' : 'Continue'}</button>
      </div>
    </div>}
  </section>;
}
