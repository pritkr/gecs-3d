export function input(
  canvas: HTMLCanvasElement,
  stick: HTMLElement,
  dialog: HTMLDialogElement,
  touring: () => boolean,
  orbit: import("./tour").Orbit,
) {
  const keys = new Set<string>();
  const moving =
    /^(Key[WASDIJKLQE]|Shift(Left|Right)|Arrow(Up|Down|Left|Right))$/;
  const pose = { yaw: 0, pitch: 0 };
  let moveId = -1,
    lookId = -1,
    lx = 0,
    ly = 0,
    ox = 0,
    oy = 0,
    mx = 0,
    my = 0;
  const turn = (x: number, y: number) => {
    pose.yaw -= x;
    pose.pitch = Math.max(-1.49, Math.min(1.49, pose.pitch - y));
  };
  const points = new Map<number, { x: number; y: number }>();
  canvas.onwheel = (e) => {
    if (touring() && !dialog.open) {
      e.preventDefault();
      orbit.zoom(e.deltaY * (e.deltaMode ? 16 : 1));
    }
  };
  const thumb = stick.firstElementChild as HTMLElement;
  let travel = 34;
  function park() {
    stick.classList.remove("moving");
    stick.style.left = stick.style.top = thumb.style.transform = "";
  }
  function clear() {
    points.clear();
    keys.clear();
    moveId = lookId = -1;
    mx = my = 0;
    park();
  }
  addEventListener("blur", clear);
  document.addEventListener("visibilitychange", clear);
  dialog.addEventListener("close", clear);
  addEventListener("keydown", (e) => {
    if (dialog.open || e.ctrlKey || e.altKey || e.metaKey) return;
    if (touring()) return;
    if (moving.test(e.code)) {
      e.preventDefault();
      keys.add(e.code);
    }
  });
  addEventListener("keyup", (e) => keys.delete(e.code));
  canvas.onpointerdown = (e) => {
    if (dialog.open) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    const { pointerId: id, clientX: x, clientY: y } = e;
    try {
      canvas.setPointerCapture(id);
    } catch {
      /* Pointer may no longer be active. */
    }
    if (touring()) {
      points.set(id, { x, y });
      return;
    }
    if (e.pointerType === "touch" && x < innerWidth / 2) {
      if (moveId === -1) {
        ox = x;
        oy = y;
        moveId = id;
        const radius = stick.offsetWidth / 2;
        travel = radius === 48 ? 28 : 34;
        stick.classList.add("moving");
        stick.style.left = x - radius + "px";
        stick.style.top = y - radius + "px";
      }
      return;
    }
    if (lookId === -1) {
      lookId = id;
      lx = x;
      ly = y;
    }
  };
  canvas.onpointermove = (e) => {
    if (touring()) {
      const p = points.get(e.pointerId);
      if (!p || dialog.open) return;
      let other: { x: number; y: number } | undefined;
      if (points.size > 1) {
        const preferred =
          e.pointerId === moveId
            ? points.get(lookId)
            : e.pointerId === lookId
              ? points.get(moveId)
              : undefined;
        if (preferred && preferred !== p) other = preferred;
        else {
          let best = Infinity;
          for (const [id, v] of points) {
            if (id === e.pointerId) continue;
            const dist = Math.hypot(p.x - v.x, p.y - v.y);
            if (dist < best) {
              best = dist;
              other = v;
            }
          }
        }
      }
      if (other) {
        const d = Math.hypot(p.x - other.x, p.y - other.y);
        const next = Math.hypot(e.clientX - other.x, e.clientY - other.y);
        if (d > 1 && next > 1) orbit.zoom(Math.log(d / next) * 1000);
      } else orbit.drag(e.clientX - p.x, e.clientY - p.y);
      p.x = e.clientX;
      p.y = e.clientY;
      return;
    }
    if (e.pointerId === moveId) {
      const x = e.clientX - ox,
        y = e.clientY - oy,
        n = Math.max(travel, Math.hypot(x, y));
      mx = x / n;
      my = y / n;
      thumb.style.transform = `translate(${mx * travel}px,${my * travel}px)`;
    } else if (e.pointerId === lookId) {
      turn((e.clientX - lx) * 0.004, (e.clientY - ly) * 0.004);
      lx = e.clientX;
      ly = e.clientY;
    }
  };
  const release = (e: PointerEvent) => {
    points.delete(e.pointerId);
    if (e.pointerId === moveId) {
      mx = my = 0;
      moveId = -1;
      park();
    }
    if (e.pointerId === lookId) lookId = -1;
  };
  canvas.onpointerup = release;
  canvas.onpointercancel = release;
  canvas.onlostpointercapture = release;
  const pressed = (...ids: string[]) => Number(ids.some((id) => keys.has(id)));
  function sample(dt: number) {
    if (dialog.open || document.hidden) {
      clear();
      return { x: 0, z: 0, y: 0, throttle: 0, turn: 0 };
    }
    if (touring()) return { x: 0, y: 0, z: 0, throttle: 0, turn: 0 };
    const pad = navigator.getGamepads?.()[0];
    const axis = (i: number) => {
      const v = pad?.axes[i] ?? 0;
      return Math.abs(v) > 0.14 ? v : 0;
    };
    turn(
      (pressed("KeyL") - pressed("KeyJ") + axis(2)) * dt * 1.8,
      (pressed("KeyK") - pressed("KeyI") + axis(3)) * dt * 1.55,
    );
    const x =
      mx +
      axis(0) +
      pressed("KeyD", "ArrowRight") -
      pressed("KeyA", "ArrowLeft");
    const z =
      my + axis(1) + pressed("KeyS", "ArrowDown") - pressed("KeyW", "ArrowUp");
    const speed =
      (pressed("ShiftLeft", "ShiftRight") || pad?.buttons[0]?.pressed
        ? 10.5
        : 5.8) / Math.max(1, Math.hypot(x, z));
    const s = Math.sin(pose.yaw),
      c = Math.cos(pose.yaw);
    return {
      throttle: Math.max(-1, Math.min(1, -z)),
      turn: Math.max(-1, Math.min(1, x)),
      x: (x * c + z * s) * speed,
      z: (z * c - x * s) * speed,
      y: (pressed("KeyE") - pressed("KeyQ")) * speed,
    };
  }
  return { sample, pose, clear };
}
