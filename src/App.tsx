/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import SnakeGame from './components/SnakeGame';
import MusicPlayerController from './components/MusicPlayerController';
import AudioVisualizer from './components/AudioVisualizer';
import { Gamepad2 } from 'lucide-react';

export default function App() {
  const [accentColor, setAccentColor] = useState('#ff00ff'); // Start with Magenta

  return (
    <div className="min-h-screen bg-[#05000a] text-[#00ffff] font-sans antialiased pb-12 select-none border-4 border-[#ff00ff]/30 transition-all duration-500 crt-scanlines" id="main-root">
      
      {/* Immersive High Density Top Bar Header */}
      <header className="h-16 border-b border-[#ff00ff]/20 flex items-center justify-between px-6 bg-[#0c0014] sticky top-0 z-40 select-none shadow-[0_4px_12px_rgba(255,0,255,0.1)]" id="dashboard-navbar">
        <div className="w-full flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="w-3 h-3 rounded-none bg-[#ff00ff] shadow-[0_0_12px_#ff00ff] animate-pulse"></div>
            <h1 className="text-2xl font-black tracking-tighter italic text-white uppercase font-sans animate-glitch" id="header-title">
              CYBER.SERPENT <span className="text-[#ff00ff] font-mono text-xs not-italic font-semibold tracking-normal px-2 bg-[#ff00ff]/10 border border-[#ff00ff]/30">SYS.VER_4.92.ALPHA</span>
            </h1>
          </div>

          <div className="flex gap-4 sm:gap-8 text-[12px] uppercase tracking-widest text-[#00ffff]/80 font-sans" id="header-controls-caption">
            <div className="hidden xs:block bg-[#ff00ff]/5 border border-[#ff00ff]/20 px-2 py-0.5"><span className="text-[#ff00ff]">STATE //</span> <span className="text-white hover:text-[#00ffff] transition-colors animate-pulse">GLITCHING_ACTIVE</span></div>
            <div>ST_PORT: <span className="text-white">3000 // 0x99</span></div>
            <div className="hidden sm:block">GRID_LOCK: <span className="text-white">COHERENT</span></div>
          </div>
        </div>
      </header>

      {/* Main Structural Grid Container */}
      <main className="max-w-7xl mx-auto px-4 pt-6 md:pt-8 flex flex-col gap-6" id="dashboard-main">
        
        {/* Cyberpunk System Banner */}
        <div className="border border-[#00ffff]/30 bg-[#07000d] p-4 rounded-none flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-[0_0_15px_rgba(0,255,255,0.1)] relative" id="intro-board">
          <div className="absolute top-0 left-0 w-2 h-2 bg-[#00ffff]"></div>
          <div className="absolute bottom-0 right-0 w-2 h-2 bg-[#ff00ff]"></div>
          <div>
            <h2 className="text-[12px] uppercase tracking-widest text-[#ff00ff] mb-1 flex items-center gap-1.5 font-bold animate-pulse">
               ⚡ TERMINAL RUNTIME // MEMORY_ALLOC = STABLE
            </h2>
            <p className="text-[#00ffff] text-sm font-sans my-1 tracking-tight leading-relaxed" id="dashboard-subtitle">
              Maneuver the serpent frequency array, consume chaotic Magenta keyframes to trigger audio synthesizer sweeps, and mutate the procedural sequencers.
            </p>
          </div>
          <div className="flex-shrink-0 text-right bg-[#0f001b] border-2 border-[#ff00ff]/30 px-3 py-1.5 rounded-none" id="session-ver">
            <span className="text-[10px] text-[#ff00ff] block uppercase tracking-widest">CYAN SYNTH GATE</span>
            <span className="text-sm text-white font-bold tracking-widest">W.A.S_2.92</span>
          </div>
        </div>

        {/* High Density Layout Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start" id="main-grid-layout">
          
          {/* CENTER DISPLAY: Arcade Grid Terminal (Snake Game) */}
          <section className="lg:col-span-7 flex flex-col bg-[#07000d] p-4 rounded-none border border-[#00ffff]/30 shadow-[0_0_20px_rgba(15,0,27,0.8)] relative" id="arcade-terminal-section">
            <div className="absolute top-0 right-0 w-8 h-1 bg-[#ff00ff] animate-pulse"></div>
            <div className="flex items-center justify-between mb-4 border-b border-[#00ffff]/20 pb-2 select-none">
              <span className="text-[12px] uppercase tracking-widest text-[#ff00ff] flex items-center gap-2 font-bold animate-glitch">
                <span className="w-2 h-2 bg-[#ff00ff] animate-ping" /> INTERACTIVE MATRIX DECK
              </span>
              <span className="text-[11px] text-[#00ffff] bg-[#00ffff]/10 border border-[#00ffff]/30 px-2 py-0.5">
                PORT_STREAM_IN: 22x22_OCTETS
              </span>
            </div>
            
            <SnakeGame />
          </section>

          {/* DENSE SIDEBAR PANELS */}
          <section className="lg:col-span-5 flex flex-col gap-6" id="audio-panel-section">
            
            {/* Visualizer card block */}
            <div className="flex flex-col bg-[#07000d] p-4 rounded-none border border-[#ff00ff]/30 relative">
              <div className="absolute left-0 bottom-0 w-1 h-12 bg-[#00ffff]"></div>
              <div className="flex items-center justify-between mb-3 pb-2 border-b border-[#ff00ff]/20 select-none">
                <span className="text-[12px] uppercase tracking-widest text-[#00ffff] flex items-center gap-2 font-bold animate-glitch">
                  <span className="w-2 h-2 bg-[#00ffff] animate-jitter" /> HARMONIC_OSCILLOSCOPE
                </span>
                <span className="text-[10px] text-[#ff00ff] font-bold bg-[#ff00ff]/10 px-2 border border-[#ff00ff]/20">
                  HARMONICS // RE-TEAR
                </span>
              </div>
              <AudioVisualizer accentColor={accentColor} />
            </div>

            {/* Complete synth player control deck */}
            <div className="flex flex-col bg-[#07000d] p-4 rounded-none border border-[#00ffff]/30 relative">
              <div className="absolute right-0 top-0 w-8 h-8 border-t-2 border-r-2 border-[#ff00ff]"></div>
              <div className="flex items-center justify-between mb-3 pb-2 border-b border-[#00ffff]/20 select-none">
                <span className="text-[12px] uppercase tracking-widest text-[#ff00ff] flex items-center gap-2 font-bold">
                  <span className="w-2 h-2 bg-[#ff00ff]" /> CYBER_CONSOLE_GATE
                </span>
                <span className="text-[10px] text-[#00ffff] bg-[#00ffff]/5 px-2">
                  LFO_MOD_CHORD_X
                </span>
              </div>
              <MusicPlayerController onAccentColorChange={setAccentColor} />
            </div>

          </section>

        </div>
      </main>

      {/* Retro-Futurist Screen Footer */}
      <footer className="max-w-7xl mx-auto px-4 mt-12 text-center select-none" id="system-footer">
        <p className="text-[11px] text-[#ff00ff]/60 uppercase tracking-[0.25em] animate-glitch">
          WARNING: RADIATION GLITCH HAZARD // RHYTHMIC OVERLOAD GENERATED PROCEDURALLY BY SYS_ENGINE
        </p>
      </footer>
    </div>
  );
}
