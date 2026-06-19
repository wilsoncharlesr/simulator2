import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Target, Zap, Shuffle, BarChart3, Flame, Snowflake, Save, Check, Bookmark } from 'lucide-react';
import { generateWeightedPool, pickFromWeightedPool, calculateDrawProbability } from '../utils/probability';
import { savePrediction, isPredictionSaved } from '../utils/savedPredictions';
import { formatOdds, formatOddsLong } from '../utils/formatProbability';
import DataStatusBanner from '../components/DataStatusBanner';
import CopyDrawButton from '../components/CopyDrawButton';

function PredictionPage({ dataLoaded, dataLoading, dataError, frequencies }) {
  const navigate = useNavigate();
  const revealIntervalRef = useRef(null);
  const [predictions, setPredictions] = useState([]);
  const [activePrediction, setActivePrediction] = useState(null);
  const [animating, setAnimating] = useState(false);
  const [savedIds, setSavedIds] = useState(new Set());

  const clearRevealInterval = () => {
    if (revealIntervalRef.current) {
      clearInterval(revealIntervalRef.current);
      revealIntervalRef.current = null;
    }
  };

  useEffect(() => () => clearRevealInterval(), []);

  const generateQuickPick = () => {
    const mainBalls = [];
    while (mainBalls.length < 5) {
      const num = Math.floor(Math.random() * 69) + 1;
      if (!mainBalls.includes(num)) mainBalls.push(num);
    }
    mainBalls.sort((a, b) => a - b);
    const powerBall = Math.floor(Math.random() * 26) + 1;
    return [...mainBalls, powerBall];
  };

  const generateWeightedPick = () => {
    if (!frequencies) return null;
    const mainPool = generateWeightedPool(frequencies.mainBallsArray);
    const powerPool = generateWeightedPool(frequencies.powerBallsArray);
    const mainBalls = pickFromWeightedPool(mainPool, 5);
    const powerBall = powerPool[Math.floor(Math.random() * powerPool.length)];
    return [...mainBalls, powerBall];
  };

  const runPrediction = (pickType) => {
    clearRevealInterval();
    setAnimating(true);
    const balls = pickType === 'quick' ? generateQuickPick() : generateWeightedPick();
    if (!balls) {
      setAnimating(false);
      return;
    }

    const prob = frequencies ? calculateDrawProbability(balls, frequencies) : 0;
    const newPrediction = {
      id: Date.now(),
      type: pickType,
      balls,
      probability: prob,
      timestamp: new Date().toLocaleTimeString(),
    };

    setActivePrediction({ ...newPrediction, revealed: 0 });
    let revealed = 0;
    revealIntervalRef.current = setInterval(() => {
      revealed++;
      if (revealed <= 6) {
        setActivePrediction(prev => ({ ...prev, revealed }));
      } else {
        clearRevealInterval();
        setAnimating(false);
        setPredictions(prev => [newPrediction, ...prev].slice(0, 10));
      }
    }, 300);
  };

  const handleSave = (pred) => {
    savePrediction(pred);
    setSavedIds(prev => new Set([...prev, pred.id]));
  };

  const handleSaveAll = () => {
    predictions.forEach(pred => {
      if (!savedIds.has(pred.id) && !isPredictionSaved(pred.id)) {
        savePrediction(pred);
      }
    });
    setSavedIds(new Set(predictions.map(p => p.id)));
  };

  const hotNumbers = frequencies?.mainBallsArray?.slice(0, 10) || [];
  const coldNumbers = frequencies?.mainBallsArray?.slice(-10).reverse() || [];
  const hotPower = frequencies?.powerBallsArray?.slice(0, 5) || [];
  const coldPower = frequencies?.powerBallsArray?.slice(-5).reverse() || [];

  return (
    <div className="app-container">
      <header className="header glass-panel">
        <h1 className="text-gradient">Number Predictions</h1>
        <p>Frequency-weighted picks & true random quick picks</p>
      </header>

      <DataStatusBanner dataLoaded={dataLoaded} dataLoading={dataLoading} dataError={dataError} />

      <section className="glass-panel">
        <div className="card-header">
          <h2><Target size={20} color="var(--accent-neon)" /> Generate Predictions</h2>
        </div>
        <div className="card-body">
          <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', marginBottom: '2rem' }}>
            <button className="btn" onClick={() => runPrediction('quick')} disabled={!dataLoaded || animating}>
              <Shuffle size={18} /> Quick Pick
            </button>
            <button className="btn" onClick={() => runPrediction('weighted')} disabled={!dataLoaded || animating}>
              <Zap size={18} /> Weighted Prediction
            </button>
          </div>

          {activePrediction && (
            <div className="prediction-display">
              <div className="prediction-label">
                {activePrediction.type === 'quick' ? 'Quick Pick' : 'Weighted Prediction'}
              </div>
              <div className="prediction-balls">
                {activePrediction.balls.map((ball, i) => (
                  <div
                    key={i}
                    className={`prediction-ball ${i === 5 ? 'power' : ''} ${i < activePrediction.revealed ? 'revealed' : ''}`}
                  >
                    {i < activePrediction.revealed ? ball : '?'}
                  </div>
                ))}
              </div>
              {activePrediction.revealed >= 6 && activePrediction.probability > 0 && (
                <div className="prediction-prob" title={formatOddsLong(activePrediction.probability)}>
                  Historical frequency score: <strong>{formatOdds(activePrediction.probability)}</strong>
                  <span className="prob-hint"> — based on how often these numbers appeared in past draws, not your chance of winning</span>
                </div>
              )}
              {activePrediction.revealed >= 6 && (
                <div style={{ marginTop: '1.5rem', display: 'flex', justifyContent: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
                  <CopyDrawButton balls={activePrediction.balls} className="btn-small" />
                  {savedIds.has(activePrediction.id) || isPredictionSaved(activePrediction.id) ? (
                    <span style={{ color: 'var(--accent-neon)', display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontWeight: 600 }}>
                      <Check size={18} /> Saved
                    </span>
                  ) : (
                    <button className="btn" onClick={() => handleSave({
                      id: activePrediction.id,
                      type: activePrediction.type,
                      balls: activePrediction.balls,
                      probability: activePrediction.probability,
                      timestamp: activePrediction.timestamp,
                    })}>
                      <Save size={18} /> Save This Prediction
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      <div className="prediction-grid">
        <section className="glass-panel">
          <div className="card-header">
            <h2><Flame size={20} color="#f97316" /> Hot Numbers</h2>
          </div>
          <div className="card-body">
            <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: '1rem' }}>
              Most frequently drawn white balls
            </p>
            <div className="number-badges hot">
              {hotNumbers.map(item => (
                <div key={item.number} className="number-badge hot">
                  <span className="badge-number">{item.number}</span>
                  <span className="badge-count">{item.count}×</span>
                </div>
              ))}
            </div>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', margin: '1rem 0 0.5rem' }}>
              Hot Powerballs
            </p>
            <div className="number-badges hot">
              {hotPower.map(item => (
                <div key={item.number} className="number-badge power-hot">
                  <span className="badge-number">{item.number}</span>
                  <span className="badge-count">{item.count}×</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="glass-panel">
          <div className="card-header">
            <h2><Snowflake size={20} color="var(--accent-neon)" /> Cold Numbers</h2>
          </div>
          <div className="card-body">
            <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: '1rem' }}>
              Least frequently drawn white balls
            </p>
            <div className="number-badges cold">
              {coldNumbers.map(item => (
                <div key={item.number} className="number-badge cold">
                  <span className="badge-number">{item.number}</span>
                  <span className="badge-count">{item.count}×</span>
                </div>
              ))}
            </div>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', margin: '1rem 0 0.5rem' }}>
              Cold Powerballs
            </p>
            <div className="number-badges cold">
              {coldPower.map(item => (
                <div key={item.number} className="number-badge power-cold">
                  <span className="badge-number">{item.number}</span>
                  <span className="badge-count">{item.count}×</span>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>

      {predictions.length > 0 && (
        <section className="glass-panel" style={{ marginTop: '2rem' }}>
          <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h2><BarChart3 size={20} color="var(--accent-secondary)" /> Prediction History</h2>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <button className="btn-small" onClick={handleSaveAll}>
                <Save size={14} /> Save All
              </button>
              <button className="btn-small" onClick={() => navigate('/saved')}>
                <Bookmark size={14} /> View Saved
              </button>
            </div>
          </div>
          <div className="card-body">
            <div className="predictions-table-wrapper">
              <table className="predictions-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Type</th>
                    <th>Numbers</th>
                    <th>Powerball</th>
                    <th>Hist. Score</th>
                    <th>Time</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {predictions.map((pred, idx) => (
                    <tr key={pred.id}>
                      <td>{predictions.length - idx}</td>
                      <td>
                        <span className={`type-badge ${pred.type}`}>
                          {pred.type === 'quick' ? 'Quick' : 'Weighted'}
                        </span>
                      </td>
                      <td>
                        <div className="table-balls">
                          {pred.balls.slice(0, 5).map((b, i) => (
                            <span key={i} className="table-ball">{b}</span>
                          ))}
                        </div>
                      </td>
                      <td><span className="table-ball power">{pred.balls[5]}</span></td>
                      <td title={formatOddsLong(pred.probability)}>{formatOdds(pred.probability)}</td>
                      <td style={{ color: 'var(--text-muted)' }}>{pred.timestamp}</td>
                      <td>
                        <div style={{ display: 'flex', gap: '0.25rem', alignItems: 'center' }}>
                          <CopyDrawButton balls={pred.balls} className="btn-icon" iconOnly />
                          {savedIds.has(pred.id) || isPredictionSaved(pred.id) ? (
                            <span style={{ color: 'var(--accent-neon)', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                              <Check size={14} />
                            </span>
                          ) : (
                            <button className="btn-icon" onClick={() => handleSave(pred)} title="Save prediction" aria-label="Save prediction">
                              <Save size={14} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}

export default PredictionPage;
