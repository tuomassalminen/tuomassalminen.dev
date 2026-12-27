import { vec3 } from 'gl-matrix';
import { Camera } from './camera';
import { listenToControls } from './controls';
import type { Frame, Request } from './messages';
import { createRenderer, type Colors } from './renderer';

const sharpestPixelRatio = 2;

export interface Settings {
  ballCount: number;
  ballsCollide: boolean;
}

interface Options {
  canvas: HTMLCanvasElement;
  gl: WebGL2RenderingContext;
  touchButtons: Iterable<HTMLElement>;
  readSettings: () => Settings;
  onFrame: (frame: Frame) => void;
}

const readColors = (canvas: HTMLCanvasElement): Colors => {
  const themeColor = (variable: string) => {
    canvas.style.color = `var(${variable})`;
    const [red, green, blue] = getComputedStyle(canvas)
      .color.match(/[\d.]+/g)!
      .map(Number);
    return [red / 255, green / 255, blue / 255] as [number, number, number];
  };
  return {
    background: themeColor('--bg'),
    line: themeColor('--line'),
    ball: themeColor('--ball'),
    player: themeColor('--accent'),
  };
};

export const createGame = ({ canvas, gl, touchButtons, readSettings, onFrame }: Options) => {
  const worker = new Worker(new URL('./physics-worker.ts', import.meta.url), { type: 'module' });
  const send = (request: Request) => {
    unansweredRequests++;
    worker.postMessage(request);
  };
  const renderer = createRenderer(gl);
  const camera = new Camera();

  let unansweredRequests = 0;
  let positions = new Float32Array(3);
  let colors = readColors(canvas);
  let playing = false;
  let lastRequestAt = 0;
  let drawIsScheduled = false;

  const draw = () => {
    const player = vec3.fromValues(positions[0], Math.max(positions[1], 0), positions[2]);
    const aspectRatio = canvas.width / canvas.height;
    renderer.draw(positions, camera.viewProjection(player, aspectRatio), colors);
  };

  const requestNextFrame = (now: number) => {
    if (unansweredRequests > 0) return;
    const { right, forward, jump } = controls.read();
    send({
      type: 'advance',
      milliseconds: now - lastRequestAt,
      input: { ...camera.directionOnGround(right, forward), jump },
      ballsCollide: readSettings().ballsCollide,
    });
    lastRequestAt = now;
  };

  const drawOnNextFrame = () => {
    if (drawIsScheduled) return;
    drawIsScheduled = true;
    requestAnimationFrame((now) => {
      drawIsScheduled = false;
      draw();
      if (!playing) return;
      requestNextFrame(now);
      drawOnNextFrame();
    });
  };

  const controls = listenToControls(canvas, touchButtons, (horizontalPixels, verticalPixels) => {
    camera.turn(horizontalPixels, verticalPixels);
    drawOnNextFrame();
  });

  worker.addEventListener('message', ({ data }: MessageEvent<Frame>) => {
    unansweredRequests--;
    positions = data.positions;
    onFrame(data);
    drawOnNextFrame();
  });

  new ResizeObserver(() => {
    const pixelRatio = Math.min(devicePixelRatio, sharpestPixelRatio);
    canvas.width = Math.max(1, Math.round(canvas.clientWidth * pixelRatio));
    canvas.height = Math.max(1, Math.round(canvas.clientHeight * pixelRatio));
    draw();
  }).observe(canvas);

  const followTheme = () => {
    colors = readColors(canvas);
    drawOnNextFrame();
  };
  new MutationObserver(followTheme).observe(document.documentElement, {
    attributeFilter: ['data-theme'],
  });
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', followTheme);

  const restart = () => send({ type: 'restart', ballCount: readSettings().ballCount });
  restart();

  return {
    restart,
    setPlaying(value: boolean) {
      playing = value;
      lastRequestAt = performance.now();
      if (playing) drawOnNextFrame();
    },
  };
};
