export type GameStatus = 'IDLE' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';

export enum Direction {
  UP = 'UP',
  DOWN = 'DOWN',
  LEFT = 'LEFT',
  RIGHT = 'RIGHT',
}

export interface Position {
  x: number;
  y: number;
}

export type FoodType = 'NORMAL' | 'SPEEDY' | 'GHOST' | 'SLOWMO';

export interface FoodItem {
  position: Position;
  type: FoodType;
  color: string;
}

export interface SyntheticTrack {
  id: string;
  title: string;
  genre: string;
  bpm: number;
  description: string;
  color: string; // Neon accent hex
  baseFrequency: number; // Pitch root
}

export interface AudioEngineSettings {
  isPlaying: boolean;
  bpm: number;
  volume: number;
  muted: boolean;
  isSfxEnabled: boolean;
  currentTrackId: string;
}
