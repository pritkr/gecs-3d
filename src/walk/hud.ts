import { presets, type Preset } from "./quality";
import { cameras, stops, type CameraMode } from "./tour";
import "./walk.css";
import { places, options } from "./places";
const icon = (path: string) =>
  '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' +
  path +
  '"/></svg>';
export const dev = options.get("dev") === "1";
const pin = icon(
  "M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1116 0 M15 10a3 3 0 11-6 0 3 3 0 016 0",
);
const sun = icon(
  "M17 12a5 5 0 11-10 0 5 5 0 0110 0M12 1v2m0 18v2M1 12h2m18 0h2M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2",
);
const full = icon("M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6");
const down = icon("M6 9l6 6 6-6");
const modes = ["Daylight", "Golden hour", "Dandiya night"];
const labels = ["Tour", "First person", "Third person"];
export function hud(
  move: (i: number) => void,
  light: (i: number) => void,
  switchTo: (m: CameraMode) => void,
  selected: Preset,
  select: (value: Preset) => void,
  music: {readonly muted:boolean; toggle():void},
) {
  const root = document.createElement("main");
  root.innerHTML = `<header><a id="return">← Portfolio</a><button id="place" aria-haspopup="dialog">${pin}<span></span>${down}</button>
 <div id="views" role="group" aria-label="Camera">${cameras.map((m, i) => '<button id="' + m + '" aria-label="' + labels[i] + '"><span>' + labels[i] + "</span><b>" + m.toUpperCase() + "</b></button>").join("")}</div>
 <button id="light" aria-haspopup="dialog">${sun}<span></span></button><button id="quality" aria-haspopup="dialog">${icon("M3 6h6m4 0h8M3 12h12m4 0h2M3 18h3m4 0h11M9 4v4m10 2v4M6 16v4")}</button><button id="help" aria-label="Controls">?</button><button id="full" aria-label="Fullscreen">${full}</button><button id="more" aria-label="More controls" aria-haspopup="dialog">•••</button></header>
 <section id="guide"><div><h1></h1><p></p></div><button id="prev" aria-label="Previous landmark">←</button><button id="next" aria-label="Next landmark">→</button></section>
 <div id="drive" hidden><div id="stick" aria-hidden="true"><i></i></div>
 <button id="bullet" aria-pressed="false">${icon("M9 16a4 4 0 1 1-8 0 4 4 0 0 1 8 0m14 0a4 4 0 1 1-8 0 4 4 0 0 1 8 0M5 16l5-7h6l-5 7H5m14 0L15 5h-3M5 9h5")}Bullet</button>
 <button id="sedan" aria-pressed="false">${icon("M3 11l2-5h14l2 5v7H3zM3 11h18M6 14h2m8 0h2M5 18v2m14-2v2")}Sedan</button></div><div id="hint-bullet" aria-hidden="true"><span><kbd>B</kbd> Bullet</span><span><kbd>C</kbd> Sedan</span><span><kbd>Shift</kbd> Turbo</span></div><output aria-live="polite"></output>
 <dialog aria-labelledby="title"></dialog>${dev ? '<aside><pre></pre><button id="fly">Fly</button><button id="copy">Copy pose</button><button id="wire">Hulls</button></aside>' : ""}`;
  document.body.append(root);
  const el = (id: string) => root.querySelector<HTMLElement>("#" + id)!;
  const dialog = root.querySelector("dialog")!;
  const say = (text: string) =>
    (root.querySelector("output")!.textContent = text);
  const place = el("place"),
    lighting = el("light"),
    guide = el("guide");
  const touch = matchMedia("(pointer:coarse)").matches;
  const back = el("return") as HTMLAnchorElement;
  const standaloneCampus = import.meta.env.MODE === "campus";
  back.hidden = false;
  if (standaloneCampus) {
    back.textContent = "← Other 3D places";
    back.href = "/world.html#world";
  } else back.href =
    "?returnTo=" +
    (options.get("origin") === "campus" ? "campus" : "overview") +
    "#world";
  const fs = el("full");
  fs.hidden = !document.fullscreenEnabled;
  const orientation = screen.orientation as (ScreenOrientation & {
    lock?: (mode: "landscape") => Promise<void>;
  }) | undefined;
  let locked = false;
  function syncFullscreen() {
    const on = !!document.fullscreenElement;
    fs.innerHTML = on ? icon("M9 3v6H3m12-6v6h6M3 15h6v6m12-6h-6v6") : full;
    fs.setAttribute("aria-label", on ? "Exit fullscreen" : "Enter fullscreen");
    fs.setAttribute("aria-pressed", String(on));
    if (!on && locked) {
      locked = false;
      orientation?.unlock?.();
    }
  }
  document.addEventListener("fullscreenchange", syncFullscreen);
  syncFullscreen();
  fs.onclick = async () => {
    try {
      if (document.fullscreenElement) return await document.exitFullscreen();
      await document.documentElement.requestFullscreen();
    } catch {
      say("Fullscreen unavailable");
      return;
    }
    if (!touch || !document.fullscreenElement) return;
    try {
      if (!orientation?.lock) throw Error("No orientation lock");
      await orientation.lock("landscape");
      locked = true;
      syncFullscreen();
    } catch {
      if (document.fullscreenElement && innerHeight > innerWidth)
        say("Rotate your phone for landscape");
    }
  };
  let zone = -1,
    mode = -1;
  let active: CameraMode = "tour";
  function update(id: number, mood: number) {
    if (zone !== id) {
      zone = id;
      guide.querySelector("h1")!.textContent = places[id]![0];
      guide.querySelector("p")!.textContent = stops[id]!.caption;
      place.querySelector("span")!.textContent = places[id]![0];
      place.setAttribute("aria-label", "Destinations: " + places[id]![0]);
    }
    if (mode !== mood) {
      mode = mood;
      lighting.querySelector("span")!.textContent = modes[mode]!;
      lighting.setAttribute("aria-label", "Lighting: " + modes[mode]);
    }
  }

  function show(m: CameraMode, flying = false) {
    el("drive").hidden = flying || m === "tour";
    active = m;
    cameras.forEach((id) =>
      el(id).setAttribute("aria-pressed", String(m === id)),
    );
    guide.hidden = m !== "tour";
    say(labels[cameras.indexOf(m)]!);
  }
  cameras.forEach((m) => (el(m).onclick = () => switchTo(m)));
  function step(d: number) {
    const base = zone < 0 ? 0 : zone;
    const i = (((base + d) % places.length) + places.length) % places.length;
    move(i);
    say(places[i]![0]);
  }
  el("prev").onclick = () => step(-1);
  el("next").onclick = () => step(1);
  addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.altKey || e.metaKey || e.defaultPrevented) return;
    if (dialog.open) {
      if (e.key === "Escape" && !e.repeat) {
        e.preventDefault();
        dialog.close();
      }
      return;
    }
    const key = cameras[Number(e.key) - 1];
    if (key && !e.repeat) switchTo(key);
    else if (e.code === "KeyV" && !e.repeat)
      switchTo(active === "fps" ? "tps" : "fps");
    else if (
      active === "tour" &&
      (e.key === "ArrowLeft" || e.key === "ArrowRight")
    ) {
      e.preventDefault();
      step(e.key === "ArrowLeft" ? -1 : 1);
    } else if (e.key === "Escape" && !document.fullscreenElement && !e.repeat) {
      const panel = root.querySelector<HTMLElement>("aside");
      if (panel && !panel.hidden) {
        panel.hidden = true;
        return;
      }
      back.click();
    }
  });
  function open(
    title: string,
    items: readonly string[],
    sel: number,
    act: (i: number) => void,
  ) {
    dialog.innerHTML =
      '<div><strong id="title">' +
      title +
      '</strong><button aria-label="Close">×</button></div>';
    dialog.querySelector("button")!.onclick = () => dialog.close();
    if (title === "Controls") {
      const dl = document.createElement("dl");
      dl.className = "keys";
      const rows = touch
        ? [
            ["Left thumb", "Move"],
            ["Right drag", "Look"],
            ["Pinch", "Zoom"],
            ["Bullet", "Ride / dismount"],
            ["Sedan", "Drive / exit"],
            ["Pull back", "Brake / reverse"],
          ]
        : [
            ["WASD", "Move"],
            ["Shift", "Turbo"],
            ["B", "Bullet"],
            ["C", "Sedan"],
            ["S", "Brake / reverse"],
            ["Drag", "Look"],
            ["V", "Chase cam"],
            ["1 · 2 · 3", "Camera"],
            ["Esc", "Exit"],
          ];
      dl.innerHTML = rows
        .map(
          ([k, v]) =>
            `<dt><kbd>${k}</kbd></dt><dd>${v}</dd>`,
        )
        .join("");
      dialog.append(dl);
    }
    items.forEach((v, i) => {
      const b = document.createElement("button");
      b.textContent = v;
      b.setAttribute("aria-pressed", String(i === sel));
      b.onclick = () => {
        dialog.close();
        say(v);
        act(i);
      };
      dialog.append(b);
    });
    dialog.dataset.menu = title;
    dialog.showModal();
  }
  dialog.onclick = (e) => {
    if (e.target === dialog) dialog.close();
  };
  place.onclick = () =>
    open(
      "Destinations",
      places.map((p) => p[0]),
      zone,
      move,
    );
  lighting.onclick = () => open("Lighting", mode===2 ? [...modes,music.muted?"Unmute music":"Mute music"] : modes, mode,
      i=>i===3?music.toggle():light(i));
  el("help").onclick = () =>
    open("Controls", ["Reset position"], -1, () => move(0));

  const quality = el("quality");
  function labelQuality() {
    quality.title = "Quality: " + selected;
    quality.setAttribute("aria-label", quality.title);
  }
  labelQuality();
  quality.onclick = () => open("Quality", presets, presets.indexOf(selected), i => {
    const next = presets[i]!;
    try {
      select(next);
    } catch {
      say("Couldn’t change quality");
      return;
    }
    selected = next;
    labelQuality();
    say(quality.title);
    try { localStorage.setItem("gec.quality", next); } catch { /* session only */ }
  });
  el("more").onclick = () =>
    open(
      "More",
      ["Lighting", "Quality", "Controls", ...(fs.hidden ? [] : [document.fullscreenElement ? "Exit fullscreen" : "Enter fullscreen"])],
      -1,
      (i) => [lighting, quality, el("help"), fs][i]!.click(),
    );
  return { dialog, el, update, show, say };
}
