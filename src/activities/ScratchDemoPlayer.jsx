import { useEffect, useRef, useState } from 'react';

export default function ScratchDemoPlayer({ project, title, onTaskCompleted, alreadyCompleted = false }) {
  const frame = useRef(null);
  const reported = useRef(false);
  const completionRef = useRef({ onTaskCompleted, alreadyCompleted });
  completionRef.current = { onTaskCompleted, alreadyCompleted };
  const answerBelowStage = project === 'M2L1_1_Task_3_Demo.sb3';
  const [running, setRunning] = useState(false);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    function onMessage(event) {
      if (event.origin !== window.location.origin || event.source !== frame.current?.contentWindow) return;
      if (event.data?.type === 'SCRATCH_DEMO_RESULT' &&
          ['M2L1_1_Task_3_Demo.sb3', 'M4L4_3_Task_2_Demo.sb3', 'M4L4_1_Task_6_Demo.sb3', 'M5L2_1_Task_4_Demo.sb3', 'M2L1_2_Task_1_Demo.sb3'].includes(project) &&
          event.data.project === project && event.data.won === true &&
          !reported.current && !completionRef.current.alreadyCompleted) {
        reported.current = true;
        completionRef.current.onTaskCompleted?.({
          isCorrect: true, completed: true, score: 1, maxScore: 1, autoTransition: true,
        });
      }
      if (event.data?.type === 'SCRATCH_DEMO_RUNNING') setRunning(event.data.running === true);
      if (event.data?.type === 'SCRATCH_DEMO_READY') {
        setReady(true);
        setFailed(false);
        window.clearInterval(poll);
        window.clearTimeout(timeout);
      } else if (event.data?.type === 'SCRATCH_DEMO_ERROR') {
        setFailed(true);
        window.clearInterval(poll);
        window.clearTimeout(timeout);
      }
    }

    window.addEventListener('message', onMessage);
    const poll = window.setInterval(() => {
      frame.current?.contentWindow?.postMessage({ type: 'SCRATCH_DEMO_PING' }, window.location.origin);
    }, 300);
    const timeout = window.setTimeout(() => setFailed(true), 30000);
    return () => {
      window.removeEventListener('message', onMessage);
      window.clearInterval(poll);
      window.clearTimeout(timeout);
    };
  }, [attempt, project]);

  function control(type) {
    const player = frame.current?.contentWindow;
    if (!ready || !player) return;
    if (type === 'SCRATCH_DEMO_RUN') player.focus();
    player.postMessage({ type }, window.location.origin);
  }

  return (
    <section aria-label={title} style={{ width: 'min(100%, max(320px, calc((100dvh - 15rem) * 4 / 3)))', margin: '0 auto', border: '1px solid #c4ceda', borderRadius: 12, overflow: 'hidden', background: '#fff' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '8px 16px', background: '#e7ebef' }}>
        <button type="button" aria-label="Start demo" aria-pressed={running} disabled={!ready}
          onClick={() => control('SCRATCH_DEMO_RUN')} style={{ color: '#15803d', fontSize: 20, outline: running ? '2px solid #15803d' : undefined, background: running ? '#dcfce7' : undefined }}>⚑</button>
        <button type="button" aria-label="Stop demo" disabled={!ready}
          onClick={() => control('SCRATCH_DEMO_STOP')}>🛑</button>
        {!ready && <span role="status">{failed ? 'The demo could not load.' : 'Loading demo…'}</span>}
        {failed && <button type="button" onClick={() => {
          setFailed(false);
          setAttempt(attempt + 1);
        }}>Retry</button>}
      </div>
      <iframe
        key={attempt}
        ref={frame}
        title={title}
        src={`/scratch-gui/index.html?project=${encodeURIComponent(project)}&isPlayerOnly=true&fitStage=true&bridge=12${answerBelowStage ? '&answerBelowStage=true' : ''}`}
        allow="autoplay"
        style={{ display: 'block', width: '100%', aspectRatio: answerBelowStage ? '480 / 480' : '4 / 3', border: 0 }}
      />
    </section>
  );
}
