import {stageHulls} from "./stage";
import {garba} from "./garba";
import { Drive, roadway } from "./driving";
import { roadY } from "./levels";
import {
  Orbit,
  stops,
  cameraMode,
  resolvePlace,
  nearest,
  type CameraMode,
} from "./tour";
import { options } from "./places";
import { visitor } from "./visitor";
import { royalEnfieldBullet } from "./bullet";
import { createBulletAudio } from "./bulletAudio";
import * as T from "three/webgpu";
import { layout } from "./site";
import { renderer } from "./renderer";
import { createWalker, dt } from "./physics";
import { places, saved } from "./places";
import { hud, dev } from "./hud";
import { input } from "./input";
const loading = document.getElementById("loading")!;
let stopped = false;
function fail(reason: unknown) {
  if (stopped) return;
  stopped = true;
  console.error(reason);
  loading.hidden = false;
  loading.innerHTML =
    'Campus couldn’t load.<a>Retry</a>';
  const retry = new URL(location.href);
  retry.searchParams.set("forceWebGL", "1");
  loading.querySelector("a")!.href = retry.href;
}
async function start() {
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-label", "GEC Sheikhpura campus");
  document.body.append(canvas);
  const layoutData = layout();
  const [r, w] = await Promise.all([
    renderer(canvas, () => fail("Graphics device lost")),
    createWalker(layoutData.solids,stageHulls),
  ]);
  if (stopped) return;
  const { camera, scene, gpu } = r;
  r.add(layoutData.core);
  const store = dev ? { place: 0, light: 0 } : saved();
  const orbit = new Orbit();
  let mode: CameraMode =
    options.get("walk") === "1" ? "fps" : cameraMode(options.get("campus"));
  const requested =
    options.get("place") ?? options.get("tour") ?? options.get("from");
  let place =
      requested !== null
        ? resolvePlace(requested)
        : mode === "tour"
          ? 0
          : store.place,
    light = options.get("light") === "2" ? 2 : options.get("light") === "1" ? 1 : 0,
    fly = false,
    acc = 0;
  const persist = () => {
    const url = new URL(location.href);
    for (const key of ["tour", "walk", "from"]) url.searchParams.delete(key);
    url.searchParams.set("campus", mode);
    url.searchParams.set("place", stops[place]!.id);
    url.hash = "";
    history.replaceState(history.state, "", url);
    if (!dev)
      try {
        localStorage.setItem(
          "gec.walk",
          JSON.stringify({ version: 1, place, light }),
        );
      } catch {
        /* Private storage can be disabled. */
      }
  };
  const previous = new T.Vector3(),
    cur = new T.Vector3(),
    eye = new T.Vector3(),
    dir = new T.Vector3();
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const reduced = () => motion.matches;
  const music=garba();
  let stageUp=false;
  const ui = hud(
    jump,
    (id) => {
      light = id;
      music.enable(id===2);
      persist();
      ui.update(place, id);
    },
    switchTo,
    r.quality.preset,
    r.select,
    music,
  );
  const touring = () => mode === "tour" && !fly;
  const { sample, pose, clear } = input(
    canvas,
    ui.el("stick"),
    ui.dialog,
    touring,
    orbit,
  );
  let drive: Drive | undefined;
  let car: ReturnType<typeof import("./sedan").sedan> | undefined;
  let road: ReturnType<typeof roadway> | undefined;
  let request = 0;
  function switchTo(next: CameraMode) {
    if (mode === next && !fly) return;
    if (next !== "tps") leaveCar();
    if (fly) jump(place);
    if (riding && next !== "tps") toggleRide();
    clear();
    mode = next;
    if (touring()) {
      place = nearest(cur.x, cur.y - 0.86, cur.z);
      orbit.frame(place, reduced());
    }
    ui.show(mode);
    ui.update(place, light);
    persist();
  }
  function tourCamera(delta: number) {
    const [x, y, z] = orbit.position(delta, camera.aspect);
    camera.position.set(x, y, z);
    camera.lookAt(orbit.x, orbit.y, orbit.z);
  }
  let smoothBank = 0;
  let lastYaw = pose.yaw;
  let facing = pose.yaw;
  const flyTo = (
    x: number,
    y: number,
    z: number,
    yaw: number,
    pitch: number,
  ) => {
    leaveCar();
    if (riding) toggleRide();
    clear();
    fly = true;
    eye.set(x, y, z);
    pose.yaw = yaw;
    pose.pitch = pitch;
    lastYaw = yaw;
    smoothBank = 0;
    mode = "fps";
    ui.show(mode, true);
    if (dev) ui.el("fly").setAttribute("aria-pressed", "true");
  };
  function jump(id: number) {
    if (!places[id]) return;
    leaveCar();
    const [, x, y, z, tx, tz, pitch] = id===5&&light===2
      ? ["Playground",32,roadY,-43,38,-73,.19] as const
      : places[id];
    place = id;
    if (fly) ui.show(mode);
    fly = false;
    clear();
    acc = 0;
    if (dev) ui.el("fly").setAttribute("aria-pressed", "false");
    w.warp(x, y, z);
    w.copyPosition(cur);
    previous.copy(cur);
    pose.yaw = Math.atan2(x - tx, z - tz);
    pose.pitch = pitch;
    facing = lastYaw = pose.yaw;
    smoothBank = 0;
    eye.copy(cur);
    eye.y += 0.79;
    orbit.frame(id, reduced());
    ui.update(id, light);
    persist();
  }
  jump(place);
  ui.show(mode);
  let avatarState: ReturnType<typeof visitor> | undefined;
  const ensureAvatar = () => {
    if (!avatarState) {
      avatarState = visitor();
      avatarState.root.visible = false;
      scene.add(avatarState.root);
    }
    return avatarState;
  };
  let bulletState: ReturnType<typeof royalEnfieldBullet> | undefined;
  const ensureBullet = () => {
    if (!bulletState) {
      bulletState = royalEnfieldBullet();
      bulletState.root.visible = false;
      scene.add(bulletState.root);
    }
    return bulletState;
  };
  let bulletAudio: ReturnType<typeof createBulletAudio> | undefined;
  const ensureBulletAudio = () => {
    if (!bulletAudio) bulletAudio = createBulletAudio();
    return bulletAudio;
  };
  const headlamp = new T.SpotLight(0xffdfb0, 0, 28, Math.PI / 5.2, 0.58, 1.4);
  headlamp.position.set(0, 0.92, -0.72);
  headlamp.target.position.set(0, 0.08, -11);
  headlamp.castShadow = false;
  headlamp.visible = true;
  scene.add(headlamp, headlamp.target);
  let riding = false;
  let shiftHeld = false;
  let gediMult = 1.35;
  let distance = 0;
  const rideButton = ui.el("bullet") as HTMLButtonElement;
  function toggleRide() {
    if (fly || touring() || ui.dialog.open || rideButton.disabled) return;
    leaveCar();
    if (!riding) {
      try {
        ensureBullet();
      } catch (error) {
        console.error(error);
        rideButton.disabled = true;
        ui.say("Bullet unavailable");
        return;
      }
      if (mode !== "tps") switchTo("tps");
    }
    riding = !riding;
    ui.say(riding ? "Riding Bullet" : "Walking");
    rideButton.setAttribute("aria-pressed", String(riding));
    try {
      if (riding) ensureBulletAudio().setEnabled(true);
      else bulletAudio?.setEnabled(false);
    } catch (error) {
      console.warn("Bullet audio unavailable", error);
    }
  }
  rideButton.onclick = toggleRide;
  const carButton = ui.el("sedan") as HTMLButtonElement;
  function leaveCar() {
    request++;
    if (!drive) return;
    pose.yaw = drive.yaw;
    drive = undefined;
    w.warp(cur.x, roadY, cur.z);
    w.copyPosition(cur);
    previous.copy(cur);
    carButton.setAttribute("aria-pressed", "false");
    if (car) car.root.visible = false;
    clear();
    ui.say("Walking");
  }
  async function toggleCar() {
    if (fly || touring() || ui.dialog.open) return;
    if (drive) return leaveCar();
    const ticket = ++request;
    try {
      const { sedan } = await import("./sedan");
      if (stopped || ticket !== request || ui.dialog.open) return;
      if(!road){
        const streets=roadway(layoutData.solids),stage=roadway(stageHulls);
        road=(x,z,yaw)=>streets(x,z,yaw)&&(light!==2||stage(x,z,yaw));
      }
      if (Math.abs(cur.y - roadY - .86) > .18 || !road(cur.x, cur.z, pose.yaw)) {
        ui.say("Move to an open road");
        return;
      }
      if (!car) {
        car = sedan(r.lowMem);
        car.root.visible = false;
        scene.add(car.root);
      }
      if (riding) toggleRide();
      if (mode !== "tps") switchTo("tps");
      drive = new Drive(pose.yaw, road);
      pose.pitch = .08;
      carButton.setAttribute("aria-pressed", "true");
      ui.say("Driving sedan");
    } catch (error) {
      console.error(error);
      ui.say("Sedan unavailable");
    }
  }
  carButton.onclick = () => void toggleCar();
  addEventListener("keydown", (e) => {
    if (e.code === "ShiftLeft" || e.code === "ShiftRight") {
      shiftHeld = true;
      return;
    }
    if (ui.dialog.open || e.ctrlKey || e.altKey || e.metaKey || e.repeat) return;
    if (e.code === "KeyB") toggleRide();
    if (e.code === "KeyC") void toggleCar();
  });
  addEventListener("keyup", (e) => {
    if (e.code === "ShiftLeft" || e.code === "ShiftRight") shiftHeld = false;
  });
  addEventListener("blur", () => {
    shiftHeld = false;
    if (drive) drive.speed = 0;
    smoothBank = 0;
    lastYaw = pose.yaw;
  });
  let last = 0,
    frames = 0,
    lateFrames = 0,
    fps = 0,
    startTime = 0,
    loaded = false,
    updateHeritage: ((delta: number) => void) | undefined,
    lastShadowVis = false,
    lastShadowX = NaN,
    lastShadowY = NaN,
    lastShadowZ = NaN,
    lastShadowYaw = NaN,
    lastShadowTime = -150,
    rafId = 0,
    running = false;
  let disposed = false;
  const cleanup = () => {
    if (disposed) return;
    disposed = true;
    stopped = true;
    running = false;
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    car?.dispose();
    music.dispose();
    bulletAudio?.dispose();
    w.dispose();
    r.dispose();
  };
  addEventListener("pagehide", cleanup, { once: true });
  addEventListener("beforeunload", cleanup, { once: true });
  const stats = () => ({
    musicPlaying: music.playing,
    backend: r.high ? "WebGPU" : "WebGL2",
    fps,
    lowMemory: r.lowMem,
    pixelRatio: gpu.getPixelRatio(),
    quality: r.quality.preset,
    detail: r.quality.detail,
    riding,
    driving: !!drive,
    speed: drive?.speed ?? 0,
    draws: gpu.info.render.drawCalls,
    triangles: gpu.info.render.triangles,
    textures: gpu.info.memory.textures,
    geometries: gpu.info.memory.geometries,
    hulls: layoutData.solids.length,
    loaded,
    place,
    light,
    fly,
    mode,
    chase: mode === "tps",
    player: cur.toArray(),
    ...pose,
    x: camera.position.x,
    y: camera.position.y,
    z: camera.position.z,
  });
  if (dev) {
    Object.assign(window, {
      __ENGINE_DEBUG__: {
        getStats: stats,
        switchTo,
        jump,
        flyTo,
        setLight: (id: number) => {
          if ([0, 1, 2].includes(id)) {
            light = id;
            ui.update(place, id);
          }
        },
      },
    });
    ui.el("fly").onclick = () =>
      fly ? jump(place) : flyTo(eye.x, eye.y, eye.z, pose.yaw, pose.pitch);
    ui.el("copy").onclick = () =>
      void navigator.clipboard.writeText(JSON.stringify(stats()));
    let wire: T.LineSegments | undefined;
    ui.el("wire").onclick = () => {
      if (wire) {
        wire.removeFromParent();
        wire.geometry.dispose();
        if (!Array.isArray(wire.material)) wire.material.dispose();
        wire = undefined;
        return;
      }
      const data = w.scene.debugRender(),
        g = new T.BufferGeometry();
      g.setAttribute("position", new T.BufferAttribute(data.vertices, 3));
      wire = new T.LineSegments(
        g,
        new T.LineBasicMaterial({ color: 0x00ffab }),
      );
      scene.add(wire);
    };
    addEventListener("keydown", (e) => {
      if (e.code === "F3") {
        e.preventDefault();
        const p = document.querySelector("aside")!;
        p.hidden = !p.hidden;
      }
    });
  }
  function frame(now: number) {
    rafId = 0;
    if (stopped || !running) return;
    try {
      const elapsed = Math.min(0.1, Math.max(0, (now - last) / 1000));
      last = now;
      if(stageUp!==(light===2)){
        stageUp=light===2;
        if(stageUp&&!fly&&!touring()&&!roadway(stageHulls)(cur.x,cur.z,pose.yaw)){
          // A mode change must not materialize the stage through the player.
          jump(5);
        }
        w.setStage(stageUp);
      }
      const v = sample(elapsed);

      const sprinting = shiftHeld && !ui.dialog.open;
      const targetGediMult = riding
        ? sprinting
          ? 5.2
          : 3.8
        : sprinting
          ? 1.85
          : 1.35;
      const speedRate = riding ? 8 : 10;
      gediMult +=
        (targetGediMult - gediMult) * (1 - Math.exp(-elapsed * speedRate));
      if (fly) {
        const flySpeed = sprinting ? 6.5 : 4;
        eye.x += v.x * elapsed * flySpeed;
        eye.z += v.z * elapsed * flySpeed;
        eye.y += v.y * elapsed * flySpeed;
      } else if (!touring()) {
        acc = Math.min(acc + elapsed, 4 * dt);
        while (acc >= dt) {
          previous.copy(cur);
          if (drive) {
            if (ui.dialog.open) drive.speed = 0;
            drive.step(cur.x, cur.z, v.throttle, v.turn, sprinting, dt);
            cur.x -= Math.sin(drive.yaw) * drive.speed * dt;
            cur.z -= Math.cos(drive.yaw) * drive.speed * dt;
            cur.y = roadY + .86;
            const angle = drive.yaw - pose.yaw;
            pose.yaw += Math.atan2(Math.sin(angle), Math.cos(angle)) *
              (1 - Math.exp(-Math.min(5, Math.abs(drive.speed)) * dt));
          } else {
            w.step(v.x * gediMult, v.z * gediMult);
            w.copyPosition(cur);
          }
          distance += Math.hypot(cur.x - previous.x, cur.z - previous.z);
          acc -= dt;
        }
        eye.lerpVectors(previous, cur, acc / dt);
        eye.y += 0.79;
        if (cur.y < -4) jump(0);
      }
      const rawTurn = pose.yaw - lastYaw;
      const wrappedTurn = Math.atan2(Math.sin(rawTurn), Math.cos(rawTurn));
      const turnRate = elapsed > 0.001 ? wrappedTurn / elapsed : 0;
      lastYaw = pose.yaw;
      const moveSpeed = drive ? Math.abs(drive.speed) : Math.hypot(v.x, v.z) * gediMult;
      const motionScale = reduced() ? 0 : 1;
      bulletAudio?.tick(riding ? moveSpeed : 0);
      // Smooth speed-based FOV kick for Bullet gedi and on-foot sprint
      const targetFov = riding || drive
        ? 62 + Math.min(11, moveSpeed * 0.52) * motionScale
        : (camera.aspect < 1 && mode === "tps" ? 70 : 62) +
          (sprinting && moveSpeed > 0.1
            ? Math.min(3, (moveSpeed - 1.35) * 4.5) * motionScale
            : 0);
      const fovRate = riding ? 5.5 : 7;
      if (Math.abs(camera.fov - targetFov) > 0.05) {
        camera.fov +=
          (targetFov - camera.fov) * (1 - Math.exp(-elapsed * fovRate));
        camera.updateProjectionMatrix();
      }
      const cruiseNorm = riding ? Math.min(1, moveSpeed / 5.2) : 0;
      const targetBank =
        riding && mode === "tps" && !fly
          ? Math.max(
              -0.06,
              Math.min(
                0.06,
                -turnRate * 0.026 * (0.35 + 0.65 * cruiseNorm) * motionScale,
              ),
            )
          : 0;
      const bankRate = riding ? 9 : 12;
      smoothBank +=
        (targetBank - smoothBank) * (1 - Math.exp(-elapsed * bankRate));
      if (Math.abs(smoothBank) < 0.0002 && targetBank === 0) smoothBank = 0;
      camera.position.copy(eye);
      camera.rotation.set(pose.pitch, pose.yaw, 0, "YXZ");
      if (avatarState) avatarState.root.visible = false;
      if (bulletState) bulletState.root.visible = false;
      headlamp.intensity = 0;
      if (touring()) tourCamera(elapsed);
      if (drive && car) {
        car.root.position.set(eye.x, roadY, eye.z);
        car.update(drive, light, motionScale);
        camera.rotation.x = Math.max(-1.1, Math.min(.16, pose.pitch - .39));
        camera.getWorldDirection(dir).negate();
        const arm = w.cameraDistance(eye, dir, elapsed, 6.6);
        camera.position.addScaledVector(dir, arm);
        car.root.visible = arm > 2.55;
        if (light > 0) {
          const x = -Math.sin(drive.yaw), z = -Math.cos(drive.yaw);
          headlamp.position.set(eye.x + 2.4*x, roadY + .72, eye.z + 2.4*z);
          headlamp.target.position.set(eye.x + 16*x, roadY, eye.z + 16*z);
          headlamp.intensity = 75;
        }
      } else if (mode === "tps" && !fly) {
        const { root: avatar, animate } = ensureAvatar();
        // Pull back enough to frame the rear wheel and keep the contact patch visible.
        camera.rotation.x = riding
          ? Math.min(0.65, pose.pitch - 0.265)
          : Math.min(0.95, pose.pitch - 0.25);
        camera.rotation.z = smoothBank;
        camera.getWorldDirection(dir).negate();
        const arm = w.cameraDistance(eye, dir, loading.hidden ? elapsed : 1, riding ? 3.95 : camera.aspect < 1 ? 4.8 : 3.5);
        camera.position.addScaledVector(dir, arm);
        if (riding) camera.position.y -= 0.18;
        avatar.visible = arm > 0.75;
        avatar.position.copy(eye);
        avatar.position.y -= 1.65;
        if (moveSpeed > .05) {
          const angle = pose.yaw - facing;
          facing += Math.atan2(Math.sin(angle),Math.cos(angle)) *
            (motionScale ? 1 - Math.exp(-14*elapsed) : 1);
        }
        avatar.rotation.set(0,facing,0,"YXZ");
        if (riding) {
          const bullet = ensureBullet();
          bullet.root.visible = arm > 0.75;
          bullet.root.position.set(eye.x, eye.y - 1.65, eye.z);
          bullet.root.rotation.y = facing;
          avatar.rotation.z = bullet.update(distance, moveSpeed, turnRate * motionScale, elapsed);
        }
        const headlampOn = riding && mode === "tps" && light > 0 && arm > 0.75;
        if (headlampOn) {
          const roadBobY =
            Math.sin(distance * 5.2) *
            (0.008 + 0.014 * cruiseNorm) *
            motionScale;
          const targetBobY =
            Math.sin(distance * 5.2 - 0.5) *
            (0.04 + 0.1 * cruiseNorm) *
            motionScale;
          const targetSwayX =
            Math.sin(distance * 2.6) * 0.05 * cruiseNorm * motionScale;
          const idlePulse =
            Math.sin(now * 0.018) * 0.004 * (1 - cruiseNorm) * motionScale;
          const rootX = eye.x,
            rootY = eye.y - 1.65,
            rootZ = eye.z;
          const cosYaw = Math.cos(facing),
            sinYaw = Math.sin(facing);
          const localX = 0,
            localY = 0.92 + roadBobY + idlePulse,
            localZ = -0.72;
          headlamp.position.set(
            rootX + localX * cosYaw + localZ * sinYaw,
            rootY + localY,
            rootZ - localX * sinYaw + localZ * cosYaw,
          );
          const targetX = targetSwayX - smoothBank * 1.4,
            targetY = 0.08 + targetBobY,
            targetZ = -11;
          headlamp.target.position.set(
            rootX + targetX * cosYaw + targetZ * sinYaw,
            rootY + targetY,
            rootZ - targetX * sinYaw + targetZ * cosYaw,
          );
          headlamp.target.updateMatrixWorld();
          headlamp.intensity =
            (light === 2 ? 52 : 28) *
            (1 +
              (Math.sin(distance * 5.2) * 0.018 + idlePulse * 2) * motionScale);
        }
        animate(distance, moveSpeed, riding, motionScale);
      } else w.arm = 0;
      if ((r.rich || (r.quality.beautiful && !r.lowMem)) && r.quality.preset !== "Performance") {
        const av = drive ? car?.root : avatarState?.root;
        const shadowVis = !!av?.visible;
        const sx = av?.position.x ?? 0,
          sy = av?.position.y ?? 0,
          sz = av?.position.z ?? 0,
          syaw = av?.rotation.y ?? 0;
        const shadowMoved =
          shadowVis &&
          (Math.hypot(sx - lastShadowX, sy - lastShadowY, sz - lastShadowZ) >
            0.12 ||
            Math.abs(
              Math.atan2(
                Math.sin(syaw - lastShadowYaw),
                Math.cos(syaw - lastShadowYaw),
              ),
            ) > 0.18);
        if (
          shadowVis !== lastShadowVis ||
          (shadowVis && shadowMoved && now - lastShadowTime >= 150)
        ) {
          r.sun.shadow.needsUpdate = true;
          lastShadowTime = now;
          lastShadowVis = shadowVis;
          lastShadowX = sx;
          lastShadowY = sy;
          lastShadowZ = sz;
          lastShadowYaw = syaw;
        }
      }
      updateHeritage?.(elapsed);
      music.update(light===2,camera.position.x,camera.position.z);
      r.light(light, elapsed);
      r.draw();
      if (!frames && !loading.hidden) loading.hidden = true;
      frames++;
      if (elapsed > .04) lateFrames++;
      if (now - startTime > 500) {
        fps = Math.round((frames * 1000) / (now - startTime));
        if (loaded && !ui.dialog.open) r.adapt(fps, lateFrames / frames);
        lateFrames = 0;
        startTime = now;
        frames = 0;
        if (dev) {
          const s = stats();
          document.querySelector("pre")!.textContent =
            s.backend +
            " · " +
            fps +
            " FPS · " +
            s.draws +
            " draws\n" +
            s.triangles +
            " tris · " +
            s.textures +
            " textures\n" +
            camera.position
              .toArray()
              .map((n) => n.toFixed(2))
              .join(", ") +
            "\n" +
            (fly ? "Fly Q/E" : "Collision on") +
            " · " +
            pose.yaw.toFixed(2) +
            " / " +
            pose.pitch.toFixed(2);
        }
        if (!fly && !touring())
          ui.update(nearest(eye.x, eye.y - 1.65, eye.z), light);
      }
      if (running && !stopped && !document.hidden)
        rafId = requestAnimationFrame(frame);
      else running = false;
    } catch (e) {
      running = false;
      fail(e);
    }
  }
  document.addEventListener("visibilitychange", () => {
    last = startTime = performance.now();
    frames = lateFrames = 0;
    if (drive) drive.speed = 0;
    acc = 0;
    shiftHeld = false;
    smoothBank = 0;
    lastYaw = pose.yaw;
    clear();
    if (document.hidden) {
      running = false;
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    } else if (!stopped && !running) {
      running = true;
      last = performance.now();
      acc = 0;
      rafId = requestAnimationFrame(frame);
    }
  });
  last = startTime = performance.now();
  if (!document.hidden) {
    running = true;
    frame(last);
    if (stopped) return;
  }
  const next = () =>
    new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
  if (r.lowMem) await next();
  await next();
  if (stopped) return;
  r.add(layoutData.outer);
  await next();
  if (stopped) return;
  r.add(layoutData.trees);
  await new Promise<void>((resolve) => setTimeout(resolve, 150));
  if (stopped) return;
  const { heritage } = await import("./heritage");
  if (stopped) return;
  const heritageResult: unknown = heritage(scene);
  if (typeof heritageResult === "function")
    updateHeritage = heritageResult as (delta: number) => void;
  r.sun.shadow.needsUpdate = true;
  loaded = true;
  if (r.lowMem) return;
  r.prewarmEnvs();
  try {
    void gpu.compileAsync(scene, camera)?.catch(() => {});
  } catch {
    // Non-blocking warm-compile; ignore backend failures.
  }
}
void start().catch(fail);
