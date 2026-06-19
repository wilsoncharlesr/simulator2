import React, { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Bookmark, Trash2, Trophy, Hash } from 'lucide-react';
import { getSavedPredictions, deletePrediction, clearAllPredictions } from '../utils/savedPredictions';
import { formatOdds } from '../utils/formatProbability';
import CopyDrawButton from '../components/CopyDrawButton';

function SavedPredictionsPage({ frequencies, rawData }) {
  const [saved, setSaved] = useState(() => getSavedPredictions());
  const [confirmClear, setConfirmClear] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  const handleDelete = (id) => {
    if (confirmDeleteId !== id) {
      setConfirmDeleteId(id);
      setTimeout(() => setConfirmDeleteId(null), 3000);
      return;
    }
    deletePrediction(id);
    setSaved(getSavedPredictions());
    setConfirmDeleteId(null);
  };

  const handleClearAll = () => {
    if (confirmClear) {
      clearAllPredictions();
      setSaved([]);
      setConfirmClear(false);
    } else {
      setConfirmClear(true);
      setTimeout(() => setConfirmClear(false), 3000);
    }
  };

  const matchAnalysis = useMemo(() => {
    if (!rawData?.length || !saved.length) return [];
    return saved.map(pred => {
      const predMain = pred.balls.slice(0, 5);
      const predPower = pred.balls[5];
      let bestMainCount = 0;
      let bestPowerMatch = false;
      let bestDate = '';

      for (const draw of rawData) {
        const mainMatches = predMain.filter(n => draw.mainBalls.includes(n)).length;
        const powerMatch = predPower === draw.powerBall;
        const score = mainMatches * 2 + (powerMatch ? 1 : 0);
        const bestScore = bestMainCount * 2 + (bestPowerMatch ? 1 : 0);
        if (score > bestScore) {
          bestMainCount = mainMatches;
          bestPowerMatch = powerMatch;
          bestDate = draw.date;
        }
      }
      return { id: pred.id, bestMainCount, bestPowerMatch, bestDate };
    });
  }, [saved, rawData]);

  const savedNumberFreq = useMemo(() => {
    if (!saved.length) return { main: [], power: [] };
    const mainCounts = {};
    const powerCounts = {};
    saved.forEach(pred => {
      pred.balls.slice(0, 5).forEach(n => {
        mainCounts[n] = (mainCounts[n] || 0) + 1;
      });
      powerCounts[pred.balls[5]] = (powerCounts[pred.balls[5]] || 0) + 1;
    });
    const main = Object.entries(mainCounts)
      .map(([num, count]) => ({ number: parseInt(num), count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 15);
    const power = Object.entries(powerCounts)
      .map(([num, count]) => ({ number: parseInt(num), count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);
    return { main, power };
  }, [saved]);

  const summary = useMemo(() => {
    if (!saved.length) return null;
    const quickCount = saved.filter(p => p.type === 'quick').length;
    const weightedCount = saved.filter(p => p.type === 'weighted').length;
    const avgProb = saved.reduce((sum, p) => sum + (p.probability || 0), 0) / saved.length;
    const bestMatch = matchAnalysis.reduce((best, m) => {
      const score = m.bestMainCount * 2 + (m.bestPowerMatch ? 1 : 0);
      const bestScore = best.bestMainCount * 2 + (best.bestPowerMatch ? 1 : 0);
      return score > bestScore ? m : best;
    }, { bestMainCount: 0, bestPowerMatch: false, bestDate: '' });
    return { total: saved.length, quickCount, weightedCount, avgProb, bestMatch };
  }, [saved, matchAnalysis]);

  return (
    <div className="app-container">
      <header className="header glass-panel">
        <h1 className="text-gradient">Saved Predictions</h1>
        <p>Your bookmarked picks, compared against historical draws</p>
      </header>

      {summary && (
        <section className="glass-panel">
          <div className="card-header">
            <h2><Trophy size={20} color="var(--accent-neon)" /> Performance Summary</h2>
          </div>
          <div className="card-body">
            <div className="saved-stats-grid">
              <div className="saved-stat-card">
                <div className="saved-stat-value">{summary.total}</div>
                <div className="saved-stat-label">Total Saved</div>
              </div>
              <div className="saved-stat-card">
                <div className="saved-stat-value">{summary.quickCount}</div>
                <div className="saved-stat-label">Quick Picks</div>
              </div>
              <div className="saved-stat-card">
                <div className="saved-stat-value">{summary.weightedCount}</div>
                <div className="saved-stat-label">Weighted</div>
              </div>
              <div className="saved-stat-card">
                <div className="saved-stat-value">{formatOdds(summary.avgProb)}</div>
                <div className="saved-stat-label">Avg Hist. Score</div>
              </div>
              <div className="saved-stat-card highlight">
                <div className="saved-stat-value">
                  {summary.bestMatch.bestMainCount}/5 {summary.bestMatch.bestPowerMatch ? '+ PB' : ''}
                </div>
                <div className="saved-stat-label">
                  Best Match {summary.bestMatch.bestDate ? `(${summary.bestMatch.bestDate})` : ''}
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {savedNumberFreq.main.length > 0 && (
        <section className="glass-panel">
          <div className="card-header">
            <h2><Hash size={20} color="var(--accent-secondary)" /> Your Most Picked Numbers</h2>
          </div>
          <div className="card-body">
            <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: '1rem' }}>
              Numbers you pick most often in saved predictions
            </p>
            <div className="number-badges hot">
              {savedNumberFreq.main.map(item => (
                <div key={item.number} className="number-badge hot" style={{ position: 'relative' }}>
                  <span className="badge-number">{item.number}</span>
                  <span className="badge-count">{item.count}x picked</span>
                  {frequencies && (
                    <span className="badge-hist-freq">
                      {frequencies.mainBallFreq[item.number]}x drawn
                    </span>
                  )}
                </div>
              ))}
            </div>
            {savedNumberFreq.power.length > 0 && (
              <>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', margin: '1.5rem 0 1rem' }}>
                  Your Most Picked Powerballs
                </p>
                <div className="number-badges hot">
                  {savedNumberFreq.power.map(item => (
                    <div key={item.number} className="number-badge power-hot" style={{ position: 'relative' }}>
                      <span className="badge-number">{item.number}</span>
                      <span className="badge-count">{item.count}x picked</span>
                      {frequencies && (
                        <span className="badge-hist-freq">
                          {frequencies.powerBallFreq[item.number]}x drawn
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </section>
      )}

      <section className="glass-panel">
        <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h2><Bookmark size={20} color="var(--accent-neon)" /> All Saved Predictions ({saved.length})</h2>
          {saved.length > 0 && (
            <button
              className="btn-small danger"
              onClick={handleClearAll}
              aria-label="Clear all saved predictions"
            >
              <Trash2 size={14} />
              {confirmClear ? 'Confirm Clear All?' : 'Clear All'}
            </button>
          )}
        </div>
        <div className="card-body">
          {saved.length === 0 ? (
            <div className="empty-state">
              <Bookmark size={48} style={{ opacity: 0.3, marginBottom: '1rem' }} />
              <p>No saved predictions yet.</p>
              <p style={{ fontSize: '0.85rem', marginTop: '0.5rem' }}>
                <Link to="/predictions">Generate predictions</Link> or save a draw from the <Link to="/">Simulator</Link>.
              </p>
            </div>
          ) : (
            <div className="predictions-table-wrapper">
              <table className="predictions-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Type</th>
                    <th>Numbers</th>
                    <th>Powerball</th>
                    <th>Hist. Score</th>
                    <th>Best Match</th>
                    <th>Date Saved</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {saved.map((pred, idx) => {
                    const match = matchAnalysis.find(m => m.id === pred.id);
                    return (
                      <tr key={pred.id}>
                        <td>{saved.length - idx}</td>
                        <td>
                          <span className={`type-badge ${pred.type}`}>
                            {pred.type === 'quick' ? 'Quick' : pred.type === 'weighted' ? 'Weighted' : pred.type}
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
                        <td>{pred.probability ? formatOdds(pred.probability) : '—'}</td>
                        <td>
                          {match ? (
                            <span className={`match-badge ${match.bestMainCount >= 3 ? 'good' : ''}`}>
                              {match.bestMainCount}/5{match.bestPowerMatch ? ' +PB' : ''}
                              {match.bestDate && (
                                <span className="match-date"> ({match.bestDate})</span>
                              )}
                            </span>
                          ) : '—'}
                        </td>
                        <td style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>
                          {pred.dateSaved ? new Date(pred.dateSaved).toLocaleDateString() : pred.timestamp}
                        </td>
                        <td>
                          <div style={{ display: 'flex', gap: '0.25rem', alignItems: 'center' }}>
                            <CopyDrawButton balls={pred.balls} className="btn-icon" iconOnly />
                            <button
                              className="btn-icon danger"
                              onClick={() => handleDelete(pred.id)}
                              title={confirmDeleteId === pred.id ? 'Click again to confirm' : 'Delete prediction'}
                              aria-label="Delete prediction"
                            >
                              <Trash2 size={14} />
                            </button>
                            {confirmDeleteId === pred.id && (
                              <span style={{ fontSize: '0.7rem', color: '#f87171' }}>Confirm?</span>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

export default SavedPredictionsPage;
