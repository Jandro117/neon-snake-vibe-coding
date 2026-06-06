import React, { useEffect, useState } from 'react';
import audioEngine, { SYNTHETIC_TRACKS } from '../services/audioEngine';
import { Play, Pause, SkipForward, SkipBack, Volume2, VolumeX, FlameKindling, Info, Sparkles, HelpCircle } from 'lucide-react';

interface MusicPlayerControllerProps {
  onAccentColorChange: (color: string) => void;
}

export default function MusicPlayerController({ onAccentColorChange }: MusicPlayerControllerProps) {
  const [settings, setSettings] = useState(() => audioEngine.getSettings());
  const [activeStep, setActiveStep] = useState(0);

  // Sync state loops with sequencer interval
  useEffect(() => {
    const updateState = () => {
      setSettings(audioEngine.getSettings());
    };

    // Poll settings for slider updates on external alterations
    const pollId = setInterval(updateState, 300);

    // Synchronize beat sequencer visual lights
    const unsubscribe = audioEngine.addBeatListener((step) => {
      setActiveStep(step);
      updateState();
    });

    return () => {
      clearInterval(pollId);
      unsubscribe();
    };
  }, []);

  const currentTrack = SYNTHETIC_TRACKS.find(t => t.id === settings.currentTrackId) || SYNTHETIC_TRACKS[0];

  useEffect(() => {
    onAccentColorChange(currentTrack.color);
  }, [currentTrack, onAccentColorChange]);

  const handlePlayPause = () => {
    if (settings.isPlaying) {
      audioEngine.stop();
    } else {
      audioEngine.start();
    }
    setSettings(audioEngine.getSettings());
  };

  const handleSkipForward = () => {
    const currentIndex = SYNTHETIC_TRACKS.findIndex(t => t.id === settings.currentTrackId);
    const nextIndex = (currentIndex + 1) % SYNTHETIC_TRACKS.length;
    const nextTrack = SYNTHETIC_TRACKS[nextIndex];
    audioEngine.setTrack(nextTrack.id);
    if (!settings.isPlaying) {
      audioEngine.start();
    }
    setSettings(audioEngine.getSettings());
  };

  const handleSkipBackward = () => {
    const currentIndex = SYNTHETIC_TRACKS.findIndex(t => t.id === settings.currentTrackId);
    let prevIndex = currentIndex - 1;
    if (prevIndex < 0) prevIndex = SYNTHETIC_TRACKS.length - 1;
    const prevTrack = SYNTHETIC_TRACKS[prevIndex];
    audioEngine.setTrack(prevTrack.id);
    if (!settings.isPlaying) {
      audioEngine.start();
    }
    setSettings(audioEngine.getSettings());
  };

  const handleSelectTrack = (id: string) => {
    audioEngine.setTrack(id);
    if (!settings.isPlaying) {
      audioEngine.start();
    }
    setSettings(audioEngine.getSettings());
  };

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseFloat(e.target.value);
    audioEngine.setVolume(val);
    setSettings(audioEngine.getSettings());
  };

  const handleBpmChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseInt(e.target.value, 10);
    audioEngine.setBpm(val);
    setSettings(audioEngine.getSettings());
  };

  const handleToggleMute = () => {
    audioEngine.toggleMute();
    setSettings(audioEngine.getSettings());
  };

  const handleToggleSfx = () => {
    audioEngine.toggleSfx();
    setSettings(audioEngine.getSettings());
  };

  return (
    <div className="bg-[#07000d] border border-[#ff00ff]/30 rounded-none p-4 shadow-[0_0_15px_rgba(255,0,255,0.1)] flex flex-col gap-4 select-none font-mono text-[#00ffff]" id="music-player-panel">
      {/* Dynamic Active Header */}
      <div className="flex items-start justify-between gap-3" id="active-track-header">
        <div className="truncate">
          <div className="flex items-center gap-2 mb-1">
            <span
              className="w-2.5 h-2.5 rounded-none block animate-pulse flex-shrink-0"
              style={{ backgroundColor: currentTrack.color, boxShadow: `0 0 10px ${currentTrack.color}` }}
              id="active-dot"
            />
            <span className="text-[10px] tracking-widest text-[#ff00ff] uppercase truncate font-bold">
              GENRE // {currentTrack.genre}
            </span>
          </div>
          <h2 className="text-lg font-black text-white uppercase tracking-tighter truncate animate-glitch" id="track-title-label">
            {currentTrack.title}
          </h2>
          <p className="text-[11px] text-white/60 mt-1 leading-relaxed line-clamp-2" id="track-desc-label">
            {currentTrack.description}
          </p>
        </div>

        {/* BPM status flag */}
        <div className="text-right flex-shrink-0 border-2 border-[#00ffff]/30 bg-[#0c0014] px-2.5 py-1.5 text-center rounded-none shadow-[0_0_8px_rgba(0,255,255,0.1)]" id="bpm-flag">
          <span className="block text-[10px] tracking-widest text-[#ff00ff] uppercase font-bold">ST_GATE</span>
          <span className="text-md font-bold text-white font-mono" id="bpm-val">{settings.bpm}<span className="text-[10px] text-[#00ffff] font-normal ml-0.5">BPM</span></span>
        </div>
      </div>

      {/* Sequencer Grid Steps Lights */}
      <div className="flex flex-col gap-2" id="synth-sequencer-visual">
        <span className="text-[10px] tracking-widest text-[#ff00ff] uppercase flex items-center gap-1.5 font-bold">
          <Sparkles className="w-3 h-3 text-[#ff00ff] fill-[#ff00ff]" /> SYS_GRID_GATE_LIGHTS
        </span>
        <div className="grid grid-cols-8 sm:grid-cols-16 gap-1" id="lights-grid">
          {Array.from({ length: 16 }).map((_, stepIdx) => {
            const isActive = settings.isPlaying && activeStep === stepIdx;
            const isQuarter = stepIdx % 4 === 0;

            let lightStyle = 'bg-[#05000a] border-[#ff00ff]/20';
            if (isActive) {
              lightStyle = ''; // customized styled below
            } else if (isQuarter) {
              lightStyle = 'bg-[#0f001b] border-[#ff00ff]/40';
            }

            return (
              <div
                key={stepIdx}
                className={`aspect-square sm:h-5 rounded-none border flex flex-col justify-between p-0.5 transition-all duration-100 ${lightStyle}`}
                style={{
                  backgroundColor: isActive ? currentTrack.color : undefined,
                  borderColor: isActive ? '#ffffff' : undefined,
                  boxShadow: isActive ? `0 0 12px ${currentTrack.color}` : undefined,
                }}
                id={`light-gate-${stepIdx}`}
                title={`Step ${stepIdx + 1}`}
              >
                <div className={`w-1 h-1 rounded-none ${isActive ? 'bg-white' : isQuarter ? 'bg-white/40' : 'bg-transparent'}`} />
                <span className={`text-[8px] text-center leading-none block font-semibold ${isActive ? 'text-[#05000a]' : isQuarter ? 'text-white' : 'text-white/40'}`}>
                  {stepIdx + 1}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Tactile Deck Controls */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-center border-t border-b border-[#00ffff]/20 py-3.5 select-none" id="tactile-control-layout">
        {/* Playback Controls */}
        <div className="flex items-center justify-center md:justify-start gap-3" id="playback-trigger-row">
          <button
            onClick={handleSkipBackward}
            className="p-1.5 bg-[#0c0014] hover:bg-[#ff00ff]/20 border border-[#ff00ff]/40 text-[#ff00ff] rounded-none transition-all duration-150 active:scale-95"
            title="Preceeding Track"
            id="btn-skip-backward"
          >
            <SkipBack className="w-3.5 h-3.5 text-[#ff00ff]" />
          </button>
          
          <button
            onClick={handlePlayPause}
            className="p-2.5 rounded-none text-white font-black hover:scale-105 active:scale-95 transition-all duration-200 border border-[#00ffff]"
            style={{
              backgroundColor: currentTrack.color,
              boxShadow: `0 0 16px ${currentTrack.color}cc`,
            }}
            title={settings.isPlaying ? 'Mute Sequencer' : 'Instantiate Sound Matrix'}
            id="btn-play-pause"
          >
            {settings.isPlaying ? (
              <Pause className="w-4 h-4 fill-current text-[#05000a]" />
            ) : (
              <Play className="w-4 h-4 fill-current text-[#05000a] translate-x-0.5" />
            )}
          </button>

          <button
            onClick={handleSkipForward}
            className="p-1.5 bg-[#0c0014] hover:bg-[#ff00ff]/20 border border-[#ff00ff]/40 text-[#ff00ff] rounded-none transition-all duration-150 active:scale-95"
            title="Advance Track"
            id="btn-skip-forward"
          >
            <SkipForward className="w-3.5 h-3.5 text-[#ff00ff]" />
          </button>
        </div>

        {/* BPM / Tempo adjust Slider */}
        <div className="flex flex-col gap-1 w-full" id="tempo-adjuster">
          <span className="text-[9px] font-mono font-bold text-[#ff00ff] uppercase tracking-widest block text-center md:text-left">
            ST_BPM_FREQUENCY_GATE
          </span>
          <div className="flex items-center gap-2">
            <input
              type="range"
              min="60"
              max="200"
              value={settings.bpm}
              onChange={handleBpmChange}
              className="w-full h-1 bg-[#05000a] rounded-none appearance-none cursor-pointer accent-[#00ffff]"
              style={{ accentColor: currentTrack.color }}
              id="bpm-slider"
            />
          </div>
        </div>

        {/* Volume adjust slide */}
        <div className="flex flex-col gap-1 w-full" id="vol-adjuster">
          <span className="text-[9px] font-mono font-bold text-[#ff00ff] uppercase tracking-widest block text-center md:text-left">
            MASTER_DAC_OUT_GATE
          </span>
          <div className="flex items-center gap-2">
            <button onClick={handleToggleMute} className="text-[#00ffff]/80 hover:text-[#00ffff]" id="mute-vol-icon-btn">
              {settings.muted ? <VolumeX className="w-3.5 h-3.5 text-red-500 animate-pulse" /> : <Volume2 className="w-3.5 h-3.5" />}
            </button>
            <input
              type="range"
              min="0"
              max="1"
              step="0.01"
              value={settings.muted ? 0 : settings.volume}
              onChange={handleVolumeChange}
              className="w-full h-1 bg-[#05000a] rounded-none appearance-none cursor-pointer"
              style={{ accentColor: currentTrack.color }}
              id="volume-slider"
            />
          </div>
        </div>
      </div>

      {/* Procedural Preset Selector Cards */}
      <div className="flex flex-col gap-2" id="presets-panel">
        <span className="text-[10px] tracking-widest text-[#00ffff] uppercase font-bold">
          CONSOLIDATED_CHORD_PRESETS
        </span>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2" id="compact-presets-container">
          {SYNTHETIC_TRACKS.map((t) => {
            const isActive = t.id === settings.currentTrackId;

            return (
              <button
                key={t.id}
                onClick={() => handleSelectTrack(t.id)}
                className={`p-2.5 rounded-none border text-left transition-all duration-300 relative overflow-hidden flex flex-col justify-between ${
                  isActive
                    ? 'border-transparent text-white'
                    : 'bg-[#05000a] border-[#ff00ff]/20 text-white/50 hover:border-[#00ffff]/40 hover:bg-[#0c0014]'
                }`}
                style={{
                  backgroundColor: isActive ? `${t.color}25` : undefined,
                  borderColor: isActive ? t.color : undefined,
                }}
                id={`preset-card-${t.id}`}
              >
                {/* Accent neon tab indicator */}
                <div
                  className="absolute left-0 top-0 bottom-0 w-0.5"
                  style={{ backgroundColor: t.color }}
                />

                <div className="pl-1 truncate">
                  <span className="block text-[8px] font-bold tracking-wider text-[#ff00ff] uppercase">
                    {t.genre}
                  </span>
                  <span className="block text-xs font-bold uppercase tracking-wider text-white mt-0.5 truncate">
                    {t.title}
                  </span>
                </div>

                <div className="pl-1 mt-2 flex items-center justify-between text-[9px]" id={`track-stats-${t.id}`}>
                  <span className="text-[#00ffff]/60">FRQ: {t.baseFrequency.toFixed(0)}Hz</span>
                  <span className="font-bold" style={{ color: t.color }}>{t.bpm} BPM</span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Auxiliary Settings */}
      <div className="flex items-center justify-between bg-[#05000a] border border-[#ff00ff]/20 rounded-none p-2 text-[10px]" id="aux-toggles">
        <div className="flex items-center gap-1.5 text-[#00ffff]/70" id="sfx-switch-container">
          <input
            type="checkbox"
            id="sfx-enable-check"
            checked={settings.isSfxEnabled}
            onChange={handleToggleSfx}
            className="w-3.5 h-3.5 rounded-none text-[#ff00ff] bg-[#0c0014] border-[#ff00ff]/40 accent-[#ff00ff] cursor-pointer"
          />
          <label htmlFor="sfx-enable-check" className="cursor-pointer select-none">
            SFX_FEEDBACK_LOOP
          </label>
        </div>

        <div className="flex items-center gap-1 text-[#ff00ff] cursor-help font-bold" title="To interact, use Arrow keys or WASD. Consume food colors to triggers sound chord sweeps!" id="help-tooltip">
          <Info className="w-3 h-3 text-[#ff00ff]" />
          <span>SYS_GUIDE</span>
        </div>
      </div>
    </div>
  );
}
