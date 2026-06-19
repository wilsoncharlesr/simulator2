import React, { useState, useEffect, useCallback, useRef } from 'react';
import { KeyRound, Eye, Search, Unlock, AlertTriangle, Check, Cpu, Bookmark, X } from 'lucide-react';
import { quantumDrawPowerball } from '../utils/quantumRng';
import { getSavedPredictions } from '../utils/savedPredictions';

const PREDICT_COUNT = 3;

const TYPE_LABELS = {
  random: 'Random', weighted: 'Weighted', quantum: 'Quantum', super: 'Super',
  quick: 'Quick Pick',
};

// Only Quantum draws are a pure function of a single recoverable timestamp seed.
const isCrackable = (entry) => entry?.type === 'quantum' && typeof entry?.seed === 'number';

const DrawBalls = ({ draw }) => (
  <div className="table-balls" style={{ gap: '0.4rem' }}>
    {draw.slice(0, 5).map((n, i) => (
      <span key={i} className="table-ball">{n}</span>
    ))}
    <span className="table-ball power">{draw[5]}</span>
  </div>
);

const loadSavedSnapshot = (selectedId = '') => {
  const all = getSavedPredictions();
  let nextSelectedId = selectedId;
  if (all.length && !all.some(e => String(e.id) === String(selectedId))) {
    const firstCrackable = all.find(isCrackable);
    nextSelectedId = String((firstCrackable || all[0]).id);
  }
  return { savedList: all, selectedId: nextSelectedId };
};

