import React, { useState, useEffect } from 'react';
import { Settings as SettingsIcon, Sun, Moon, Palette, Zap } from 'lucide-react';
import { useTheme } from '../context/theme';

const REDUCE_MOTION_KEY = 'powerball-reduce-motion';

function SettingsPage() {
  const { darkMode, toggleDarkMode } = useTheme();
  const [reduceMotion, setReduceMotion] = useState(() => {
    return localStorage.getItem(REDUCE_MOTION_KEY) === 'true';
  });

  useEffect(() => {
    localStorage.setItem(REDUCE_MOTION_KEY, String(reduceMotion));
  }, [reduceMotion]);

  return (
    <div className="app-container">
      <header className="header glass-panel">
        <h1 className="text-gradient">Settings</h1>
        <p>Customize your Powerball Oracle experience</p>
      </header>

      <section className="glass-panel">
        <div className="card-header">
          <h2><Palette size={20} color="var(--accent-purple)" /> Appearance</h2>
        </div>
        <div className="card-body">
          <div className="settings-item">
            <div className="settings-item-info">
              <div className="settings-item-icon">
                {darkMode ? <Moon size={24} color="var(--accent-neon)" /> : <Sun size={24} color="#f59e0b" />}
              </div>
              <div>
                <h3 className="settings-item-title">Dark Mode</h3>
                <p className="settings-item-desc">
                  {darkMode ? 'Dark theme is active — easier on the eyes at night' : 'Light theme is active — bright and clear'}
                </p>
              </div>
            </div>
            <label className="toggle-switch">
              <input type="checkbox" checked={darkMode} onChange={toggleDarkMode} aria-label="Toggle dark mode" />
              <span className="toggle-slider">
                <span className="toggle-icon">
                  {darkMode ? <Moon size={14} color="#fff" /> : <Sun size={14} color="#f59e0b" />}
                </span>
              </span>
            </label>
          </div>

          <div className="settings-item" style={{ borderTop: '1px solid var(--glass-border)' }}>
            <div className="settings-item-info">
              <div className="settings-item-icon">
                <Zap size={24} color="var(--accent-neon)" />
              </div>
              <div>
                <h3 className="settings-item-title">Reduce Motion</h3>
                <p className="settings-item-desc">
                  Skip the ball-by-ball reveal animation and show results instantly
                </p>
              </div>
            </div>
            <label className="toggle-switch">
              <input
                type="checkbox"
                checked={reduceMotion}
                onChange={() => setReduceMotion(prev => !prev)}
                aria-label="Toggle reduce motion"
              />
              <span className="toggle-slider" />
            </label>
          </div>
        </div>
      </section>

      <section className="glass-panel">
        <div className="card-header">
          <h2><SettingsIcon size={20} color="var(--accent-neon)" /> About</h2>
        </div>
        <div className="card-body">
          <div className="about-content">
            <p style={{ color: 'var(--text-muted)', lineHeight: 1.7, maxWidth: '600px' }}>
              <strong style={{ color: 'var(--text-main)' }}>Powerball Oracle</strong> uses historical
              Powerball drawing data to power physics-based simulations and frequency-weighted number predictions.
              This is for entertainment purposes only — no lottery prediction system can guarantee winning numbers.
            </p>
            <div style={{ marginTop: '1rem', display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
              <div className="about-stat glass-panel">
                <span className="about-stat-label">Version</span>
                <span className="about-stat-value">1.1.0</span>
              </div>
              <div className="about-stat glass-panel">
                <span className="about-stat-label">Framework</span>
                <span className="about-stat-value">React + Vite</span>
              </div>
              <div className="about-stat glass-panel">
                <span className="about-stat-label">Physics</span>
                <span className="about-stat-value">Matter.js</span>
              </div>
              <div className="about-stat glass-panel">
                <span className="about-stat-label">Matrix</span>
                <span className="about-stat-value">5/69 + 1/26</span>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

export default SettingsPage;
