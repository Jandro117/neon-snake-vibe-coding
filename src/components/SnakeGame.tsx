import React, { useEffect, useRef, useState } from 'react';
import audioEngine from '../services/audioEngine';
import { GameStatus, Direction, Position, FoodItem, FoodType } from '../types';
import { Shield, Play, RotateCcw, Volume2, Award, Zap } from 'lucide-react';

const GRID_SIZE = 22; // 22x22 grid matrix

const FOOD_CFG: Record<FoodType, { name: string; color: string; points: number; desc: string }> = {
  NORMAL: { name: 'CHORD_SWEEP_M', color: '#ff00ff', points: 10, desc: 'Frequencies sweep Magenta' },
  SPEEDY: { name: 'OVERDRIVE_OSC', color: '#00ffff', points: 25, desc: 'Increases loop pace and BPM' },
  GHOST: { name: 'PHASE_BYPASS_PH', color: '#ffff00', points: 35, desc: 'Safe phase buffer stream bypass' },
  SLOWMO: { name: 'DELAY_COEF_DEC', color: '#ff3300', points: 15, desc: 'Delays game ticks & pacing loop' },
};

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  size: number;
  alpha: number;
  life: number;
}

export default function SnakeGame() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Core game states
  const [snake, setSnake] = useState<Position[]>([
    { x: 11, y: 11 },
    { x: 11, y: 12 },
    { x: 11, y: 13 },
  ]);
  const [direction, setDirection] = useState<Direction>(Direction.UP);
  const [nextDirection, setNextDirection] = useState<Direction>(Direction.UP);
  const [foods, setFoods] = useState<FoodItem[]>([]);
  const [score, setScore] = useState(0);
  const [highScore, setHighScore] = useState(() => {
    const saved = localStorage.getItem('neon_snake_highscore');
    return saved ? parseInt(saved, 10) : 0;
  });
  const [gameStatus, setGameStatus] = useState<GameStatus>('IDLE');

  // Multipliers and power timers
  const [phaseShield, setPhaseShield] = useState(0); // number of steps allowed to intersect
  const [speedBoostDuration, setSpeedBoostDuration] = useState(0); // step duration
  const [slowmoDuration, setSlowmoDuration] = useState(0); // step duration
  const [totalFoodEaten, setTotalFoodEaten] = useState(0);

  // UI Pulsing feedback synced to sequencers
  const [beatPulse, setBeatPulse] = useState(1);
  const lastDirectionRef = useRef<Direction>(Direction.UP);

  // Particles for score impacts
  const particlesRef = useRef<Particle[]>([]);

  // Sound and speed settings helpers
  const [trackColor, setTrackColor] = useState('#ff0055');

  // Trigger sound engine update on load
  useEffect(() => {
    // Sync current active track color
    const syncTrackDetails = () => {
      const settings = audioEngine.getSettings();
      const currentTrack = audioEngine.getSettings().currentTrackId;
      if (currentTrack === 'track1') setTrackColor('#ff00ff');
      else if (currentTrack === 'track2') setTrackColor('#00ffff');
      else setTrackColor('#ffff00');
    };

    const interval = setInterval(syncTrackDetails, 500);
    return () => clearInterval(interval);
  }, []);

  // Set up synchronization with sound engine beat pulses
  useEffect(() => {
    const unsubscribe = audioEngine.addBeatListener((step) => {
      // Cause a visual contraction/expansion pulse matching the beat
      setBeatPulse(1.15);
      setTimeout(() => setBeatPulse(1.0), 100);
    });
    return () => unsubscribe();
  }, []);

  // Set up high score storage
  useEffect(() => {
    if (score > highScore) {
      setHighScore(score);
      localStorage.setItem('neon_snake_highscore', score.toString());
    }
  }, [score, highScore]);

  // Handle keybindings
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', ' '].includes(e.code) || 
          ['KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(e.code)) {
        // Prevent scrolling with keys
        e.preventDefault();
      }

      if (gameStatus !== 'PLAYING') {
        if (e.code === 'Space' || e.code === 'Enter') {
          startGame();
        }
        return;
      }

      const prevDir = lastDirectionRef.current;
      switch (e.code) {
        // Up arrow or W
        case 'ArrowUp':
        case 'KeyW':
          if (prevDir !== Direction.DOWN) setNextDirection(Direction.UP);
          break;
        // Down arrow or S
        case 'ArrowDown':
        case 'KeyS':
          if (prevDir !== Direction.UP) setNextDirection(Direction.DOWN);
          break;
        // Left arrow or A
        case 'ArrowLeft':
        case 'KeyA':
          if (prevDir !== Direction.RIGHT) setNextDirection(Direction.LEFT);
          break;
        // Right arrow or D
        case 'ArrowRight':
        case 'KeyD':
          if (prevDir !== Direction.LEFT) setNextDirection(Direction.RIGHT);
          break;
        case 'Space':
          pauseGame();
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [gameStatus]);

  // Core Game Loop Timing Controller
  useEffect(() => {
    if (gameStatus !== 'PLAYING') return;

    // Grid tick intervals scales based on active track and power-ups
    const getTickRate = () => {
      let baseRate = 140; // baseline ticker in ms
      
      const setBpm = audioEngine.getSettings().bpm;
      // Adapt base score speed slightly to match the audio BPM
      baseRate = Math.max(100, Math.min(200, 18000 / setBpm)); 

      if (speedBoostDuration > 0) {
        baseRate = Math.round(baseRate * 0.65); // 35% faster
      } else if (slowmoDuration > 0) {
        baseRate = Math.round(baseRate * 1.4); // 40% slower
      }
      return baseRate;
    };

    const intervalId = setInterval(() => {
      gameTick();
    }, getTickRate());

    return () => clearInterval(intervalId);
  }, [gameStatus, snake, direction, nextDirection, foods, speedBoostDuration, slowmoDuration]);

  // Create neon particles burst
  const spawnExplosion = (x: number, y: number, color: string, count = 12) => {
    const arr: Particle[] = [];
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 1.5 + Math.random() * 3.5;
      arr.push({
        x: x + 0.5, // Center offsets coordinates
        y: y + 0.5,
        vx: Math.cos(angle) * speed * 0.1,
        vy: Math.sin(angle) * speed * 0.1,
        color,
        size: 2 + Math.random() * 3,
        alpha: 1.0,
        life: 1.0,
      });
    }
    particlesRef.current = [...particlesRef.current, ...arr];
  };

  // Generate food item
  const generateRandomFood = (currentSnake: Position[], existingFoods: FoodItem[]): FoodItem => {
    // Helper to check collision with snake and other foods
    const isOccupied = (pos: Position) => {
      return (
        currentSnake.some(seg => seg.x === pos.x && seg.y === pos.y) ||
        existingFoods.some(fd => fd.position.x === pos.x && fd.position.y === pos.y)
      );
    };

    let pos: Position = { x: 0, y: 0 };
    let safetyCounter = 0;
    do {
      pos = {
        x: Math.floor(Math.random() * GRID_SIZE),
        y: Math.floor(Math.random() * GRID_SIZE),
      };
      safetyCounter++;
    } while (isOccupied(pos) && safetyCounter < 500);

    // Roll food class: NORMAL (70%), SPEEDY (12%), GHOST (10%), SLOWMO (8%)
    const roll = Math.random() * 100;
    let type: FoodType = 'NORMAL';

    if (roll < 70) {
      type = 'NORMAL';
    } else if (roll < 82) {
      type = 'SPEEDY';
    } else if (roll < 92) {
      type = 'GHOST';
    } else {
      type = 'SLOWMO';
    }

    return {
      position: pos,
      type,
      color: FOOD_CFG[type].color,
    };
  };

  // Start sequence
  const startGame = () => {
    setSnake([
      { x: 11, y: 10 },
      { x: 11, y: 11 },
      { x: 11, y: 12 },
    ]);
    setDirection(Direction.UP);
    setNextDirection(Direction.UP);
    lastDirectionRef.current = Direction.UP;
    setScore(0);
    setTotalFoodEaten(0);
    setPhaseShield(0);
    setSpeedBoostDuration(0);
    setSlowmoDuration(0);

    // Initial food placements
    const initialFoods: FoodItem[] = [];
    const snakeSetup = [{ x: 11, y: 10 }, { x: 11, y: 11 }, { x: 11, y: 12 }];
    const f1 = generateRandomFood(snakeSetup, initialFoods);
    initialFoods.push(f1);
    const f2 = generateRandomFood(snakeSetup, initialFoods);
    initialFoods.push(f2);

    setFoods(initialFoods);
    setGameStatus('PLAYING');
    particlesRef.current = [];

    // Trigger synth background engine automatically!
    audioEngine.start();
  };

  const pauseGame = () => {
    setGameStatus('PAUSED');
  };

  const resumeGame = () => {
    setGameStatus('PLAYING');
    audioEngine.resume();
  };

  const gameOver = () => {
    setGameStatus('GAME_OVER');
    audioEngine.playCrashSfx();
  };

  // Game step logic cycle
  const gameTick = () => {
    if (gameStatus !== 'PLAYING') return;

    // Set lock to ensure state updates sequentially
    const currentDir = nextDirection;
    setDirection(currentDir);
    lastDirectionRef.current = currentDir;

    // Decay power-up durability
    if (phaseShield > 0) setPhaseShield(prev => prev - 1);
    if (speedBoostDuration > 0) {
      setSpeedBoostDuration(prev => prev - 1);
      if (speedBoostDuration === 1) {
        // Reset tempo skew back on decay completions
        audioEngine.setBpm(audioEngine.getSettings().bpm - 30);
      }
    }
    if (slowmoDuration > 0) {
      setSlowmoDuration(prev => prev - 1);
      if (slowmoDuration === 1) {
        audioEngine.setBpm(audioEngine.getSettings().bpm + 20);
      }
    }

    const head = snake[0];
    let newHead: Position = { x: head.x, y: head.y };

    switch (currentDir) {
      case Direction.UP:
        newHead.y -= 1;
        break;
      case Direction.DOWN:
        newHead.y += 1;
        break;
      case Direction.LEFT:
        newHead.x -= 1;
        break;
      case Direction.RIGHT:
        newHead.x += 1;
        break;
    }

    // --- CRASH CHECKS ---
    // Collision with neon boundary margins
    if (newHead.x < 0 || newHead.x >= GRID_SIZE || newHead.y < 0 || newHead.y >= GRID_SIZE) {
      gameOver();
      return;
    }

    // Self tail collisions
    const selfCollisionIndex = snake.findIndex(seg => seg.x === newHead.x && seg.y === newHead.y);
    if (selfCollisionIndex !== -1) {
      // Ignore if snake is currently flashing with Phase Shield active!
      if (phaseShield > 0) {
        setPhaseShield(0); // consume shield
        spawnExplosion(newHead.x, newHead.y, '#ffffff', 8);
      } else {
        gameOver();
        return;
      }
    }

    // Create copy of snake
    const newSnake = [newHead, ...snake];

    // --- FOOD EAT CHECKS ---
    const eatenFoodIndex = foods.findIndex(fd => fd.position.x === newHead.x && fd.position.y === newHead.y);

    if (eatenFoodIndex !== -1) {
      const foodItem = foods[eatenFoodIndex];
      const cfg = FOOD_CFG[foodItem.type];

      // Play musical eat chord matching current track scale layout
      audioEngine.playEatSfx(foodItem.type);

      // Mutate Score + Spawns visual shock burst
      setScore(prev => prev + cfg.points);
      setTotalFoodEaten(prev => prev + 1);
      spawnExplosion(foodItem.position.x, foodItem.position.y, foodItem.color, 15);

      // Implement food benefits!
      if (foodItem.type === 'GHOST') {
        setPhaseShield(16); // Safe phase for 16 moves
      } else if (foodItem.type === 'SPEEDY') {
        const curBpm = audioEngine.getSettings().bpm;
        audioEngine.setBpm(curBpm + 30); // Spike melody BPM
        setSpeedBoostDuration(15);
      } else if (foodItem.type === 'SLOWMO') {
        const curBpm = audioEngine.getSettings().bpm;
        audioEngine.setBpm(curBpm - 20); // Chill melody tempo
        setSlowmoDuration(15);
      }

      // Check level milestones for additional chimes
      if ((totalFoodEaten + 1) % 5 === 0) {
        audioEngine.playLevelUpSfx();
      }

      // Remove eaten food and respawn
      const remainingFoods = foods.filter((_, idx) => idx !== eatenFoodIndex);
      const newFoodItem = generateRandomFood(newSnake, remainingFoods);
      setFoods([...remainingFoods, newFoodItem]);
    } else {
      // Standard step: pop tail node to preserve length
      newSnake.pop();
    }

    setSnake(newSnake);
  };

  // --- HTML5 CANVAS GRAPHICS CONTROLLER ---
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Draw parameters
    const size = canvas.width;
    const cellSize = size / GRID_SIZE;

    // Render loop
    const render = () => {
      // Clear black background
      ctx.fillStyle = '#05000a';
      ctx.fillRect(0, 0, size, size);

      // --- NEON GRIDSCAN LINES ---
      ctx.strokeStyle = 'rgba(255, 0, 255, 0.08)';
      ctx.lineWidth = 1;
      for (let i = 0; i <= GRID_SIZE; i++) {
        const offset = i * cellSize;
        ctx.beginPath();
        ctx.moveTo(offset, 0);
        ctx.lineTo(offset, size);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(0, offset);
        ctx.lineTo(size, offset);
        ctx.stroke();
      }

      // Draw faint cyber grid cell details
      ctx.fillStyle = 'rgba(0, 255, 255, 0.015)';
      for (let x = 0; x < GRID_SIZE; x += 2) {
        for (let y = 0; y < GRID_SIZE; y += 2) {
          ctx.fillRect(x * cellSize, y * cellSize, cellSize, cellSize);
        }
      }

      // --- FOOD RENDERING ---
      foods.forEach((fd) => {
        const x = fd.position.x * cellSize + cellSize / 2;
        const y = fd.position.y * cellSize + cellSize / 2;
        const radius = (cellSize / 2.5) * (1 + Math.sin(Date.now() * 0.01) * 0.1);

        // Neon Glow Drop shadows
        ctx.shadowBlur = 14;
        ctx.shadowColor = fd.color;
        ctx.fillStyle = fd.color;

        ctx.beginPath();
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        ctx.fill();

        // White core spark
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(x - radius * 0.25, y - radius * 0.25, radius * 0.35, 0, Math.PI * 2);
        ctx.fill();

        // Glowing outer halo
        ctx.strokeStyle = fd.color;
        ctx.shadowBlur = 8;
        ctx.shadowColor = fd.color;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(x, y, radius * 1.5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.shadowBlur = 0;
      });

      // --- SNAKE BODY RENDERING ---
      snake.forEach((seg, index) => {
        const x = seg.x * cellSize;
        const y = seg.y * cellSize;
        const isHead = index === 0;

        // Custom segment size fading towards the tail
        const scale = isHead ? 0.95 : Math.max(0.48, 1 - index * 0.024);
        const margin = (cellSize * (1 - scale)) / 2;

        let segColor = '#ffffff';
        if (!isHead) {
          // Glow blending matching the overall Synth tone or special states!
          if (phaseShield > 0 && Math.floor(Date.now() / 40) % 2 === 0) {
            segColor = '#ffffff'; // White strobe
          } else {
            segColor = trackColor;
          }
        }

        // Apply shadows
        ctx.shadowBlur = isHead ? 15 : 10;
        ctx.shadowColor = isHead ? '#ffffff' : trackColor;

        ctx.fillStyle = segColor;

        // Round segment corners for a gorgeous tech flow
        ctx.beginPath();
        const r = cellSize * 0.25; // corner radius
        const px = x + margin;
        const py = y + margin;
        const pw = cellSize * scale;
        const ph = cellSize * scale;

        ctx.roundRect ? ctx.roundRect(px, py, pw, ph, r) : ctx.fillRect(px, py, pw, ph);
        ctx.fill();

        // Eye accents on the head
        if (isHead) {
          ctx.fillStyle = '#06060c';
          ctx.shadowBlur = 0;
          
          let eyeX1 = 0, eyeY1 = 0, eyeX2 = 0, eyeY2 = 0;
          const eyeDist = cellSize * 0.25;
          const eyeOffset = cellSize * 0.3;

          switch (direction) {
            case Direction.UP:
              eyeX1 = px + eyeOffset; eyeY1 = py + eyeOffset;
              eyeX2 = px + pw - eyeOffset; eyeY2 = py + eyeOffset;
              break;
            case Direction.DOWN:
              eyeX1 = px + eyeOffset; eyeY1 = py + ph - eyeOffset;
              eyeX2 = px + pw - eyeOffset; eyeY2 = py + ph - eyeOffset;
              break;
            case Direction.LEFT:
              eyeX1 = px + eyeOffset; eyeY1 = py + eyeOffset;
              eyeX2 = px + eyeOffset; eyeY2 = py + ph - eyeOffset;
              break;
            case Direction.RIGHT:
              eyeX1 = px + pw - eyeOffset; eyeY1 = py + eyeOffset;
              eyeX2 = px + pw - eyeOffset; eyeY2 = py + ph - eyeOffset;
              break;
          }

          ctx.beginPath();
          ctx.arc(eyeX1, eyeY1, cellSize * 0.09, 0, Math.PI * 2);
          ctx.arc(eyeX2, eyeY2, cellSize * 0.09, 0, Math.PI * 2);
          ctx.fill();
        }
      });

      // --- PARTICLE BURST ANIMATOR ---
      particlesRef.current = particlesRef.current.filter((p) => {
        p.x += p.vx;
        p.y += p.vy;
        p.alpha -= 0.038;
        p.size *= 0.94;

        if (p.alpha <= 0 || p.size < 0.2) return false;

        ctx.fillStyle = p.color;
        ctx.shadowBlur = 10;
        ctx.shadowColor = p.color;
        ctx.globalAlpha = p.alpha;
        ctx.beginPath();
        ctx.arc(p.x * cellSize, p.y * cellSize, p.size, 0, Math.PI * 2);
        ctx.fill();

        return true;
      });

      // Clean drawing values for safety
      ctx.globalAlpha = 1.0;
      ctx.shadowBlur = 0;
    };

    render();
  }, [snake, foods, trackColor, gameStatus, direction]);

  return (
    <div className="flex flex-col items-center justify-center w-full max-w-lg mx-auto" id="snake-game-wrapper">
      {/* Visual stats and dashboard indicators in high density style */}
      <div className="flex items-center justify-between w-full p-2 bg-[#0c0014] border border-[#ff00ff]/30 rounded-none mb-4 select-none shadow-[0_0_15px_rgba(255,0,255,0.15)] font-mono" id="scores-container">
        {/* Score nodes */}
        <div className="flex items-center gap-3">
          <div className="px-3 py-1.5 border-2 border-[#00ffff] bg-[#00ffff]/5 rounded-none" id="curr-score">
            <span className="block text-[10px] font-mono tracking-widest text-[#ff00ff] uppercase font-black">ST_SCORE</span>
            <span className="text-xl font-bold font-mono text-white" id="score-val">{score}</span>
          </div>
          
          {/* Active status chips */}
          <div className="flex flex-col gap-1">
            {phaseShield > 0 && (
              <span className="flex items-center gap-1 text-[9px] font-mono font-medium text-yellow-400 bg-yellow-950/40 border border-yellow-800/40 px-1.5 py-0.5 rounded-none animate-pulse" id="shield-indicator">
                <Shield className="w-2.5 h-2.5 text-yellow-400" /> BYPASS_SHLD ({phaseShield})
              </span>
            )}
            {speedBoostDuration > 0 && (
              <span className="flex items-center gap-1 text-[9px] font-mono font-medium text-[#ff00ff] bg-[#ff00ff]/10 border border-[#ff00ff]/30 px-1.5 py-0.5 rounded-none animate-bounce" id="speed-indicator">
                <Zap className="w-2.5 h-2.5 text-[#ff00ff] fill-[#ff00ff]" /> OVERDRIVE_HZ
              </span>
            )}
            {slowmoDuration > 0 && (
              <span className="flex items-center gap-1 text-[9px] font-mono font-medium text-cyan-400 bg-cyan-950/40 border border-cyan-800/30 px-1.5 py-0.5 rounded-none" id="slowmo-indicator">
                ECHO_DELAY_ACT
              </span>
            )}
          </div>
        </div>
 
        {/* High Score board */}
        <div className="flex items-center gap-2 text-right" id="high-score">
          <div className="px-3 py-1.5 border border-[#ff00ff]/30 bg-[#ff00ff]/5 rounded-none">
            <span className="block text-[10px] font-mono tracking-widest text-[#00ffff] uppercase font-black">SYS_MAX_PEAK</span>
            <span className="text-xl font-bold font-mono text-[#ff00ff]" id="highscore-val">{highScore}</span>
          </div>
        </div>
      </div>
 
      {/* Primary HTML5 Game Stage Frame */}
      <div
        className="relative w-full aspect-square bg-[#05000a] border-4 border-[#ff00ff] rounded-none p-0.5 shadow-[0_0_35px_rgba(255,0,255,0.25)] overflow-hidden transition-all duration-300"
        style={{
          boxShadow: `0 0 ${25 * beatPulse}px ${trackColor}44, inset 0 0 15px rgba(0, 0, 0, 0.95)`,
          transform: `scale(${1 + (beatPulse - 1) * 0.04})`,
          borderColor: trackColor,
        }}
        id="snake-canvas-holder"
      >
        <canvas
          ref={canvasRef}
          width={450}
          height={450}
          className="w-full h-full block rounded-none cursor-pointer"
          onClick={() => {
            if (gameStatus === 'IDLE' || gameStatus === 'GAME_OVER') {
              startGame();
            } else if (gameStatus === 'PLAYING') {
              pauseGame();
            } else if (gameStatus === 'PAUSED') {
              resumeGame();
            }
          }}
          id="snake-canvas"
        />
 
        {/* OVERLAYS DEPENDING ON GAME STATES */}
        {gameStatus === 'IDLE' && (
          <div className="absolute inset-0 bg-[#05000aed]/95 flex flex-col items-center justify-center text-center p-6 backdrop-blur-sm z-30 select-none" id="idle-overlay">
            <div className="relative mb-4">
              <div className="absolute inset-0 bg-[#ff00ff] rounded-full blur-xl opacity-30 animate-pulse"></div>
              <div className="p-4 bg-[#0c0014] border-2 border-[#ff00ff] rounded-none flex items-center justify-center w-20 h-20 shadow-[0_0_20px_#ff00ff] relative animate-jitter">
                <Play className="w-10 h-10 text-[#00ffff] fill-[#00ffff] translate-x-0.5" />
              </div>
            </div>
 
            <h1 className="text-3xl font-black text-white tracking-widest uppercase mb-1 font-sans animate-glitch" id="title-neon">
              S_S_SERPENT.MATRIX
            </h1>
            <p className="text-[#00ffff]/80 text-xs font-mono max-w-xs mb-6 select-none uppercase tracking-wide">
              WARNING: SYSTEM LOOPS WILL TEAR. ENGAGE DIRECT HARMONIC RE-ROUTING TO AVOID RETAL DAMAGE.
            </p>
 
            <button
              onClick={startGame}
              className="px-6 py-3 bg-[#ff00ff] hover:bg-[#ff1aff] text-white hover:text-[#00ffff] font-sans font-bold tracking-widest text-[12px] uppercase rounded-none border-2 border-[#00ffff] transition-all duration-300 shadow-[0_0_20px_rgba(255,0,255,0.6)] active:scale-95 animate-pulse"
              id="start-btn-neon"
            >
              INITIALIZE_LOOP_THREAD
            </button>
            <p className="mt-4 text-[11px] font-mono text-[#00ffff]/60 uppercase tracking-widest">
              PRESS SPACE / ENTER TO CONNECT SIGNAL
            </p>
          </div>
        )}
 
        {gameStatus === 'PAUSED' && (
          <div className="absolute inset-0 bg-[#05000af2]/95 flex flex-col items-center justify-center text-center p-6 backdrop-blur-sm z-30 select-none animate-fade-in" id="pause-overlay">
            <h2 className="text-sm font-bold font-mono text-[#ff00ff] tracking-widest mb-6 uppercase animate-glitch">
              ⚡ SIGNAL_HOLD: SYNTH_BUS_ARRESTED
            </h2>
            <div className="flex gap-4">
              <button
                onClick={resumeGame}
                className="px-4 py-2 bg-[#0c0014] border-2 border-[#00ffff] text-[#00ffff] hover:bg-[#00ffff]/20 font-sans text-xs font-bold tracking-widest rounded-none transition-all duration-200"
                id="resume-btn"
              >
                UNHOLD // SYNC
              </button>
              <button
                onClick={startGame}
                className="px-4 py-2 bg-[#ff00ff]/10 hover:bg-[#ff00ff]/30 border-2 border-[#ff00ff] text-[#ff00ff] font-sans text-xs font-bold tracking-widest rounded-none transition-all duration-200"
                id="reset-pause-btn"
              >
                RE-INSTANTIATE
              </button>
            </div>
          </div>
        )}
 
        {gameStatus === 'GAME_OVER' && (
          <div className="absolute inset-0 bg-[#12001ced]/98 flex flex-col items-center justify-center text-center p-6 backdrop-blur-md z-30 select-none border-4 border-red-600/75 rounded-none animate-jitter" id="gameover-overlay">
            <span className="text-red-500 font-mono font-black tracking-widest text-[11px] uppercase bg-red-950/40 border-2 border-red-600 px-3 py-1 rounded-none mb-3 animate-pulse">
              ● CRIT_CYCLE_COLLISION // 0xCC90
            </span>
            <h2 className="text-3xl font-sans font-black text-white tracking-widest mb-2 uppercase animate-screen-tear" id="game-over-header">
              LOOP_DESTROYED
            </h2>
            <p className="text-[#00ffff] text-xs font-mono mb-6 max-w-xs uppercase tracking-wide">
              INTERRUPTED STACK TRACE. HARMONIC_SCORE: <span className="text-[#ff00ff] font-bold text-sm bg-[#ff00ff]/10 px-2 py-0.5 border border-[#ff00ff]/20">{score}</span>
            </p>
 
            <button
              onClick={startGame}
              className="flex items-center gap-2 px-6 py-3 bg-[#0c0014] hover:bg-[#200035] border-2 border-red-500 text-white font-sans font-bold tracking-widest text-[11px] uppercase rounded-none transition-all duration-300 shadow-[0_0_20px_rgba(239,68,68,0.4)] active:scale-95"
              id="gameover-restart-btn"
            >
              <RotateCcw className="w-4 h-4 animate-spin-slow" /> RECOMPILE_HARMONIC_THREAD
            </button>
          </div>
        )}
 
        {/* Faint scanning scanline CRT grid effect */}
        <div className="absolute inset-0 pointer-events-none bg-[linear-gradient(rgba(18,16,16,0)_50%,rgba(0,0,0,0.25)_50%)] bg-[size:100%_4px] opacity-25 z-10" />
      </div>
 
      {/* Tactile handheld Mobile D-Pad controller in modular dark block */}
      <div className="grid grid-cols-3 gap-2 mt-5 w-40 mx-auto" id="handheld-controller">
        <div />
        <button
          onClick={() => {
            if (gameStatus === 'PLAYING' && direction !== Direction.DOWN) setNextDirection(Direction.UP);
          }}
          className="p-2 border border-[#ff00ff]/30 bg-[#0c0014] hover:border-[#ff00ff] text-[#00ffff] font-sans rounded-none flex items-center justify-center select-none shadow-md transition-all duration-150 py-3 active:scale-95 font-bold"
          title="Move Up"
          id="pad-up"
        >
          ▲
        </button>
        <div />
        
        <button
          onClick={() => {
            if (gameStatus === 'PLAYING' && direction !== Direction.RIGHT) setNextDirection(Direction.LEFT);
          }}
          className="p-2 border border-[#ff00ff]/30 bg-[#0c0014] hover:border-[#ff00ff] text-[#00ffff] font-sans rounded-none flex items-center justify-center select-none shadow-md transition-all duration-150 py-3 active:scale-95 font-bold"
          title="Move Left"
          id="pad-left"
        >
          ◀
        </button>
        <button
          onClick={() => {
            if (gameStatus === 'IDLE' || gameStatus === 'GAME_OVER') startGame();
            else if (gameStatus === 'PLAYING') pauseGame();
            else resumeGame();
          }}
          className="p-2 border-2 border-[#ff00ff] bg-[#0c0014] text-[#ff00ff] font-sans text-[11px] uppercase font-bold rounded-none flex items-center justify-center select-none shadow-[0_0_10px_rgba(255,0,255,0.3)] transition-all duration-150 py-3 block text-center animate-pulse"
          id="pad-action"
        >
          {gameStatus === 'PLAYING' ? '||' : '▶'}
        </button>
        <button
          onClick={() => {
            if (gameStatus === 'PLAYING' && direction !== Direction.LEFT) setNextDirection(Direction.RIGHT);
          }}
          className="p-2 border border-[#ff00ff]/30 bg-[#0c0014] hover:border-[#ff00ff] text-[#00ffff] font-sans rounded-none flex items-center justify-center select-none shadow-md transition-all duration-150 py-3 active:scale-95 font-bold"
          title="Move Right"
          id="pad-right"
        >
          ▶
        </button>
 
        <div />
        <button
          onClick={() => {
            if (gameStatus === 'PLAYING' && direction !== Direction.UP) setNextDirection(Direction.DOWN);
          }}
          className="p-2 border border-[#ff00ff]/30 bg-[#0c0014] hover:border-[#ff00ff] text-[#00ffff] font-sans rounded-none flex items-center justify-center select-none shadow-md transition-all duration-150 py-3 active:scale-95 font-bold"
          title="Move Down"
          id="pad-down"
        >
          ▼
        </button>
        <div />
      </div>
 
      {/* Cyberpunk powerups map key indicators */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 w-full mt-4 bg-[#07000d] border border-[#ff00ff]/30 rounded-none p-2 text-[10px] font-sans" id="legend-pencils">
        {Object.entries(FOOD_CFG).map(([key, item]) => (
          <div key={key} className="flex gap-2 items-center bg-[#0c0014] p-1.5 rounded-none border border-[#00ffff]/20 hover:border-[#ff00ff]/40" id={`legend-item-${key}`}>
            <span className="w-2.5 h-2.5 block flex-shrink-0 animate-pulse" style={{ backgroundColor: item.color, boxShadow: `0 0 8px ${item.color}` }} />
            <div className="truncate">
              <span className="block text-white font-bold text-[9px] translate-y-0.5 truncate uppercase">{item.name}</span>
              <span className="text-[8.5px] text-[#00ffff]/70 truncate block">{item.points} pts</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
