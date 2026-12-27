import { millisecondsPerStep, type Frame, type Request } from './messages';
import { countBallsLeft, countPairs, createWorld, positionsBetweenSteps, step } from './physics';

const mostStepsPerFrame = 5;
const weightOfNewestTiming = 0.05;

let world = createWorld(0);
let millisecondsBehind = 0;
let stepMilliseconds: number | undefined;

const advance = ({ milliseconds, input, ballsCollide }: Request & { type: 'advance' }) => {
  millisecondsBehind = Math.min(
    millisecondsBehind + milliseconds,
    mostStepsPerFrame * millisecondsPerStep,
  );
  const steps = Math.floor(millisecondsBehind / millisecondsPerStep);
  if (steps === 0) return;

  const startedAt = performance.now();
  for (let taken = 0; taken < steps; taken++) step(world, input, ballsCollide);
  const newestTiming = (performance.now() - startedAt) / steps;
  stepMilliseconds ??= newestTiming;
  stepMilliseconds += (newestTiming - stepMilliseconds) * weightOfNewestTiming;
  millisecondsBehind -= steps * millisecondsPerStep;
};

addEventListener('message', ({ data }: MessageEvent<Request>) => {
  if (data.type === 'restart') {
    world = createWorld(data.ballCount);
    millisecondsBehind = 0;
    stepMilliseconds = undefined;
  } else {
    advance(data);
  }

  const frame: Frame = {
    positions: positionsBetweenSteps(world, millisecondsBehind / millisecondsPerStep),
    ballsLeft: countBallsLeft(world),
    pairs: countPairs(world),
    stepMilliseconds,
  };
  postMessage(frame, { transfer: [frame.positions.buffer] });
});
