import React, { useEffect, useRef, useState } from 'react';
import audioEngine from '../services/audioEngine';
import { Activity, Radio, BarChart3 } from 'lucide-react';

interface AudioVisualizerProps {
  accentColor: string;
}

export default function AudioVisualizer({ accentColor }: AudioVisualizerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [visMode, setVisMode] = useState<'columns' | 'oscilloscope' | 'portal'>('columns');
  
  // High peaks for visual bar decay
  const peaksRef = useRef<number[]>([]);

  useEffect(() => {
    let animationId: number;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const analyser = audioEngine.getAnalyser();
    const bufferLength = analyser ? analyser.frequencyBinCount : 128;
    const dataArray = new Uint8Array(bufferLength);

    const resizeObserver = new ResizeObserver(() => {
      const rect = canvas.parentElement?.getBoundingClientRect();
      if (rect) {
        canvas.width = rect.width * window.devicePixelRatio;
        canvas.height = rect.height * window.devicePixelRatio;
        ctx.scale(window.devicePixelRatio, window.devicePixelRatio);
      }
    });

    if (canvas.parentElement) {
      resizeObserver.observe(canvas.parentElement);
    }

    const draw = () => {
      animationId = requestAnimationFrame(draw);

      if (!canvas) return;
      const width = canvas.width / window.devicePixelRatio;
      const height = canvas.height / window.devicePixelRatio;

      // Deep dark background with subtle blur for long exposure neon smear
      ctx.fillStyle = 'rgba(5, 0, 10, 0.2)';
      ctx.fillRect(0, 0, width, height);

      if (analyser) {
        if (visMode === 'oscilloscope') {
          analyser.getByteTimeDomainData(dataArray);
        } else {
          analyser.getByteFrequencyData(dataArray);
        }
      } else {
        // If audio isn't active yet, draw dummy ambient neon waves
        const time = Date.now() * 0.003;
        for (let i = 0; i < bufferLength; i++) {
          const val = Math.sin(i * 0.15 + time) * 15 + Math.cos(i * 0.05 - time) * 10;
          dataArray[i] = visMode === 'oscilloscope' ? 128 + val : Math.max(0, 20 + val * 1.5);
        }
      }

      // Render Visualizer depending on Mode
      if (visMode === 'columns') {
        // --- COLUMNS / BARS ---
        const barWidth = (width / bufferLength) * 2.2;
        let x = 0;

        // Ensure peak array holds proper size
        if (peaksRef.current.length !== bufferLength) {
          peaksRef.current = new Array(bufferLength).fill(0);
        }

        for (let i = 0; i < bufferLength; i++) {
          const rawValue = dataArray[i];
          // Scale bar ratio
          const percent = rawValue / 255;
          const barHeight = Math.max(2, percent * (height - 30));

          // Peak decay
          if (barHeight > peaksRef.current[i]) {
            peaksRef.current[i] = barHeight;
          } else {
            peaksRef.current[i] = Math.max(0, peaksRef.current[i] - 1.2);
          }

          // Create neon gradients
          const gradient = ctx.createLinearGradient(x, height, x, height - barHeight);
          gradient.addColorStop(0, '#05000a');
          gradient.addColorStop(0.5, accentColor + 'aa');
          gradient.addColorStop(1, accentColor);

          // Glowing shadow setting
          ctx.shadowBlur = 10;
          ctx.shadowColor = accentColor;

          ctx.fillStyle = gradient;
          ctx.fillRect(x, height - barHeight, barWidth - 2, barHeight);

          // Draw floating neon cap dots
          ctx.fillStyle = '#ffffff';
          ctx.shadowBlur = 15;
          ctx.shadowColor = '#ffffff';
          ctx.fillRect(x, height - peaksRef.current[i] - 4, barWidth - 2, 2);

          x += barWidth;
        }
      } else if (visMode === 'oscilloscope') {
        // --- SINE WAVE OSCILLOSCOPE ---
        ctx.beginPath();
        ctx.lineWidth = 3;
        ctx.strokeStyle = accentColor;
        ctx.shadowBlur = 15;
        ctx.shadowColor = accentColor;

        const sliceWidth = width / bufferLength;
        let x = 0;

        for (let i = 0; i < bufferLength; i++) {
          const v = dataArray[i] / 128.0;
          const y = (v * height) / 2;

          if (i === 0) {
            ctx.moveTo(x, y);
          } else {
            ctx.lineTo(x, y);
          }

          x += sliceWidth;
        }

        ctx.lineTo(width, height / 2);
        ctx.stroke();

        // Draw center reference grid lines with lower opacity
        ctx.shadowBlur = 0;
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, height / 2);
        ctx.lineTo(width, height / 2);
        ctx.stroke();
      } else if (visMode === 'portal') {
        // --- PORTAL / RING GRID ---
        const centerX = width / 2;
        const centerY = height / 2;
        const baseRadius = Math.min(width, height) * 0.22;

        ctx.shadowBlur = 20;
        ctx.shadowColor = accentColor;
        ctx.strokeStyle = accentColor;
        ctx.lineWidth = 3;
        ctx.beginPath();

        // High frequency average dictates portal warp multiplier
        let avgFreq = 0;
        const points = 72; // Circular subdivisions
        const scaleStep = Math.floor(bufferLength / points);

        for (let i = 0; i < points; i++) {
          const dataIndex = i * scaleStep;
          const freqVal = dataArray[dataIndex] || 0;
          avgFreq += freqVal;

          const angle = (i / points) * Math.PI * 2;
          const offsetRadius = baseRadius + (freqVal / 255) * 45;

          const x = centerX + Math.cos(angle) * offsetRadius;
          const y = centerY + Math.sin(angle) * offsetRadius;

          if (i === 0) {
            ctx.moveTo(x, y);
          } else {
            ctx.lineTo(x, y);
          }
        }

        ctx.closePath();
        ctx.stroke();

        avgFreq = (avgFreq / points) / 255; // Normalized feedback loop

        // Draw secondary inner pulsing scan rings
        ctx.beginPath();
        ctx.strokeStyle = '#ffffff';
        ctx.shadowColor = '#ffffff';
        ctx.shadowBlur = 12 * avgFreq;
        ctx.lineWidth = 1.5;
        ctx.arc(centerX, centerY, baseRadius * (0.7 + avgFreq * 0.3), 0, Math.PI * 2);
        ctx.stroke();
      }

      // Reset shadows for system context drawing safety
      ctx.shadowBlur = 0;
    };

    draw();

    return () => {
      cancelAnimationFrame(animationId);
      resizeObserver.disconnect();
    };
  }, [visMode, accentColor]);

  return (
    <div className="relative w-full h-32 md:h-40 bg-[#05000a] border border-[#ff00ff]/30 rounded-none overflow-hidden p-3 shadow-[0_0_15px_rgba(255,0,255,0.1)] flex flex-col justify-between" id="audio-visualizer-container">
      {/* Visualizer header controls */}
      <div className="flex items-center justify-between z-10 select-none">
        <span className="flex items-center gap-1.5 text-[10px] font-mono font-bold tracking-widest text-[#00ffff] uppercase animate-glitch">
          <Radio className="w-3.5 h-3.5 text-[#ff00ff] animate-pulse" /> SYS_SPECTRUM_OSC_0x4F
        </span>

        {/* Floating visual modes tabs */}
        <div className="flex bg-[#0c0014] border border-[#ff00ff]/30 rounded-none p-0.5" id="vis-tabs">
          <button
            onClick={() => setVisMode('columns')}
            className={`p-1 rounded-none transition-all duration-200 ${
              visMode === 'columns' ? 'bg-[#ff00ff]/20 text-[#00ffff] border border-[#ff00ff] shadow-md' : 'text-white/40 hover:text-white border border-transparent'
            }`}
            title="Frequency Columns"
            id="tab-vis-cols"
          >
            <BarChart3 className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => setVisMode('oscilloscope')}
            className={`p-1 rounded-none transition-all duration-200 ${
              visMode === 'oscilloscope' ? 'bg-[#ff00ff]/20 text-[#00ffff] border border-[#ff00ff] shadow-md' : 'text-white/40 hover:text-white border border-transparent'
            }`}
            title="Wave Oscilloscope"
            id="tab-vis-osc"
          >
            <Activity className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => setVisMode('portal')}
            className={`p-1 rounded-none transition-all duration-200 ${
              visMode === 'portal' ? 'bg-[#ff00ff]/20 text-[#00ffff] border border-[#ff00ff] shadow-md' : 'text-white/40 hover:text-white border border-transparent'
            }`}
            title="Portal Core"
            id="tab-vis-portal"
          >
            <span className="w-3.5 h-3.5 flex items-center justify-center font-mono text-[9px] font-bold">O</span>
          </button>
        </div>
      </div>

      {/* Canvas graphics element */}
      <div className="absolute inset-0 z-0">
        <canvas ref={canvasRef} className="w-full h-full block" />
      </div>

      {/* Background neon scanlines overlay */}
      <div className="absolute inset-0 pointer-events-none bg-[linear-gradient(rgba(18,16,16,0)_50%,rgba(0,0,0,0.3)_50%)] bg-[size:100%_4px] opacity-25 z-10" />
    </div>
  );
}