function CrackRngPage() {
  const workerRef = useRef(null);
  const requestIdRef = useRef(0);
  const [source, setSource] = useState('synthetic'); // synthetic | saved
  const [observeCount, setObserveCount] = useState(2);
  const [windowSec, setWindowSec] = useState(20);
  const [phase, setPhase] = useState('idle'); // idle | cracking | done
  const [result, setResult] = useState(null);

  const [savedState, setSavedState] = useState(() => loadSavedSnapshot());
  const { savedList, selectedId } = savedState;
  const setSelectedId = (id) => setSavedState(prev => ({ ...prev, selectedId: id }));

  const loadSaved = useCallback(() => {
    setSavedState(prev => loadSavedSnapshot(prev.selectedId));
  }, []);

  useEffect(() => () => {
    workerRef.current?.terminate();
    workerRef.current = null;
  }, []);

  const selectedEntry = savedList.find(e => String(e.id) === String(selectedId)) || null;
  const selectedCrackable = isCrackable(selectedEntry);

  const runCrackJob = (payload) => new Promise((resolve, reject) => {
    workerRef.current?.terminate();
    const worker = new Worker(new URL('../workers/rngCracker.worker.js', import.meta.url), { type: 'module' });
    workerRef.current = worker;
    const requestId = requestIdRef.current + 1;
    requestIdRef.current = requestId;

    worker.onmessage = (event) => {
      if (event.data.requestId !== requestId) return;
      worker.terminate();
      if (workerRef.current === worker) workerRef.current = null;
      resolve(event.data);
    };
    worker.onerror = (event) => {
      worker.terminate();
      if (workerRef.current === worker) workerRef.current = null;
      reject(new Error(event.message || 'RNG worker failed'));
    };
    worker.postMessage({ ...payload, requestId });
  });

  const buildSyntheticJob = () => {
    const secretT = Date.now();
    const windowMs = windowSec * 1000;
    const offset = Math.floor(Math.random() * windowMs);
    const searchStart = secretT - offset;

    const observed = [];
    for (let k = 0; k < observeCount; k++) observed.push(quantumDrawPowerball(secretT + k));
    const actualFuture = [];
    for (let k = 0; k < PREDICT_COUNT; k++) actualFuture.push(quantumDrawPowerball(secretT + observeCount + k));

    return {
      mode: 'synthetic',
      secretT,
      windowMs,
      observed,
      actualFuture,
      workerPayload: {
        observed,
        searchStart,
        windowMs,
        predictionOffset: observeCount,
        predictionCount: PREDICT_COUNT,
      },
    };
  };

  const buildSavedJob = () => {
    const entry = selectedEntry;
    const secretT = entry.seed;
    const windowMs = windowSec * 1000;
    const offset = Math.floor(Math.random() * windowMs);
    const searchStart = secretT - offset;

    const observed = [entry.balls]; // a single leaked output: the draw you saved
    return {
      mode: 'saved',
      entry,
      secretT,
      windowMs,
      observed,
      workerPayload: {
        observed,
        searchStart,
        windowMs,
        predictionOffset: 1,
        predictionCount: PREDICT_COUNT,
        includeReproduced: true,
      },
    };
  };

  const run = async () => {
    if (source === 'saved' && !selectedCrackable) return;
    setPhase('cracking');
    setResult(null);

    const job = source === 'saved' ? buildSavedJob() : buildSyntheticJob();
    try {
      const cracked = await runCrackJob(job.workerPayload);
      const nextResult = job.mode === 'saved'
        ? {
          mode: 'saved',
          entry: job.entry,
          secretT: job.secretT,
          windowMs: job.windowMs,
          observed: job.observed,
          reproduced: cracked.reproduced,
          continuation: cracked.predicted,
          seed: cracked.seed,
          tested: cracked.tested,
          elapsed: cracked.elapsed,
          found: cracked.found,
        }
        : {
          mode: 'synthetic',
          secretT: job.secretT,
          windowMs: job.windowMs,
          observed: job.observed,
          actualFuture: job.actualFuture,
          predicted: cracked.predicted,
          seed: cracked.seed,
          tested: cracked.tested,
          elapsed: cracked.elapsed,
          found: cracked.found,
        };

      setResult(nextResult);
      setPhase('done');
    } catch (error) {
      setResult({
        mode: job.mode,
        entry: job.entry,
        secretT: job.secretT,
        windowMs: job.windowMs,
        observed: job.observed,
        predicted: [],
        continuation: [],
        seed: null,
        tested: 0,
        elapsed: 0,
        found: false,
        error: error.message,
      });
      setPhase('done');
    }
  };

  const seedMatches = result?.found && result.seed === result.secretT;
  const syntheticCorrect = result?.mode === 'synthetic' && result.found &&
    result.predicted.every((d, i) => d.join(',') === result.actualFuture[i].join(','));
  const reproductionOk = result?.mode === 'saved' && result.found &&
    result.reproduced.join(',') === result.observed[0].join(',');

  return (
    <div className="app-container">
      <header className="header glass-panel">
        <h1 className="text-gradient">RNG Lab</h1>
        <p>Recover a deterministic PRNG's seed from its output — then predict its next draws exactly</p>
      </header>

      {/* Honest disclaimer */}
      <section className="glass-panel">
        <div className="card-body" style={{ display: 'flex', gap: '1rem', alignItems: 'flex-start' }}>
          <AlertTriangle size={22} color="#fbbf24" style={{ flexShrink: 0, marginTop: '0.15rem' }} />
          <p style={{ color: 'var(--text-muted)', lineHeight: 1.7, margin: 0 }}>
            This cracks <strong style={{ color: 'var(--text-main)' }}>this app's own</strong> quantum draw
            generator, whose output is fully determined by a millisecond timestamp seed
            (<code>mulberry32</code> in <code>quantumRng.js</code>). Only <strong style={{ color: 'var(--text-main)' }}>Quantum</strong> draws
            are recoverable — Random / Weighted / Super use <code>Math.random()</code> or hidden state and are not a pure
            function of one seed. A <strong style={{ color: 'var(--text-main)' }}>real Powerball drawing</strong> is a
            physical process produced by no software RNG — it cannot be predicted by this or any algorithm. Educational
            demonstration only.
          </p>
        </div>
      </section>

      {/* Controls */}
      <section className="glass-panel">
        <div className="card-header">
          <h2><Cpu size={20} color="var(--accent-neon)" /> Attack Parameters</h2>
        </div>
        <div className="card-body">
          {/* Target source toggle */}
          <div style={{ marginBottom: '1.5rem' }}>
            <span style={{ color: 'var(--text-muted)', fontSize: '0.9rem', display: 'block', marginBottom: '0.5rem' }}>Target</span>
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
              {[
                { id: 'synthetic', label: 'New synthetic draw' },
                { id: 'saved', label: 'A saved draw' },
              ].map(opt => (
                <button
                  key={opt.id}
                  className="btn"
                  onClick={() => { setSource(opt.id); if (opt.id === 'saved') loadSaved(); }}
                  style={{
                    padding: '0.5rem 1rem',
                    background: source === opt.id ? undefined : 'var(--card-bg)',
                    boxShadow: source === opt.id ? undefined : 'none',
                  }}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Saved-draw picker */}
          {source === 'saved' && (
            <div style={{ marginBottom: '1.5rem' }}>
              {savedList.length === 0 ? (
                <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>
                  No saved draws yet. Go to the <strong>Simulator</strong>, run a <strong>Quantum Draw</strong>, and click
                  <strong> Save</strong> next to the Powerball — then come back here.
                </p>
              ) : (
                <label style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', maxWidth: '520px' }}>
                  <span style={{ color: 'var(--text-muted)', fontSize: '0.9rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                    <Bookmark size={15} /> Pick a saved draw to crack
                  </span>
                  <select
                    value={selectedId}
                    onChange={(e) => setSelectedId(e.target.value)}
                    style={{
                      padding: '0.5rem 0.6rem', borderRadius: '6px', border: '1px solid var(--glass-border)',
                      background: 'var(--card-bg)', color: 'var(--text-main)', fontSize: '0.9rem',
                    }}
                  >
                    {savedList.map(e => (
                      <option key={e.id} value={String(e.id)}>
                        {(TYPE_LABELS[e.type] || e.type)} · {e.balls.slice(0, 5).join('-')} | PB {e.balls[5]}
                        {isCrackable(e) ? '' : '  (not crackable)'}
                        {e.dateSaved ? ` · ${new Date(e.dateSaved).toLocaleDateString()}` : ''}
                      </option>
                    ))}
                  </select>
                  {selectedEntry && !selectedCrackable && (
                    <span style={{ color: '#fbbf24', fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                      <X size={14} /> This is a <strong>{TYPE_LABELS[selectedEntry.type] || selectedEntry.type}</strong> draw —
                      only Quantum draws carry a recoverable seed. Generate a Quantum draw in the Simulator to crack one.
                    </span>
                  )}
                </label>
              )}
            </div>
          )}

          {/* Synthetic-only: number of leaked outputs */}
          {source === 'synthetic' && (
            <label style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', maxWidth: '320px', marginBottom: '1.5rem' }}>
              <span style={{ color: 'var(--text-muted)', fontSize: '0.9rem', display: 'flex', justifyContent: 'space-between' }}>
                <span>Observed draws (leaked outputs)</span>
                <strong style={{ color: 'var(--text-main)' }}>{observeCount}</strong>
              </span>
              <input type="range" min="1" max="4" step="1" value={observeCount}
                onChange={(e) => setObserveCount(parseInt(e.target.value, 10))} style={{ cursor: 'pointer' }} />
              <span style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>
                More leaked outputs → the recovered seed is provably unique (no collisions).
              </span>
            </label>
          )}

          {/* Search window */}
          <label style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', maxWidth: '320px', marginBottom: '1.5rem' }}>
            <span style={{ color: 'var(--text-muted)', fontSize: '0.9rem', display: 'flex', justifyContent: 'space-between' }}>
              <span>Search window (how vaguely you know the time)</span>
              <strong style={{ color: 'var(--text-main)' }}>{windowSec}s</strong>
            </span>
            <input type="range" min="5" max="60" step="5" value={windowSec}
              onChange={(e) => setWindowSec(parseInt(e.target.value, 10))} style={{ cursor: 'pointer' }} />
            <span style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>
              = {(windowSec * 1000).toLocaleString()} candidate seeds to brute-force.
            </span>
          </label>

          <button
            className="btn"
            onClick={run}
            disabled={phase === 'cracking' || (source === 'saved' && !selectedCrackable)}
            style={{ width: '260px', justifyContent: 'center' }}
          >
            <Unlock size={18} /> {phase === 'cracking'
              ? 'Cracking…'
              : source === 'saved' ? 'Crack This Saved Draw' : 'Generate Secret Draw & Crack'}
          </button>
        </div>
      </section>

      {/* Results */}
      {result && (
        <>
          {/* Step 1: the leaked output(s) */}
          <section className="glass-panel">
            <div className="card-header">
              <h2><Eye size={20} color="var(--accent-purple)" /> Step 1 — What the attacker sees</h2>
            </div>
            <div className="card-body">
              <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: '1rem' }}>
                {result.mode === 'saved'
                  ? <>One leaked output: the <strong>{TYPE_LABELS[result.entry.type]}</strong> draw you saved from the Simulator. The attacker sees only the numbers and a rough time window — the seed is hidden.</>
                  : <>The machine generated {result.observed.length} draw{result.observed.length > 1 ? 's' : ''} from consecutive secret seeds. The attacker sees only the numbers and a rough time window — the seed is hidden.</>}
              </p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                {result.observed.map((d, i) => (
                  <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                    <span style={{ color: 'var(--text-muted)', fontSize: '0.8rem', width: '70px' }}>output #{i + 1}</span>
                    <DrawBalls draw={d} />
                  </div>
                ))}
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginTop: '0.5rem' }}>
                  <span style={{ color: 'var(--text-muted)', fontSize: '0.8rem', width: '70px' }}>seed</span>
                  <code style={{ color: 'var(--accent-power)', fontFamily: 'monospace' }}>??? (hidden — somewhere in a {windowSec}s window)</code>
                </div>
              </div>
            </div>
          </section>

          {/* Step 2: brute force */}
          <section className="glass-panel">
            <div className="card-header">
              <h2><Search size={20} color="var(--accent-neon)" /> Step 2 — Brute-force the seed</h2>
            </div>
            <div className="card-body">
              <div className="saved-stats-grid">
                <div className="saved-stat-card">
                  <div className="saved-stat-value">{result.tested.toLocaleString()}</div>
                  <div className="saved-stat-label">Candidates tested</div>
                </div>
                <div className="saved-stat-card">
                  <div className="saved-stat-value">{result.elapsed.toFixed(1)}<span style={{ fontSize: '0.9rem' }}>ms</span></div>
                  <div className="saved-stat-label">Time to crack</div>
                </div>
                <div className="saved-stat-card highlight">
                  <div className="saved-stat-value" style={{ fontFamily: 'monospace', fontSize: '1.05rem' }}>
                    {result.found ? result.seed : '—'}
                  </div>
                  <div className="saved-stat-label">Recovered seed</div>
                </div>
                <div className="saved-stat-card">
                  <div className="saved-stat-value" style={{ color: seedMatches ? '#4ade80' : '#f87171' }}>
                    {seedMatches ? 'EXACT' : (result.found ? 'mismatch' : 'not found')}
                  </div>
                  <div className="saved-stat-label">vs. true secret seed</div>
                </div>
              </div>
              {seedMatches && (
                <p style={{ color: '#4ade80', marginTop: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <Check size={18} /> Recovered the exact secret timestamp the generator used. Its full state is now known.
                </p>
              )}
            </div>
          </section>

          {/* Step 3a: prediction (synthetic) */}
          {result.mode === 'synthetic' && result.found && (
            <section className="glass-panel">
              <div className="card-header">
                <h2><KeyRound size={20} color="var(--accent-power)" /> Step 3 — Predict the next draws</h2>
              </div>
              <div className="card-body">
                <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: '1rem' }}>
                  With the seed known, the attacker computes the next {PREDICT_COUNT} draws <em>before</em> the
                  machine reveals them. Because the generator is deterministic, they match exactly.
                </p>
                <div style={{ overflowX: 'auto' }}>
                  <table className="predictions-table">
                    <thead>
                      <tr><th>#</th><th>Attacker's prediction</th><th>Machine's actual draw</th><th>Match</th></tr>
                    </thead>
                    <tbody>
                      {result.predicted.map((p, i) => {
                        const a = result.actualFuture[i];
                        const ok = p.join(',') === a.join(',');
                        return (
                          <tr key={i}>
                            <td style={{ color: 'var(--text-muted)' }}>{i + 1}</td>
                            <td><DrawBalls draw={p} /></td>
                            <td><DrawBalls draw={a} /></td>
                            <td>
                              <span style={{ color: ok ? '#4ade80' : '#f87171', display: 'inline-flex', alignItems: 'center', gap: '0.3rem', fontWeight: 600 }}>
                                {ok ? <><Check size={16} /> exact</> : 'mismatch'}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                {syntheticCorrect && (
                  <p style={{ color: '#4ade80', marginTop: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <Check size={18} /> All {PREDICT_COUNT} future draws predicted correctly — the RNG is fully broken.
                  </p>
                )}
              </div>
            </section>
          )}

          {/* Step 3b: reproduction + continuation (saved) */}
          {result.mode === 'saved' && result.found && (
            <section className="glass-panel">
              <div className="card-header">
                <h2><KeyRound size={20} color="var(--accent-power)" /> Step 3 — Reproduce & predict the stream</h2>
              </div>
              <div className="card-body">
                <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: '1rem' }}>
                  Proof of recovery: feeding the recovered seed back into the generator reproduces your saved draw exactly —
                  the "random" simulator number was fully determined by its seed.
                </p>
                <table className="predictions-table" style={{ marginBottom: '1.5rem' }}>
                  <thead>
                    <tr><th>Your saved draw</th><th>Regenerated from recovered seed</th><th>Match</th></tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td><DrawBalls draw={result.observed[0]} /></td>
                      <td><DrawBalls draw={result.reproduced} /></td>
                      <td>
                        <span style={{ color: reproductionOk ? '#4ade80' : '#f87171', display: 'inline-flex', alignItems: 'center', gap: '0.3rem', fontWeight: 600 }}>
                          {reproductionOk ? <><Check size={16} /> exact</> : 'mismatch'}
                        </span>
                      </td>
                    </tr>
                  </tbody>
                </table>

                <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: '1rem' }}>
                  The next {PREDICT_COUNT} outputs this seed stream would produce (seed+1, +2, +3):
                </p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                  {result.continuation.map((d, i) => (
                    <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                      <span style={{ color: 'var(--text-muted)', fontSize: '0.8rem', width: '70px' }}>next #{i + 1}</span>
                      <DrawBalls draw={d} />
                    </div>
                  ))}
                </div>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.8rem', marginTop: '1.25rem', lineHeight: 1.7 }}>
                  <strong style={{ color: 'var(--text-main)' }}>Honest note:</strong> these are the deterministic continuation of
                  the cracked seed — reproducible by anyone with the seed. They are <em>not</em> a forecast of your next
                  independent Simulator click, which draws a brand-new timestamp. The lesson is that once a non-cryptographic
                  generator is seeded, every one of its outputs is knowable. The fix is a CSPRNG
                  (<code>crypto.getRandomValues</code>); real lotteries avoid software RNGs entirely and use physical entropy.
                </p>
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}

export default CrackRngPage;
