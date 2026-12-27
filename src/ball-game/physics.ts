export const ballRadius = 5;
export const platformHalfWidth = 200;

const gravity = -0.01;
const friction = 0.95;
const floorBounce = 0.5;
const restingSpeed = 0.01;
const spawnHeight = { min: 40, max: 340 };
const heightWhereBallsVanish = -600;

const player = 0;
const playerMass = 1.2;
const ballMass = 1;
const playerAcceleration = 0.08;
const playerMaxSpeed = 1;
const playerStart = [0, 60, 0] as const;
const heightWherePlayerRespawns = -300;
const jumpSpeed = 0.7;
const longestJumpBoost = 12;
const jumpBoost = 1.06;

export interface PlayerInput {
  x: number;
  z: number;
  jump: boolean;
}

export interface World {
  count: number;
  positions: Float32Array;
  previousPositions: Float32Array;
  velocities: Float32Array;
  onPlatform: Uint8Array;
  jump: { isReady: boolean; boostSteps: number };
}

const massOf = (index: number) => (index === player ? playerMass : ballMass);

const randomBetween = (min: number, max: number) => min + Math.random() * (max - min);

const placePlayerAtStart = ({ positions, previousPositions, velocities }: World) => {
  positions.set(playerStart, 3 * player);
  previousPositions.set(playerStart, 3 * player);
  velocities.fill(0, 3 * player, 3 * player + 3);
};

export const createWorld = (ballCount: number): World => {
  const count = ballCount + 1;
  const positions = new Float32Array(3 * count);
  for (let ball = 1; ball < count; ball++) {
    positions[3 * ball] = randomBetween(-platformHalfWidth, platformHalfWidth);
    positions[3 * ball + 1] = randomBetween(spawnHeight.min, spawnHeight.max);
    positions[3 * ball + 2] = randomBetween(-platformHalfWidth, platformHalfWidth);
  }
  const world: World = {
    count,
    positions,
    previousPositions: positions.slice(),
    velocities: new Float32Array(3 * count),
    onPlatform: new Uint8Array(count),
    jump: { isReady: true, boostSteps: 0 },
  };
  placePlayerAtStart(world);
  return world;
};

const applyGravityAndFriction = ({ velocities, onPlatform }: World, index: number) => {
  const v = 3 * index;
  if (!onPlatform[index]) {
    velocities[v + 1] += gravity * massOf(index);
    return;
  }
  const speed = Math.hypot(velocities[v], velocities[v + 1], velocities[v + 2]);
  const slowdown = speed > restingSpeed ? friction : 0;
  velocities[v] *= slowdown;
  velocities[v + 1] *= slowdown;
  velocities[v + 2] *= slowdown;
};

const isOverPlatform = (x: number, z: number) =>
  Math.abs(x) < platformHalfWidth && Math.abs(z) < platformHalfWidth;

const steerPlayer = ({ velocities }: World, input: PlayerInput) => {
  const v = 3 * player;
  const speedLimit = Math.max(playerMaxSpeed, Math.hypot(velocities[v], velocities[v + 2]));
  const x = velocities[v] + input.x * playerAcceleration;
  const z = velocities[v + 2] + input.z * playerAcceleration;
  const slowdown = Math.min(1, speedLimit / (Math.hypot(x, z) || 1));
  velocities[v] = x * slowdown;
  velocities[v + 2] = z * slowdown;
};

const jumpWithPlayer = ({ velocities, onPlatform, jump }: World, isPressed: boolean) => {
  const vertical = 3 * player + 1;
  if (!isPressed) {
    jump.isReady = true;
    jump.boostSteps = 0;
  } else if (jump.isReady && onPlatform[player]) {
    velocities[vertical] = jumpSpeed;
    jump.isReady = false;
    jump.boostSteps = longestJumpBoost;
  } else if (jump.boostSteps > 0) {
    velocities[vertical] *= jumpBoost;
    jump.boostSteps--;
  }
};

