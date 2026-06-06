import { SyntheticTrack, FoodType } from '../types';

export const SYNTHETIC_TRACKS: SyntheticTrack[] = [
  {
    id: 'track1',
    title: 'Neon Overdrive',
    genre: 'Synthwave / Techno',
    bpm: 128,
    description: 'A high-energy, driving bassline with retro lead melodies locked to a fast-paced kick drum.',
    color: '#ff0055', // Neon Red/Pink
    baseFrequency: 110, // A2
  },
  {
    id: 'track2',
    title: 'Cybernetic Oasis',
    genre: 'Chill Ambient / Lo-Fi',
    bpm: 95,
    description: 'Warm spatial synth chords, soft resonant pads, and relaxing slow-tempo electronic chimes.',
    color: '#00ffcc', // Cyan
    baseFrequency: 130.81, // C3
  },
  {
    id: 'track3',
    title: 'Glitch Shift',
    genre: 'Future Electro / IDM',
    bpm: 140,
    description: 'Syncopated glitch-beats with unpredictable fast arpeggios, white-noise hi-hats, and synth sweeps.',
    color: '#bf00ff', // Cyber-Purple
    baseFrequency: 98.0, // G2
  },
];

class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private timerId: number | null = null;

  // State
  private isPlaying = false;
  private bpm = 120;
  private currentTrackId = 'track1';
  private masterVolume = 0.5;
  private isMuted = false;
  private sfxEnabled = true;

  // Sequencer State
  private currentStep = 0;
  private lastStepTime = 0;
  private stepDuration = 0.15; // Calculated from BPM

  // Observers for beat pulses in UI
  private beatListeners: Array<(step: number) => void> = [];

  constructor() {
    // Lazy initialize to avoid browser console warnings
  }

  private initAudio() {
    if (this.ctx) return;

    try {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      this.ctx = new AudioContextClass();
      
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(this.isMuted ? 0 : this.masterVolume, this.ctx.currentTime);
      this.masterGain.connect(this.ctx.destination);

      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 256;
      this.analyser.connect(this.masterGain);
    } catch (e) {
      console.error('Web Audio API is not supported in this browser', e);
    }
  }

  public async resume() {
    this.initAudio();
    if (this.ctx && this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }
  }

  public start(trackId?: string) {
    this.initAudio();
    if (!this.ctx) return;
    
    if (trackId) {
      this.currentTrackId = trackId;
    }

    const track = SYNTHETIC_TRACKS.find(t => t.id === this.currentTrackId) || SYNTHETIC_TRACKS[0];
    this.bpm = track.bpm;
    this.stepDuration = 60 / this.bpm / 4; // 16th notes

    this.resume();
    if (this.isPlaying) return;

    this.isPlaying = true;
    this.currentStep = 0;
    this.lastStepTime = this.ctx.currentTime;

    // Start background loop
    this.timerId = window.setInterval(() => this.scheduler(), 25);
  }

  public stop() {
    this.isPlaying = false;
    if (this.timerId) {
      clearInterval(this.timerId);
      this.timerId = null;
    }
  }

  public setTrack(trackId: string) {
    const wasPlaying = this.isPlaying;
    if (wasPlaying) {
      this.stop();
    }
    this.currentTrackId = trackId;
    const track = SYNTHETIC_TRACKS.find(t => t.id === trackId);
    if (track) {
      this.bpm = track.bpm;
    }
    if (wasPlaying) {
      this.start();
    }
  }

  public setBpm(newBpm: number) {
    this.bpm = Math.max(60, Math.min(220, newBpm));
    this.stepDuration = 60 / this.bpm / 4; // recalculate step duration
  }

  public setVolume(volume: number) {
    this.masterVolume = Math.max(0, Math.min(1, volume));
    if (this.masterGain && this.ctx && !this.isMuted) {
      this.masterGain.gain.setTargetAtTime(this.masterVolume, this.ctx.currentTime, 0.05);
    }
  }

  public toggleMute() {
    this.isMuted = !this.isMuted;
    if (this.masterGain && this.ctx) {
      const targetVol = this.isMuted ? 0 : this.masterVolume;
      this.masterGain.gain.setTargetAtTime(targetVol, this.ctx.currentTime, 0.02);
    }
    return this.isMuted;
  }

  public toggleSfx() {
    this.sfxEnabled = !this.sfxEnabled;
    return this.sfxEnabled;
  }

  public getSettings() {
    return {
      isPlaying: this.isPlaying,
      bpm: this.bpm,
      volume: this.masterVolume,
      muted: this.isMuted,
      isSfxEnabled: this.sfxEnabled,
      currentTrackId: this.currentTrackId,
    };
  }

  public getAnalyser(): AnalyserNode | null {
    this.initAudio();
    return this.analyser;
  }

  public addBeatListener(callback: (step: number) => void) {
    this.beatListeners.push(callback);
    return () => {
      this.beatListeners = this.beatListeners.filter(cb => cb !== callback);
    };
  }

  // --- Music Scheduler Core ---
  private scheduler() {
    if (!this.ctx) return;
    const lookAhead = 0.08; // How far to look ahead (seconds)
    const currentTime = this.ctx.currentTime;

    while (this.lastStepTime < currentTime + lookAhead) {
      this.scheduleStep(this.currentStep, this.lastStepTime);
      
      const prevStep = this.currentStep;
      this.currentStep = (this.currentStep + 1) % 16;
      this.lastStepTime += this.stepDuration;

      // Pulse listeners off-main thread for visual synchronicities
      this.beatListeners.forEach(listener => {
        try {
          listener(prevStep);
        } catch (_) {}
      });
    }
  }

  // --- Track Sequencer Nodes ---
  private scheduleStep(step: number, time: number) {
    if (!this.ctx || !this.analyser) return;

    // Retrieve active track configuration
    const track = SYNTHETIC_TRACKS.find(t => t.id === this.currentTrackId) || SYNTHETIC_TRACKS[0];
    const baseFreq = track.baseFrequency;

    if (track.id === 'track1') {
      // --- NEON OVERDRIVE (High-energy Techno) ---
      // Beat structure: Kick on 0, 4, 8, 12. Hi-hats on 2, 6, 10, 14. Off-beat Bass pulsing.
      
      // Kick Drum
      if (step % 4 === 0) {
        this.synthKick(time, 150, 45, 0.12, 0.4);
      }

      // Shaker/Hat
      if (step % 2 === 1) { // Upbeat hats
        this.synthHihat(time, step % 4 === 2 ? 0.08 : 0.04, 0.12);
      }

      // Bassline (Classic techno driving sequence)
      // Notes: Root, Fifth, Flat-Seven
      const bassSequence = [1, 1, 1.2, 1, 1, 1.5, 1, 1.2, 1, 1, 1.2, 1, 1, 1.8, 1.5, 1.2];
      const bassPitch = baseFreq * bassSequence[step];
      const nextStepOff = step % 2 === 1; // Play on offbeats to create drive
      if (nextStepOff || step === 0 || step === 8) {
        this.synthBass(time, bassPitch, this.stepDuration * 0.75, 0.22);
      }

      // Synthwave-style lead melody
      // 16-step melody loop
      const melody = [0, 0, 12, 7, 0, 10, 7, 0, 12, 12, 15, 14, 7, 10, 3, 5];
      const noteOffset = melody[step];
      if (noteOffset > 0 && Math.random() > 0.3) {
        const leadPitch = baseFreq * 2 * Math.pow(2, noteOffset / 12);
        this.synthLead(time, leadPitch, 0.18, 0.15, 'sawtooth');
      }

    } else if (track.id === 'track2') {
      // --- CYBERNETIC OASIS (Chill Ambient) ---
      // Low tempo. Soft sine waves, chords, sweeping pads, ticking chime drums.
      
      // Gentle Sub-Kick on 0 and 8
      if (step % 8 === 0) {
        this.synthKick(time, 80, 30, 0.3, 0.25);
      }

      // Soft ambient hat on offbeats
      if (step % 4 === 4 || step % 4 === 2) {
        this.synthHihat(time, 0.05, 0.04);
      }

      // Warm Ambient Pads playing simple atmospheric chord change (1 chord every 16 steps)
      // We trigger the pad at step 0
      if (step === 0) {
        // Minor 7th chord drone
        const chords = [
          [1, 1.2, 1.5, 1.8], // C Minor 7
          [1.06, 1.27, 1.59, 1.9], // C# minor 7-ish
          [1, 1.18, 1.5, 1.78], // C Minor 7 alternate voicings
          [0.89, 1.12, 1.33, 1.6] // G Major 7
        ];
        const currentChordIndex = Math.floor(Date.now() / 8000) % chords.length;
        const currentChord = chords[currentChordIndex];

        currentChord.forEach((mult, index) => {
          this.synthPad(time, baseFreq * 1.5 * mult, this.stepDuration * 15, 0.08, index * 0.05);
        });
      }

      // High-register ambient chime melody
      const chimeMelody = [12, -1, 16, 19, -1, 24, 12, -1, 19, -1, 16, -1, 23, 24, -1, -1];
      const chimeOffset = chimeMelody[step];
      if (chimeOffset >= 0 && step % 2 === 1) {
        const chimePitch = baseFreq * 2 * Math.pow(2, chimeOffset / 12);
        this.synthLead(time, chimePitch, 0.3, 0.08, 'sine');
      }

    } else if (track.id === 'track3') {
      // --- GLITCH SHIFT (Breaks / IDM) ---
      // Fast syncopated percussion, digital glitch sweeps, arpeggios.
      
      // Syncopated kick pattern: step 0, 6, 10
      if (step === 0 || step === 5 || step === 10) {
        this.synthKick(time, 130, 40, 0.1, 0.35);
      }

      // Snare / Glitch noise burst on step 4 and 12
      if (step === 4 || step === 12) {
        this.synthSnare(time, 0.08, 0.2);
      }

      // Glitched hyperactive hi-hat ticks
      if (Math.random() > 0.5) {
        this.synthHihat(time, 0.02, 0.1);
      }

      // Bassline - rapid stutter
      const bassSeq = [1, 1, 1.12, 1.12, 1, 1, 1.33, 1.5];
      const bassFreqStep = baseFreq * 1.5 * bassSeq[step % 8];
      if (step % 2 === 0) {
        this.synthBass(time, bassFreqStep, this.stepDuration * 0.5, 0.18, 'triangle');
      }

      // Fast random glitched Lead arpeggios
      if (step % 2 === 1) {
        const scale = [0, 2, 3, 5, 7, 8, 10, 12, 14, 15, 17, 19];
        const randomNote = scale[Math.floor(Math.random() * scale.length)];
        const glitchPitch = baseFreq * 3 * Math.pow(2, randomNote / 12);
        this.synthLead(time, glitchPitch, 0.05, 0.12, 'triangle');
      }
    }
  }

  // --- Base Synthesizer Instruments ---

  // Kick: Sine pitch slide
  private synthKick(time: number, startFreq: number, endFreq: number, duration: number, volume: number) {
    if (!this.ctx || !this.analyser) return;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.connect(gain);
    gain.connect(this.analyser);

    osc.frequency.setValueAtTime(startFreq, time);
    osc.frequency.exponentialRampToValueAtTime(endFreq, time + duration);

    gain.gain.setValueAtTime(volume, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + duration);

    osc.start(time);
    osc.stop(time + duration);
  }

  // Hi-hat: Bandpass filtered White Noise
  private synthHihat(time: number, duration: number, volume: number) {
    if (!this.ctx || !this.analyser) return;

    // Create a white noise buffer
    const bufferSize = this.ctx.sampleRate * duration;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const noiseNode = this.ctx.createBufferSource();
    noiseNode.buffer = buffer;

    // Filter hi-hat frequencies
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(8000, time);
    filter.Q.setValueAtTime(3.0, time);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + duration);

    noiseNode.connect(filter);
    filter.connect(gain);
    gain.connect(this.analyser);

    noiseNode.start(time);
    noiseNode.stop(time + duration);
  }

  // Bass: Clean heavy wave for foundation driving
  private synthBass(time: number, pitch: number, duration: number, volume: number, type: 'triangle' | 'sawtooth' | 'sine' = 'sawtooth') {
    if (!this.ctx || !this.analyser) return;

    const osc = this.ctx.createOscillator();
    const subOsc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const lowpass = this.ctx.createBiquadFilter();

    osc.type = type;
    osc.frequency.setValueAtTime(pitch, time);

    // Sub oscillator (octave below, clean sine-triangle)
    subOsc.type = 'triangle';
    subOsc.frequency.setValueAtTime(pitch * 0.5, time);

    // Filtering high buzzy tones
    lowpass.type = 'lowpass';
    lowpass.frequency.setValueAtTime(380, time);
    lowpass.Q.setValueAtTime(1.5, time);

    gain.gain.setValueAtTime(volume, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + duration);

    osc.connect(lowpass);
    subOsc.connect(lowpass);
    lowpass.connect(gain);
    gain.connect(this.analyser);

    osc.start(time);
    subOsc.start(time);
    osc.stop(time + duration);
    subOsc.stop(time + duration);
  }

  // Lead / Melodic Synth
  private synthLead(time: number, pitch: number, duration: number, volume: number, type: OscillatorType = 'sawtooth') {
    if (!this.ctx || !this.analyser) return;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();

    osc.type = type;
    osc.frequency.setValueAtTime(pitch, time);

    // Filter sweep
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(3000, time);
    filter.frequency.exponentialRampToValueAtTime(700, time + duration);

    gain.gain.setValueAtTime(0, time);
    gain.gain.linearRampToValueAtTime(volume, time + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, time + duration);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.analyser);

    osc.start(time);
    osc.stop(time + duration);
  }

  // Snare: White Noise with Sine Pitch Body
  private synthSnare(time: number, duration: number, volume: number) {
    if (!this.ctx || !this.analyser) return;

    // Noise component
    const bufferSize = this.ctx.sampleRate * duration;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const noiseNode = this.ctx.createBufferSource();
    noiseNode.buffer = buffer;

    const noiseFilter = this.ctx.createBiquadFilter();
    noiseFilter.type = 'bandpass';
    noiseFilter.frequency.setValueAtTime(1200, time);

    const noiseGain = this.ctx.createGain();
    noiseGain.gain.setValueAtTime(volume, time);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, time + duration);

    noiseNode.connect(noiseFilter);
    noiseFilter.connect(noiseGain);
    noiseGain.connect(this.analyser);

    // Body smack (decaying tone-pitch)
    const bodyOsc = this.ctx.createOscillator();
    const bodyGain = this.ctx.createGain();

    bodyOsc.type = 'triangle';
    bodyOsc.frequency.setValueAtTime(180, time);
    bodyOsc.frequency.exponentialRampToValueAtTime(80, time + duration * 0.5);

    bodyGain.gain.setValueAtTime(volume * 0.5, time);
    bodyGain.gain.exponentialRampToValueAtTime(0.001, time + duration * 0.5);

    bodyOsc.connect(bodyGain);
    bodyGain.connect(this.analyser);

    noiseNode.start(time);
    bodyOsc.start(time);
    noiseNode.stop(time + duration);
    bodyOsc.stop(time + duration + 0.1);
  }

  // Pads: Rich wide drone chords
  private synthPad(time: number, pitch: number, duration: number, volume: number, delay = 0) {
    if (!this.ctx || !this.analyser) return;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();

    osc.type = 'triangle';
    // Slight detune for chorus warmth
    osc.frequency.setValueAtTime(pitch + (Math.random() * 2 - 1), time + delay);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(500, time);
    filter.frequency.linearRampToValueAtTime(1200, time + duration * 0.4);
    filter.frequency.exponentialRampToValueAtTime(300, time + duration);

    gain.gain.setValueAtTime(0, time);
    gain.gain.linearRampToValueAtTime(volume, time + delay + 0.5); // slow attack
    gain.gain.exponentialRampToValueAtTime(0.001, time + duration); // slow release

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.analyser);

    osc.start(time + delay);
    osc.stop(time + duration + delay);
  }

  // --- SOUND EFFECTS (SFX PLAYER) ---

  // Eat Food chime - customized to Food Type
  public playEatSfx(type: FoodType) {
    if (!this.sfxEnabled) return;
    this.initAudio();
    if (!this.ctx || !this.masterGain) return;

    const now = this.ctx.currentTime;
    
    // Choose tone based on FoodType
    let baseOffset = 0;
    let scale: number[] = [];

    switch (type) {
      case 'SPEEDY':
        baseOffset = 300; // high pitch
        scale = [1, 1.25, 1.5, 1.88, 2.25]; // fast major penta
        break;
      case 'GHOST':
        baseOffset = 180;
        scale = [1, 1.12, 1.35, 1.45, 1.6]; // spooky phaser/detune
        break;
      case 'SLOWMO':
        baseOffset = 220;
        scale = [1, 0.85, 0.7, 0.55]; // slow descending
        break;
      case 'NORMAL':
      default:
        baseOffset = 220; // A3
        scale = [1, 1.25, 1.5, 2]; // Classic arpeggio (C, E, G, C)
        break;
    }

    // Trigger sequential voices to build a rapid sweep/arpeggio
    scale.forEach((multiplier, index) => {
      const freq = baseOffset * multiplier;
      const t = now + index * (type === 'SPEEDY' ? 0.03 : 0.05);

      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();

      osc.type = type === 'GHOST' ? 'sawtooth' : 'sine';
      osc.frequency.setValueAtTime(freq, t);

      // Lowpass shield filter to make spooky sound rounder
      if (type === 'GHOST') {
        const lp = this.ctx!.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(600, t);
        osc.connect(lp);
        lp.connect(gain);
      } else {
        osc.connect(gain);
      }

      gain.connect(this.masterGain!);

      const vol = type === 'SPEEDY' ? 0.12 : 0.18;
      gain.gain.setValueAtTime(vol * this.masterVolume, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);

      osc.start(t);
      osc.stop(t + 0.2);
    });
  }

  // Crash SFX (Decaying low noise rumble with immediate filter resonance)
  public playCrashSfx() {
    if (!this.sfxEnabled) return;
    this.initAudio();
    if (!this.ctx || !this.masterGain) return;

    const now = this.ctx.currentTime;
    const duration = 0.5;

    // Sub-bass sweep
    const subOsc = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    subOsc.type = 'sawtooth';
    subOsc.frequency.setValueAtTime(100, now);
    subOsc.frequency.exponentialRampToValueAtTime(10, now + duration);

    subGain.gain.setValueAtTime(0.4 * this.masterVolume, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(200, now);

    subOsc.connect(filter);
    filter.connect(subGain);
    subGain.connect(this.masterGain);

    // Sudden noise rumble
    const bufferSize = this.ctx.sampleRate * duration;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const noiseFilter = this.ctx.createBiquadFilter();
    noiseFilter.type = 'lowpass';
    noiseFilter.frequency.setValueAtTime(100, now);

    const noiseGain = this.ctx.createGain();
    noiseGain.gain.setValueAtTime(0.3 * this.masterVolume, now);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    noise.connect(noiseFilter);
    noiseFilter.connect(noiseGain);
    noiseGain.connect(this.masterGain);

    subOsc.start(now);
    noise.start(now);

    subOsc.stop(now + duration + 0.1);
    noise.stop(now + duration + 0.1);
  }

  // Level Up SFX
  public playLevelUpSfx() {
    if (!this.sfxEnabled) return;
    this.initAudio();
    if (!this.ctx || !this.masterGain) return;

    const now = this.ctx.currentTime;
    const scale = [261.63, 329.63, 392.00, 523.25, 659.25, 783.99, 1046.50]; // Beautiful sweeping major arpeggio (C4 to C6)

    scale.forEach((freq, index) => {
      const t = now + index * 0.08;
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);

      osc.connect(gain);
      gain.connect(this.masterGain!);

      gain.gain.setValueAtTime(0.15 * this.masterVolume, t);
      // Nice delay & ring out
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.4);

      osc.start(t);
      osc.stop(t + 0.5);
    });
  }
}

// Export singleton engine
const audioEngineInstance = new AudioEngine();
export default audioEngineInstance;
