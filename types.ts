export enum GameState {
  MENU = 'MENU',
  PLAYING = 'PLAYING',
  INTERMISSION = 'INTERMISSION', // New state for passing device
  JUDGING = 'JUDGING',
  RESULT = 'RESULT',
  ERROR = 'ERROR'
}

export enum GameMode {
  SINGLE = 'SINGLE',
  VERSUS = 'VERSUS'
}

export enum Tool {
  PEN = 'PEN',
  ERASER = 'ERASER',
  BUCKET = 'BUCKET',
  CIRCLE = 'CIRCLE',
  SQUARE = 'SQUARE'
}

export interface JudgePersona {
  id: string;
  name: string;
  role: string;
  description: string;
  color: string;
  icon: string;
}

export interface RoundResult {
  score: number;
  critique: string;
  remasteredImageUrl?: string;
}
