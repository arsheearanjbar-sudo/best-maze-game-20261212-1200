// input.js — keyboard and mouse. WASD/arrows steer (last pressed wins, which
// is what makes buffered turns feel right), Shift sprints, Space asks the
// compass, P pauses, M mutes, and a mouse click drops or lifts a chalk mark.

const KEY_DIRS = {
  KeyW: "n", ArrowUp: "n",
  KeyD: "e", ArrowRight: "e",
  KeyS: "s", ArrowDown: "s",
  KeyA: "w", ArrowLeft: "w",
};

export function createInput(canvas, handlers) {
  const input = {
    held: [], // direction names, most recent last
    sprint: false,
    mouse: { x: 0, y: 0, inside: false },
    get dir() {
      return this.held.length ? this.held[this.held.length - 1] : null;
    },
  };

  window.addEventListener("keydown", (event) => {
    if (event.repeat) {
      if (KEY_DIRS[event.code] || event.code === "Space") event.preventDefault();
      return;
    }
    const dir = KEY_DIRS[event.code];
    if (dir) {
      event.preventDefault();
      input.held = input.held.filter((d) => d !== dir);
      input.held.push(dir);
      handlers.onAnyKey?.();
      return;
    }
    if (event.code === "ShiftLeft" || event.code === "ShiftRight") input.sprint = true;
    if (event.code === "Space") {
      event.preventDefault();
      handlers.onCompass?.();
    }
    if (event.code === "KeyP" || event.code === "Escape") handlers.onPause?.();
    if (event.code === "KeyM") handlers.onMute?.();
    if (event.code === "Enter") handlers.onConfirm?.();
    if (event.code.startsWith("Digit")) handlers.onDigit?.(Number(event.code.slice(5)));
    handlers.onAnyKey?.();
  });

  window.addEventListener("keyup", (event) => {
    const dir = KEY_DIRS[event.code];
    if (dir) input.held = input.held.filter((d) => d !== dir);
    if (event.code === "ShiftLeft" || event.code === "ShiftRight") input.sprint = false;
  });

  const toCanvas = (event) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  canvas.addEventListener("mousemove", (event) => {
    const p = toCanvas(event);
    input.mouse.x = p.x;
    input.mouse.y = p.y;
    input.mouse.inside = true;
  });
  canvas.addEventListener("mouseleave", () => {
    input.mouse.inside = false;
  });
  canvas.addEventListener("mousedown", (event) => {
    const p = toCanvas(event);
    handlers.onClick?.(p.x, p.y, event.button);
  });
  canvas.addEventListener("contextmenu", (event) => event.preventDefault());

  return input;
}