const collideWithPlatform = ({ positions, velocities, onPlatform }: World, index: number) => {
  const p = 3 * index;
  const height = positions[p + 1];
  const touches =
    height <= ballRadius && height > -ballRadius && isOverPlatform(positions[p], positions[p + 2]);
  onPlatform[index] = Number(touches);
  if (!touches) return;

  positions[p + 1] = ballRadius;
  const speed = Math.abs(velocities[p + 1]);
  velocities[p + 1] = speed < restingSpeed ? 0 : speed * floorBounce;
};

const collideBallsWithEachOther = ({ count, positions, velocities }: World) => {
  const touchingDistance = 2 * ballRadius;
  const touchingDistanceSquared = touchingDistance ** 2;

  for (let first = 0; first < count - 1; first++) {
    const a = 3 * first;
    for (let second = first + 1; second < count; second++) {
      const b = 3 * second;
      const dx = positions[a] - positions[b];
      const dy = positions[a + 1] - positions[b + 1];
      const dz = positions[a + 2] - positions[b + 2];
      const distanceSquared = dx * dx + dy * dy + dz * dz;
      if (distanceSquared > touchingDistanceSquared || distanceSquared === 0) continue;

      const distance = Math.sqrt(distanceSquared);
      const nx = dx / distance;
      const ny = dy / distance;
      const nz = dz / distance;

      const overlap = touchingDistance - distance;
      positions[a] += nx * overlap;
      positions[a + 1] += ny * overlap;
      positions[a + 2] += nz * overlap;

      const separatingSpeed =
        (velocities[a] - velocities[b]) * nx +
        (velocities[a + 1] - velocities[b + 1]) * ny +
        (velocities[a + 2] - velocities[b + 2]) * nz;
      if (separatingSpeed >= 0) continue;

      const firstImpulse = separatingSpeed * massOf(second);
      const secondImpulse = separatingSpeed * massOf(first);
      velocities[a] -= nx * firstImpulse;
      velocities[a + 1] -= ny * firstImpulse;
      velocities[a + 2] -= nz * firstImpulse;
      velocities[b] += nx * secondImpulse;
      velocities[b + 1] += ny * secondImpulse;
      velocities[b + 2] += nz * secondImpulse;
    }
  }
};

const removeVanishedBalls = (world: World) => {
  const { positions, previousPositions, velocities, onPlatform } = world;
  for (let ball = world.count - 1; ball > player; ball--) {
    if (positions[3 * ball + 1] > heightWhereBallsVanish) continue;
    const last = world.count - 1;
    for (const values of [positions, previousPositions, velocities]) {
      values.copyWithin(3 * ball, 3 * last, 3 * last + 3);
    }
    onPlatform[ball] = onPlatform[last];
    world.count--;
  }
};

export const step = (world: World, input: PlayerInput, ballsCollide: boolean) => {
  const { positions, previousPositions, velocities } = world;
  previousPositions.set(positions);

  for (let index = 0; index < world.count; index++) {
    applyGravityAndFriction(world, index);
    if (index === player) {
      steerPlayer(world, input);
      jumpWithPlayer(world, input.jump);
    }
    for (let axis = 3 * index; axis < 3 * index + 3; axis++) positions[axis] += velocities[axis];
    collideWithPlatform(world, index);
  }
  if (ballsCollide) collideBallsWithEachOther(world);

  removeVanishedBalls(world);
  if (positions[3 * player + 1] < heightWherePlayerRespawns) placePlayerAtStart(world);
};

export const countPairs = ({ count }: World) => (count * (count - 1)) / 2;

export const countBallsLeft = ({ count, positions }: World) => {
  let left = 0;
  for (let ball = 1; ball < count; ball++) {
    if (positions[3 * ball + 1] > -ballRadius) left++;
  }
  return left;
};

export const positionsBetweenSteps = (
  { count, positions, previousPositions }: World,
  progress: number,
) => {
  const between = new Float32Array(3 * count);
  for (let axis = 0; axis < between.length; axis++) {
    between[axis] =
      previousPositions[axis] + (positions[axis] - previousPositions[axis]) * progress;
  }
  return between;
};
