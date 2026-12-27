import { expect, test } from '@playwright/test';
import {
  ballRadius,
  countBallsLeft,
  createWorld,
  platformHalfWidth,
  step,
  type PlayerInput,
} from '../src/ball-game/physics';

type Vector = [number, number, number];

const noInput: PlayerInput = { x: 0, z: 0, jump: false };
const player = 0;
const ball = 1;
const farCorner: Vector = [-150, ballRadius, -150];

const worldWith = (...bodies: { position: Vector; velocity?: Vector }[]) => {
  const world = createWorld(bodies.length - 1);
  bodies.forEach(({ position, velocity = [0, 0, 0] }, index) => {
    world.positions.set(position, 3 * index);
    world.velocities.set(velocity, 3 * index);
  });
  return world;
};
type World = ReturnType<typeof worldWith>;

const run = (world: World, steps: number, input = noInput) => {
  for (let taken = 0; taken < steps; taken++) step(world, input, true);
};
const positionOf = ({ positions }: World, index: number) =>
  positions.slice(3 * index, 3 * index + 3);
const velocityOf = ({ velocities }: World, index: number) =>
  velocities.slice(3 * index, 3 * index + 3);

test('a falling ball bounces and comes to rest on the platform', () => {
  const world = worldWith({ position: farCorner }, { position: [0, 60, 0] });
  run(world, 1000);
  expect([...positionOf(world, ball)]).toEqual([0, ballRadius, 0]);
  expect(Math.hypot(...velocityOf(world, ball))).toBe(0);
});

test('a ball that is hit moves on and no longer overlaps the one that hit it', () => {
  const world = worldWith(
    { position: farCorner },
    { position: [0, ballRadius, 0], velocity: [1, 0, 0] },
    { position: [9, ballRadius, 0] },
  );
  run(world, 1);
  expect(velocityOf(world, 2)[0]).toBeGreaterThan(0.9);
  expect(velocityOf(world, ball)[0]).toBeCloseTo(0);
  expect(positionOf(world, 2)[0] - positionOf(world, ball)[0]).toBeGreaterThanOrEqual(
    2 * ballRadius - 0.001,
  );
});

test('a ball pushed over the edge stops counting and is removed later', () => {
  const world = worldWith(
    { position: farCorner },
    { position: [platformHalfWidth - 1, ballRadius, 0], velocity: [1, 0, 0] },
  );
  expect(countBallsLeft(world)).toBe(1);
  run(world, 100);
  expect(countBallsLeft(world)).toBe(0);
  expect(world.count).toBe(2);
  run(world, 400);
  expect(world.count).toBe(1);
});

test('the player rolls in the steered direction, falls off and comes back', () => {
  const world = worldWith({ position: [0, ballRadius, 0] });
  run(world, 60, { x: 1, z: 0, jump: false });
  expect(positionOf(world, player)[0]).toBeGreaterThan(20);

  let hasFallen = false;
  for (let taken = 0; taken < 1000 && !hasFallen; taken++) {
    step(world, { x: 1, z: 0, jump: false }, true);
    hasFallen = positionOf(world, player)[1] < -100;
  }
  expect(hasFallen).toBe(true);
  run(world, 1000);
  expect([...positionOf(world, player)]).toEqual([0, ballRadius, 0]);
});

const heightsDuring = (inputAt: (stepNumber: number) => PlayerInput, steps = 2000) => {
  const world = worldWith({ position: [0, ballRadius, 0] });
  run(world, 1);
  return Array.from({ length: steps }, (_, stepNumber) => {
    step(world, inputAt(stepNumber), true);
    return positionOf(world, player)[1] - ballRadius;
  });
};
const jumpDuring = (isPressed: (stepNumber: number) => boolean) =>
  heightsDuring((stepNumber) => ({ ...noInput, jump: isPressed(stepNumber) }));

test('holding jump gives one jump, higher than a tap but not extreme', () => {
  const tap = jumpDuring((stepNumber) => stepNumber === 0);
  const hold = jumpDuring(() => true);
  expect(Math.max(...tap)).toBeGreaterThan(3 * ballRadius);
  expect(Math.max(...hold)).toBeGreaterThan(2 * Math.max(...tap));
  expect(Math.max(...hold)).toBeLessThan(16 * ballRadius);
  expect(hold.at(-1)).toBe(0);
});

test('pressing jump again in the air changes nothing', () => {
  const tap = jumpDuring((stepNumber) => stepNumber === 0);
  const pressedAgain = jumpDuring((stepNumber) => [0, 2, 3, 4, 40, 41, 42].includes(stepNumber));
  expect(pressedAgain).toEqual(tap);
});

for (const [jumpName, stepsHeld] of [
  ['small', 1],
  ['big', 30],
] as const) {
  test(`the player can be steered and turned around in the air during a ${jumpName} jump`, () => {
    const world = worldWith({ position: [0, ballRadius, 0] });
    run(world, 1);
    run(world, stepsHeld, { ...noInput, jump: true });

    run(world, 20, { x: 1, z: 0, jump: false });
    expect(velocityOf(world, player)[0]).toBeCloseTo(1);
    run(world, 30, { x: -1, z: 0, jump: false });
    expect(velocityOf(world, player)[0]).toBeCloseTo(-1);
    expect(positionOf(world, player)[1]).toBeGreaterThan(2 * ballRadius);
  });
}
