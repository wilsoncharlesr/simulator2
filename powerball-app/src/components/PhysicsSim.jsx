import React, { useEffect, useRef, useState } from 'react';
import Matter from 'matter-js';
import { Save, Check, FastForward, Sparkles } from 'lucide-react';
import { generateWeightedPool, pickFromWeightedPool, calculateDrawProbability } from '../utils/probability';
import { quantumDrawPowerball, superDrawPowerball } from '../utils/quantumRng';
import { saveDraw, getSuperDrawFrequencies } from '../utils/generatedDraws';
import { savePrediction } from '../utils/savedPredictions';
import CopyDrawButton from './CopyDrawButton';
import Toast from './Toast';

const CANVAS_W = 600;
const CANVAS_H = 450;

const prefersInstantReveal = () => {
  if (typeof window === 'undefined') return false;
  if (localStorage.getItem('powerball-reduce-motion') === 'true') return true;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
};

const PhysicsSim = ({ trigger, type, count = 1, frequencies, speed, isSpinning, onDrawComplete, dataLoaded }) => {
    const containerRef = useRef(null);
    const sceneRef = useRef(null);
    const engineRef = useRef(null);
    const renderRef = useRef(null);
    const runnerRef = useRef(null);
    const onDrawCompleteRef = useRef(onDrawComplete);
    const [scale, setScale] = useState(1);
    const [winningBalls, setWinningBalls] = useState([]);
    const [targetWinningSet, setTargetWinningSet] = useState(null);
    const [saved, setSaved] = useState(false);
    const [isDrawing, setIsDrawing] = useState(false);
    const [batchNote, setBatchNote] = useState(null);
    const [batchResults, setBatchResults] = useState([]);
    const [toast, setToast] = useState(null);
    const lastSeedRef = useRef(null);
    const speedRef = useRef(speed || 1);
    const isSpinningRef = useRef(isSpinning);
    const drawCompleteFiredRef = useRef(false);

    useEffect(() => { onDrawCompleteRef.current = onDrawComplete; }, [onDrawComplete]);
    useEffect(() => { isSpinningRef.current = isSpinning; }, [isSpinning]);
    useEffect(() => { speedRef.current = speed || 1; }, [speed]);

    useEffect(() => {
        const el = containerRef.current;
        if (!el) return undefined;
        const update = () => setScale(Math.min(1, el.clientWidth / CANVAS_W));
        update();
        const ro = new ResizeObserver(update);
        ro.observe(el);
        return () => ro.disconnect();
    }, []);

    const revealAll = (resultSet) => {
        const balls = resultSet.map((number, i) => ({ number, isPower: i === 5 }));
        setWinningBalls(balls);
        setIsDrawing(false);
        if (!drawCompleteFiredRef.current) {
            drawCompleteFiredRef.current = true;
            onDrawCompleteRef.current?.(resultSet);
        }
    };

    const handleSkip = () => {
        if (!targetWinningSet || winningBalls.length >= 6) return;
        engineRef.current?.skipDraw?.();
        revealAll(targetWinningSet);
    };

    // Initialize physics once on mount — never depend on dataLoaded (that was destroying the engine)
    useEffect(() => {
        let cancelled = false;
        let render = null;
        let runner = null;
        let engine = null;

        const init = () => {
            if (cancelled || !sceneRef.current || engineRef.current) return;

            try {
            const { Engine, Render, Runner, World, Bodies, Body, Composite, Events } = Matter;

            const width = CANVAS_W;
            const height = CANVAS_H;

            engine = Engine.create();
            engineRef.current = engine;

            render = Render.create({
                element: sceneRef.current,
                engine: engine,
                options: {
                    width,
                    height,
                    wireframes: false,
                    background: '#020617',
                    pixelRatio: Math.min(window.devicePixelRatio || 1, 2),
                }
            });
            renderRef.current = render;

            const drumSegments = [];
            const segmentsCount = 36;
            const drumRadius = 140;
            const thickness = 10;

            for (let i = 0; i < segmentsCount; i++) {
                const angle = (Math.PI * 2 * i) / segmentsCount;
                const x = Math.cos(angle) * drumRadius;
                const y = Math.sin(angle) * drumRadius;

                drumSegments.push(
                    Bodies.rectangle(x, y, thickness, (Math.PI * 2 * drumRadius) / segmentsCount + 2, {
                        angle: angle,
                        render: {
                            fillStyle: 'rgba(255, 255, 255, 0.05)',
                            strokeStyle: 'rgba(255, 255, 255, 0.3)',
                            lineWidth: 1
                        }
                    })
                );
            }

            const baffle1 = Bodies.rectangle(0, 0, drumRadius * 1.5, 8, { render: { fillStyle: 'rgba(255, 255, 255, 0.2)' } });
            const baffle2 = Bodies.rectangle(0, 0, 8, drumRadius * 1.5, { render: { fillStyle: 'rgba(255, 255, 255, 0.2)' } });

            const drumBody = Body.create({
                parts: [...drumSegments, baffle1, baffle2],
                isStatic: true,
                friction: 0.1,
                restitution: 0.5
            });

            Body.setPosition(drumBody, { x: width / 2, y: 160 });

            const tubeWallLeft = Bodies.rectangle(width / 2 - 15, 360, 10, 120, {
                isStatic: true, render: { fillStyle: 'rgba(255, 255, 255, 0.12)' }
            });
            const tubeWallRight = Bodies.rectangle(width / 2 + 15, 360, 10, 120, {
                isStatic: true, render: { fillStyle: 'rgba(255, 255, 255, 0.12)' }
            });

            const sensor = Bodies.rectangle(width / 2, 400, 24, 10, {
                isStatic: true,
                isSensor: true,
                render: { visible: false }
            });

            let activeBalls = [];

            const spawnBalls = () => {
                activeBalls.forEach(ball => {
                    Composite.remove(engine.world, ball);
                });
                activeBalls = [];

                for (let i = 0; i < 69; i++) {
                    const b = Bodies.circle(width / 2 + (Math.random() * 80 - 40), 160 + (Math.random() * 40 - 20), 5, {
                        restitution: 0.9,
                        friction: 0.005,
                        density: 0.04,
                        render: { fillStyle: '#ffffff' }
                    });
                    b.isPower = false;
                    activeBalls.push(b);
                }
                for (let i = 0; i < 26; i++) {
                    const b = Bodies.circle(width / 2 + (Math.random() * 80 - 40), 160 + (Math.random() * 40 - 20), 5, {
                        restitution: 0.9,
                        friction: 0.005,
                        density: 0.04,
                        render: { fillStyle: '#ef4444' }
                    });
                    b.isPower = true;
                    activeBalls.push(b);
                }
                World.add(engine.world, activeBalls);
            };

            World.add(engine.world, [drumBody, tubeWallLeft, tubeWallRight, sensor]);
            spawnBalls();

            let rotationAngle = 0;
            let isDrawingLocal = false;
            let localWinningSet = null;
            let ballsCaught = 0;
            let extractionInterval = null;

            Events.on(engine, 'beforeUpdate', () => {
                if (isSpinningRef.current || isDrawingLocal) {
                    rotationAngle += 0.04 * speedRef.current;
                    Body.setAngle(drumBody, rotationAngle);
                }
            });

            Events.on(engine, 'collisionStart', (event) => {
                if (!isDrawingLocal) return;

                const pairs = event.pairs;
                for (let i = 0; i < pairs.length; i++) {
                    const { bodyA, bodyB } = pairs[i];
                    if (bodyA === sensor || bodyB === sensor) {
                        const ball = bodyA === sensor ? bodyB : bodyA;

                        if (!ball.isCaught && ballsCaught < 6 && localWinningSet) {
                            ball.isCaught = true;
                            ball.render.visible = false;
                            ball.isSensor = true;
                            Body.setStatic(ball, true);

                            const isPower = ballsCaught === 5;
                            const number = localWinningSet[ballsCaught];

                            setWinningBalls(prev => [...prev, { number, isPower }]);
                            ballsCaught++;

                            if (ballsCaught >= 6) {
                                isDrawingLocal = false;
                                setIsDrawing(false);
                                clearInterval(extractionInterval);
                                if (!drawCompleteFiredRef.current) {
                                    drawCompleteFiredRef.current = true;
                                    onDrawCompleteRef.current?.(localWinningSet);
                                }
                            }
                        }
                    }
                }
            });

            engine.startDraw = (resultSet, instant = false) => {
                if (extractionInterval) clearInterval(extractionInterval);

                localWinningSet = resultSet;
                ballsCaught = 0;
                isDrawingLocal = true;
                drawCompleteFiredRef.current = false;
                setWinningBalls([]);
                setIsDrawing(true);
                spawnBalls();

                if (instant) {
                    isDrawingLocal = false;
                    revealAll(resultSet);
                    return;
                }

                let extractsAttempted = 0;
                const dropMs = prefersInstantReveal() ? 100 : 2000;

                extractionInterval = setInterval(() => {
                    if (extractsAttempted >= 6 || !isDrawingLocal) {
                        clearInterval(extractionInterval);
                        return;
                    }

                    const isPower = extractsAttempted === 5;
                    const ballIndex = activeBalls.findIndex(b => b.isPower === isPower && !b.isExtracted);

                    if (ballIndex !== -1) {
                        const targetBall = activeBalls[ballIndex];
                        targetBall.isExtracted = true;
                        Composite.remove(engine.world, targetBall);

                        const droppedBall = Bodies.circle(width / 2, 310, 5, {
                            restitution: 0.5,
                            friction: 0.05,
                            density: 0.04,
                            render: { fillStyle: isPower ? '#ef4444' : '#ffffff' }
                        });

                        Body.setVelocity(droppedBall, { x: -(Math.random() * 0.4 - 0.2), y: 3 });
                        World.add(engine.world, droppedBall);
                    }

                    extractsAttempted++;
                }, dropMs);
            };

            engine.skipDraw = () => {
                isDrawingLocal = false;
                if (extractionInterval) clearInterval(extractionInterval);
            };

            Render.run(render);
            runner = Runner.create();
            Runner.run(runner, engine);
            runnerRef.current = runner;
            } catch (e) {
                console.error('CRITICAL PHYSICS INIT ERROR:', e);
            }
        };

        // Defer one frame so sceneRef is attached after first paint
        const frame = requestAnimationFrame(init);

        return () => {
            cancelled = true;
            cancelAnimationFrame(frame);
            if (render) Matter.Render.stop(render);
            if (runner) Matter.Runner.stop(runner);
            if (render?.canvas) render.canvas.remove();
            if (engine) Matter.Engine.clear(engine);
            engineRef.current = null;
            renderRef.current = null;
            runnerRef.current = null;
        };
    }, []);

    useEffect(() => {
        if (trigger <= 0 || !engineRef.current || !frequencies) return;

        setSaved(false);
        setBatchNote(null);
        setBatchResults([]);

        (async () => {
            const n = Math.max(1, Math.min(100, count || 1));
            let useSelf = null;
            if (type === 'super') {
                try {
                    const selfFreq = await getSuperDrawFrequencies();
                    useSelf = selfFreq.totalDraws > 0 ? selfFreq : null;
                } catch (e) {
                    console.error('Failed to load super-draw frequencies:', e);
                }
            }

            let lastSet = null;
            const batchSets = [];
            const saveResults = [];

            for (let i = 0; i < n; i++) {
                let selectedMain = [];
                let selectedPower = [];
                const t = Date.now() + i;

                if (type === 'quantum') {
                    const set = quantumDrawPowerball(t);
                    selectedMain = set.slice(0, 5);
                    selectedPower = [set[5]];
                } else if (type === 'super') {
                    const set = superDrawPowerball(frequencies, t, useSelf);
                    selectedMain = set.slice(0, 5);
                    selectedPower = [set[5]];
                } else if (type === 'random') {
                    const pool = Array.from({ length: 69 }, (_, j) => j + 1);
                    const powerPool = Array.from({ length: 26 }, (_, j) => j + 1);
                    selectedMain = pickFromWeightedPool(pool, 5);
                    selectedPower = pickFromWeightedPool(powerPool, 1);
                } else {
                    const mainPool = generateWeightedPool(frequencies.mainBallsArray);
                    const powerPool = generateWeightedPool(frequencies.powerBallsArray);
                    selectedMain = pickFromWeightedPool(mainPool, 5);
                    selectedPower = pickFromWeightedPool(powerPool, 1);
                }

                const finalSet = [...selectedMain, selectedPower[0]];
                batchSets.push(finalSet);
                saveResults.push(
                    saveDraw(type, finalSet)
                        .then(() => true)
                        .catch(() => false)
                );
                lastSet = finalSet;
                lastSeedRef.current = t;
            }

            const results = await Promise.all(saveResults);
            const allSaved = results.every(Boolean);

            if (n > 1) {
                setBatchResults(batchSets);
                setBatchNote(`Generated ${n} sets — animating set ${n}`);
                batchSets.slice(0, -1).forEach(set => onDrawCompleteRef.current?.(set));
            }

            setToast({
                message: allSaved
                    ? (n > 1 ? `${n} draws logged to All Draws` : 'Logged to All Draws')
                    : 'Server offline — draws not logged to All Draws',
                type: allSaved ? 'success' : 'error',
            });

            setTargetWinningSet(lastSet);
            const instant = prefersInstantReveal();
            engineRef.current.startDraw(lastSet, instant);
        })();
    }, [trigger, count, frequencies, type]);

    const handleSaveDraw = () => {
        if (winningBalls.length !== 6) return;
        const balls = winningBalls.map(b => b.number);
        const probability = frequencies ? calculateDrawProbability(balls, frequencies) : 0;
        savePrediction({
            id: Date.now(),
            type: type || 'random',
            balls,
            probability,
            timestamp: new Date().toLocaleTimeString(),
            seed: lastSeedRef.current,
            source: 'simulator',
        });
        setSaved(true);
    };

    const completedBalls = winningBalls.length === 6
        ? winningBalls.map(b => b.number)
        : null;

    const showStartHint = dataLoaded && !isDrawing && winningBalls.length === 0;

    return (
        <div className="physics-sim">
            <Toast
                message={toast?.message}
                type={toast?.type}
                onClose={() => setToast(null)}
            />

            <div
                ref={containerRef}
                className="physics-canvas-wrap"
                style={{ height: CANVAS_H * scale }}
            >
                <div ref={sceneRef} className="physics-canvas" />
                {!dataLoaded && (
                    <div className="physics-overlay">
                        <p>Waiting for historical data to load…</p>
                    </div>
                )}
                {showStartHint && (
                    <div className="physics-overlay physics-overlay-hint">
                        <Sparkles size={28} color="var(--accent-neon)" style={{ opacity: 0.6 }} />
                        <p>Choose a draw type in the <strong>Control Center</strong> below to start</p>
                    </div>
                )}
            </div>

            {isDrawing && winningBalls.length < 6 && (
                <div className="draw-progress">
                  <span>Ball {winningBalls.length + 1} of 6</span>
                  <button type="button" className="btn-small" onClick={handleSkip} aria-label="Skip animation">
                    <FastForward size={14} /> Skip
                  </button>
                </div>
            )}

            {batchNote && (
                <p className="batch-note">{batchNote}</p>
            )}

            {batchResults.length > 1 && (
                <div className="batch-results" aria-label="Generated batch results">
                    {batchResults.map((set, index) => (
                        <div key={`${set.join('-')}-${index}`} className="batch-result-row">
                            <span className="batch-result-label">Set {index + 1}</span>
                            <div className="table-balls">
                                {set.slice(0, 5).map((number, i) => (
                                    <span key={i} className="table-ball">{number}</span>
                                ))}
                                <span className="table-ball power">{set[5]}</span>
                            </div>
                            <CopyDrawButton balls={set} className="btn-icon" iconOnly />
                        </div>
                    ))}
                </div>
            )}

            <div className="winning-balls-row">
                {[0, 1, 2, 3, 4, 5].map((idx) => {
                    const ball = winningBalls[idx];
                    const isPower = idx === 5;
                    const bgGradient = !ball ? 'transparent' :
                        isPower ? 'linear-gradient(135deg, #ef4444, #b91c1c)' : 'linear-gradient(135deg, #f8fafc, #94a3b8)';
                    const color = isPower ? '#fff' : '#0f172a';

                    return (
                        <div
                            key={idx}
                            className={`winning-ball ${ball ? 'revealed' : ''} ${isPower ? 'power' : ''}`}
                            style={{
                                background: bgGradient,
                                color,
                                border: ball ? 'none' : '2px dashed var(--glass-border)',
                            }}
                            aria-label={ball ? `Ball ${ball.number}` : 'Pending ball'}
                        >
                            {ball ? ball.number : '?'}
                        </div>
                    );
                })}

                {completedBalls && (
                    <div className="draw-actions">
                        <CopyDrawButton balls={completedBalls} />
                        {saved ? (
                            <span className="saved-label">
                                <Check size={18} /> Saved
                            </span>
                        ) : (
                            <button
                                className="btn"
                                onClick={handleSaveDraw}
                                title="Save this draw to your saved picks"
                                style={{ padding: '0.6rem 1rem' }}
                            >
                                <Save size={18} /> Save
                            </button>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
};

export default PhysicsSim;
