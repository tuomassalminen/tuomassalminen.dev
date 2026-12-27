const actions = ['forward', 'backward', 'left', 'right', 'jump'] as const;
type Action = (typeof actions)[number];

const actionsByKey: Partial<Record<string, Action>> = {
  KeyW: 'forward',
  ArrowUp: 'forward',
  KeyS: 'backward',
  ArrowDown: 'backward',
  KeyA: 'left',
  ArrowLeft: 'left',
  KeyD: 'right',
  ArrowRight: 'right',
  Space: 'jump',
};

const isAction = (name: string | undefined): name is Action =>
  actions.some((action) => action === name);

export const listenToControls = (
  canvas: HTMLCanvasElement,
  touchButtons: Iterable<HTMLElement>,
  onTurn: (horizontalPixels: number, verticalPixels: number) => void,
) => {
  const held = new Set<Action>();
  const pressedSinceLastRead = new Set<Action>();

  const press = (action: Action) => {
    held.add(action);
    pressedSinceLastRead.add(action);
  };

  canvas.addEventListener('keydown', (event) => {
    const action = actionsByKey[event.code];
    if (!action || event.ctrlKey || event.metaKey || event.altKey) return;
    event.preventDefault();
    press(action);
  });
  canvas.addEventListener('keyup', (event) => {
    const action = actionsByKey[event.code];
    if (action) held.delete(action);
  });
  canvas.addEventListener('blur', () => held.clear());

  for (const button of touchButtons) {
    const { action } = button.dataset;
    if (!isAction(action)) continue;
    button.addEventListener('pointerdown', () => press(action));
    for (const release of ['pointerup', 'pointercancel', 'pointerleave']) {
      button.addEventListener(release, () => held.delete(action));
    }
    const keepFocusOnCanvas = (event: Event) => event.preventDefault();
    button.addEventListener('mousedown', keepFocusOnCanvas);
    button.addEventListener('contextmenu', (event) => event.preventDefault());
  }

  let dragged = { x: 0, y: 0 };
  canvas.addEventListener('pointerdown', ({ pointerId, clientX, clientY }) => {
    canvas.setPointerCapture(pointerId);
    dragged = { x: clientX, y: clientY };
  });
  canvas.addEventListener('pointermove', ({ pointerId, clientX, clientY }) => {
    if (!canvas.hasPointerCapture(pointerId)) return;
    onTurn(clientX - dragged.x, clientY - dragged.y);
    dragged = { x: clientX, y: clientY };
  });

  return {
    read() {
      const active = new Set([...held, ...pressedSinceLastRead]);
      pressedSinceLastRead.clear();
      return {
        right: Number(active.has('right')) - Number(active.has('left')),
        forward: Number(active.has('forward')) - Number(active.has('backward')),
        jump: active.has('jump'),
      };
    },
  };
};
