import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { AudioLines, Play, Pause, RotateCcw, ArrowRight, Check, X, Trophy, Disc3, Headphones, ChevronRight, Globe2 } from 'lucide-react';
import './styles.css';

const rounds = [
  { decade: '1980s', options: ['1970s', '1980s', '1990s'], origin: 'Mexico', detail: 'Demo round 01' },
  { decade: '2000s', options: ['1990s', '2000s', '2010s'], origin: 'Japan', detail: 'Demo round 02' },
  { decade: '1970s', options: ['1960s', '1970s', '1980s'], origin: 'International', detail: 'Demo round 03' },
  { decade: '2010s', options: ['1990s', '2000s', '2010s'], origin: 'Latin America & Spain', detail: 'Demo round 04' },
  { decade: '1990s', options: ['1980s', '1990s', '2000s'], origin: 'International', detail: 'Demo round 05' },
];
const DURATION = 30;
const bars = [16, 26, 36, 24, 50, 32, 65, 43, 78, 52, 35, 67, 86, 55, 72, 38, 64, 24, 45, 75, 51, 28, 42, 18];
const fmt = seconds => '0:' + String(Math.floor(seconds)).padStart(2, '0');

function App() {
  const [index, setIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [selection, setSelection] = useState(null);
  const [revealed, setRevealed] = useState(false);
  const [complete, setComplete] = useState(false);
  const round = rounds[index];

  useEffect(() => {
    if (!playing) return;
    const start = performance.now() - elapsed * 1000;
    const interval = window.setInterval(() => {
      const next = Math.min(DURATION, (performance.now() - start) / 1000);
      setElapsed(next);
      if (next >= DURATION) setPlaying(false);
    }, 80);
    return () => window.clearInterval(interval);
  }, [playing]);

  function toggle() {
    if (revealed) return;
    if (!playing && elapsed >= DURATION) setElapsed(0);
    setPlaying(value => !value);
  }
  function resetPlayback() {
    setPlaying(false);
    setElapsed(0);
  }
  function reveal() {
    if (!selection || revealed) return;
    setPlaying(false);
    setRevealed(true);
    if (selection === round.decade) setScore(s => s + 1);
  }
  function next() {
    resetPlayback();
    setSelection(null);
    setRevealed(false);
    if (index === rounds.length - 1) setComplete(true);
    else setIndex(i => i + 1);
  }
  function restart() {
    setIndex(0);
    setScore(0);
    setComplete(false);
    setRevealed(false);
    setSelection(null);
    resetPlayback();
  }

  return (
    <div className="shell">
      <header className="topbar">
        <div className="brand"><span className="brand-mark"><AudioLines size={23} strokeWidth={2.5}/></span><span>la<span className="brand-accent">rokola.</span></span></div>
        <div className="demo-tag"><span/> Demo</div>
      </header>

      <main>
        {complete ? (
          <section className="result panel" aria-live="polite">
            <div className="trophy"><Trophy size={48}/></div>
            <h1>Session complete</h1>
            <div className="final-score">{score}<span> / {rounds.length}</span></div>
            <p>Correct answers in this demo.</p>
            <button className="primary" onClick={restart}>Play again <RotateCcw size={20}/></button>
          </section>
        ) : <>
          <div className="game-header">
            <div><p className="muted round-label">ROUND {index + 1} / {rounds.length}</p><h1>Guess the era.</h1></div>
            <div className="score"><Trophy size={18}/><span>{score}</span><small>pts</small></div>
          </div>
          <div className="rounds" aria-label={`Round ${index+1} of ${rounds.length}`}>
            {rounds.map((_, i) => <span key={i} className={i < index ? 'past' : i === index ? 'current' : ''}/>)}
          </div>
          <div className="game-grid">
            <section className="player panel">
              <div className="player-top"><span><Headphones size={16}/> Preview</span><span className="duration">30 sec</span></div>
              <div className="record-stage" aria-hidden="true">
                <div className="record-shadow"/>
                <div className={'record ' + (playing ? 'spinning' : '')}>
                  <div className="record-label"><Disc3 size={36} strokeWidth={1.4}/></div>
                </div>
              </div>
              <div className="wave" aria-hidden="true">{bars.map((h,i)=><i key={i} className={i / bars.length < elapsed / DURATION ? 'passed' : ''} style={{'--bar':h + '%','--delay':(i%7)*.085 + 's'}}/>)}</div>
              <div className="progress-track" role="progressbar" aria-label="Demo timer" aria-valuemin={0} aria-valuemax={DURATION} aria-valuenow={Math.floor(elapsed)}><span style={{width:elapsed / DURATION * 100 + '%'}}/></div>
              <div className="times"><span>{fmt(elapsed)}</span><span>0:30</span></div>
              <div className="controls">
                <button className="icon-btn reset" onClick={resetPlayback} disabled={revealed} aria-label="Reset preview"><RotateCcw size={22}/></button>
                <button className="play" onClick={toggle} disabled={revealed} aria-label={playing ? 'Pause demo timer' : 'Play demo timer'}>{playing ? <Pause size={30} fill="currentColor"/> : <Play size={30} fill="currentColor"/>}</button>
                <div className="control-spacer" />
              </div>
              <p className="silent-note">Silent demo · audio not connected</p>
            </section>

            <section className="guess panel">
              {revealed ? <div className="reveal" aria-live="polite">
                <div className={'answer-icon '+(selection===round.decade?'right':'wrong')}>{selection===round.decade?<Check size={32}/>:<X size={32}/>}</div>
                <h2>{selection===round.decade?'Spot on!':'Not quite.'}</h2>
                <div className="answer-year">{round.decade}</div>
                <p className="muted">{round.detail} · {round.origin}</p>
                <button className="primary" onClick={next}>{index===rounds.length-1?'See results':'Next round'}<ArrowRight size={21}/></button>
              </div> : <>
                <h2>Which decade?</h2>
                <div className="options" role="group" aria-label="Decade options">
                  {round.options.map(option=><button key={option} className={'option ' + (selection===option?'selected':'')} onClick={()=>setSelection(option)} aria-pressed={selection===option}><span>{option}</span>{selection===option?<Check size={20}/>:<ChevronRight size={19}/>}</button>)}
                </div>
                <button className="primary" disabled={!selection} onClick={reveal}>Lock in <ArrowRight size={21}/></button>
              </>}
            </section>
          </div>
        </>}
        <footer><Globe2 size={15}/> Music from around the world</footer>
      </main>
    </div>
  );
}

createRoot(document.getElementById('root')).render(<App />);
