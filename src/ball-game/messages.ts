import type { PlayerInput } from './physics';

export const millisecondsPerStep = 1000 / 60;

export type Request =
  | { type: 'restart'; ballCount: number }
  | { type: 'advance'; milliseconds: number; input: PlayerInput; ballsCollide: boolean };

export interface Frame {
  positions: Float32Array<ArrayBuffer>;
  ballsLeft: number;
  pairs: number;
  stepMilliseconds: number | undefined;
}
