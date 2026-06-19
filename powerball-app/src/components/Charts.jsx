import React from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Cell, LabelList } from 'recharts';

const CustomTooltip = ({ active, payload, label, totalDraws }) => {
    if (active && payload && payload.length) {
        const count = payload[0].value;
        const percentage = totalDraws
            ? ((count / totalDraws) * 100).toFixed(2)
            : 0;

        return (
            <div style={{ background: 'var(--card-bg)', border: '1px solid var(--glass-border)', padding: '10px', borderRadius: '8px' }}>
                <p style={{ color: 'var(--text-main)', margin: '0 0 4px 0' }}>Number: <strong>{label}</strong></p>
                <p style={{ color: 'var(--accent-neon)', margin: '0 0 4px 0' }}>Drawn: <strong>{count}</strong> times</p>
                <p style={{ color: 'var(--text-muted)', margin: 0, fontSize: '0.9em' }}>Probability: <strong>{percentage}%</strong> per draw</p>
            </div>
        );
    }
    return null;
};

const CustomLabel = (props) => {
    const { x, y, width, value, totalDraws } = props;
    const percentage = totalDraws
        ? ((value / totalDraws) * 100).toFixed(1)
        : 0;

    return (
        <text x={x + width / 2} y={y - 10} fill="var(--text-muted)" fontSize={11} textAnchor="middle" dy={-6}>
            {percentage}%
        </text>
    );
};

const Charts = ({ frequencies, dataLoading }) => {
    if (dataLoading || !frequencies || !frequencies.mainBallsArray) {
        return (
            <div style={{ width: '100%', height: '300px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <p style={{ color: 'var(--text-muted)' }}>{dataLoading ? 'Loading analytics…' : 'No analytics available.'}</p>
            </div>
        );
    }

    const { mainBallsArray } = frequencies;

    // Get top 10 and bottom 10
    const top10Main = mainBallsArray.slice(0, 10);
    const bottom10Main = [...mainBallsArray].reverse().slice(0, 10).reverse();

    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
            <div>
                <h3 style={{ marginBottom: '1rem', color: 'var(--text-muted)' }}>Hot Numbers (Top 10 White Balls)</h3>
                <div style={{ width: '100%', height: '200px' }}>
                    <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={top10Main} margin={{ top: 25, right: 30, left: -20, bottom: 5 }}>
                            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" vertical={false} />
                            <XAxis dataKey="number" stroke="var(--text-muted)" tick={{ fill: 'var(--text-muted)' }} />
                            <YAxis stroke="var(--text-muted)" tick={{ fill: 'var(--text-muted)' }} />
                            <Tooltip content={<CustomTooltip totalDraws={frequencies.totalDraws} />} cursor={{ fill: 'rgba(255,255,255,0.05)' }} />
                            <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                                {top10Main.map((entry, index) => (
                                    <Cell key={`cell-${index}`} fill={'var(--accent-neon)'} />
                                ))}
                                <LabelList dataKey="count" content={<CustomLabel totalDraws={frequencies.totalDraws} />} />
                            </Bar>
                        </BarChart>
                    </ResponsiveContainer>
                </div>
            </div>

            <div>
                <h3 style={{ marginBottom: '1rem', color: 'var(--text-muted)' }}>Cold Numbers (Bottom 10 White Balls)</h3>
                <div style={{ width: '100%', height: '200px' }}>
                    <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={bottom10Main} margin={{ top: 25, right: 30, left: -20, bottom: 5 }}>
                            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" vertical={false} />
                            <XAxis dataKey="number" stroke="var(--text-muted)" tick={{ fill: 'var(--text-muted)' }} />
                            <YAxis stroke="var(--text-muted)" tick={{ fill: 'var(--text-muted)' }} />
                            <Tooltip content={<CustomTooltip totalDraws={frequencies.totalDraws} />} cursor={{ fill: 'rgba(255,255,255,0.05)' }} />
                            <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                                {bottom10Main.map((entry, index) => (
                                    <Cell key={`cell-${index}`} fill={'var(--accent-secondary)'} />
                                ))}
                                <LabelList dataKey="count" content={<CustomLabel totalDraws={frequencies.totalDraws} />} />
                            </Bar>
                        </BarChart>
                    </ResponsiveContainer>
                </div>
            </div>
        </div>
    );
};

export default Charts;
