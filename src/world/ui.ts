import './ui.css';
import type { WorldHandle } from './engine';

export type LandmarkId =
  | 'overview'
  | 'campus'
  | 'workshop'
  | 'station'
  | 'ghat'
  | 'ratoiya'
  | 'girihinda';
export type SatelliteBrowseId = 'market' | 'observatory' | 'solar' | 'ferry' | 'jetty';
export type CampusPlaceId =
  | 'college'
  | 'admin'
  | 'boys1'
  | 'boys2'
  | 'girls'
  | 'faculty'
  | 'field'
  | 'lab'
  | 'pond'
  | 'hall'
  | 'tapri'
  | 'sikandar';


interface WorldUICallbacks {
  openSection: (id: string) => void;
  onClose: () => void;
  isSoundEnabled: () => boolean;
  onToggleSound: () => boolean;
  onClickSound: () => void;
  onTickSound: () => void;
  standalone?: boolean;
}

export interface WorldUIController {
  open: () => void;
  close: () => void;
  isOpen: () => boolean;
  syncSound: (enabled: boolean) => void;
  focusReturn: () => void;
  dispose: () => void;
}

interface LandmarkMeta {
  id: LandmarkId;
  navLabel: string;
  ariaLabel?: string;
  group?: 'primary' | 'local';
  eyebrow: string;
  caption: string;
  actionLabel?: string;
  section?: 'community' | 'terminal' | 'work';
  href?: string;
  showCampusTour?: boolean;
}

interface SatelliteMeta {
  eyebrow: string;
  caption: string;
}

const LANDMARKS: readonly LandmarkMeta[] = [
  {
    id: 'overview',
    navLabel: 'Overview',
    eyebrow: 'Sheikhpura, Bihar',
    caption: 'Explore Sheikhpura, GEC and nearby 3D places.',
    showCampusTour: true,
  },
  {
    id: 'campus',
    navLabel: 'GEC',
    eyebrow: '01 / GEC Sheikhpura',
    caption: 'The GEC Sheikhpura campus, from familiar courtyards to academic buildings.',
    showCampusTour: true,
  },
  {
    id: 'workshop',
    navLabel: 'Desk',
    eyebrow: '02 / Desk',
    caption: 'A small, lived-in desk scene with books, tools and details to discover.',
  },
  {
    id: 'station',
    navLabel: 'Railway',
    eyebrow: '03 / Sheikhpura Junction · SHK',
    caption: 'Sheikhpura Junction, with platforms beneath its terracotta station roof.',
  },
  {
    id: 'ghat',
    navLabel: 'Ganga Ghat',
    ariaLabel: 'Ganga Ghat riverfront',
    eyebrow: '04 / Ganga Ghat',
    caption: 'A riverfront scene, following a village path down to the Ganga.',
  },
  {
    id: 'ratoiya',
    navLabel: 'Ratoiya',
    ariaLabel: 'Ratoiya Ghat — local Chhath gathering spot (illustrative location)',
    group: 'local',
    eyebrow: '05 / Ratoiya Ghat · Local',
    caption: 'Families gather at रतोइया घाट to offer arghya during Chhath.',
  },
  {
    id: 'girihinda',
    navLabel: 'Girihinda',
    ariaLabel: 'Girihinda Hill — Baba Kameshwar Nath shrine (illustrative location)',
    group: 'local',
    eyebrow: '06 / Girihinda Hill · Local',
    caption: 'Red steps lead up to Baba Kameshwar Nath Temple.',
  },
];

const SATELLITE_INFO: Record<SatelliteBrowseId, SatelliteMeta> = {
  market: {
    eyebrow: 'Archipelago / Market',
    caption: 'Bazaar island on the western edge of the diorama.',
  },
  observatory: {
    eyebrow: 'Archipelago / Observatory',
    caption: 'Hilltop observatory overlooking the eastern archipelago.',
  },
  solar: {
    eyebrow: 'Archipelago / Solar',
    caption: 'Rooftop and ground solar array island powering the miniature map.',
  },
  ferry: {
    eyebrow: 'Archipelago / Ferry',
    caption: 'Southern ferry landing linking the outer river islands.',
  },
  jetty: {
    eyebrow: 'Archipelago / Jetty',
    caption: 'Small timber jetty along the south-west channel.',
  },
};

function isLandmarkId(raw: string): raw is LandmarkId {
  return (
    raw === 'overview' ||
    raw === 'campus' ||
    raw === 'workshop' ||
    raw === 'station' ||
    raw === 'ghat' ||
    raw === 'ratoiya' ||
    raw === 'girihinda'
  );
}

const CAMPUS_PLACE_IDS = new Set<string>([
  'college',
  'admin',
  'boys1',
  'boys2',
  'girls',
  'faculty',
  'field',
  'lab',
  'pond',
  'hall',
  'tapri',
  'sikandar',
]);

function isCampusPlaceId(raw: string): raw is CampusPlaceId {
  return CAMPUS_PLACE_IDS.has(raw);
}

function isSatelliteBrowseId(raw: string): raw is SatelliteBrowseId {
  return (
    raw === 'market' ||
    raw === 'observatory' ||
    raw === 'solar' ||
    raw === 'ferry' ||
    raw === 'jetty'
  );
}

function getLandmark(id: string): LandmarkMeta {
  const key = id.trim().toLowerCase();
  if (isLandmarkId(key)) {
    const found = LANDMARKS.find((item) => item.id === key);
    if (found) return found;
  }
  return LANDMARKS[0]!;
}

function createSvg(
  viewBox: string,
  width: number,
  height: number,
  cls?: string,
): SVGSVGElement {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', viewBox);
  svg.setAttribute('width', String(width));
  svg.setAttribute('height', String(height));
  svg.setAttribute('fill', 'none');
  svg.setAttribute('aria-hidden', 'true');
  if (cls) svg.setAttribute('class', cls);
  return svg;
}

function svgEl<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attrs: Record<string, string>,
): SVGElementTagNameMap[K] {
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(attrs)) {
    el.setAttribute(k, v);
  }
  return el;
}

function createMonogram(): SVGSVGElement {
  const svg = createSvg('0 0 46 28', 34, 21, 'world-brand__mark');
  svg.append(
    svgEl('path', {
      d: 'M3 24V4H13.5C17.4 4 19.7 6.2 19.7 9.6C19.7 12.9 17.4 15.1 13.5 15.1H3',
      stroke: 'currentColor',
      'stroke-width': '2.6',
      'stroke-linecap': 'square',
      'stroke-linejoin': 'miter',
    }),
    svgEl('path', {
      d: 'M12.2 15.1L21 24',
      stroke: 'currentColor',
      'stroke-width': '2.6',
      'stroke-linecap': 'square',
    }),
    svgEl('path', {
      d: 'M23.6 24V4',
      stroke: 'currentColor',
      'stroke-width': '2.6',
      'stroke-linecap': 'square',
    }),
    svgEl('path', {
      d: 'M35.8 4L23.6 15.8L36.8 24',
      stroke: 'currentColor',
      'stroke-width': '2.6',
      'stroke-linecap': 'square',
      'stroke-linejoin': 'miter',
    }),
    svgEl('line', {
      x1: '19.6',
      y1: '15.8',
      x2: '23.6',
      y2: '15.8',
      stroke: 'currentColor',
      'stroke-width': '1.4',
      'stroke-opacity': '0.45',
    }),
    svgEl('rect', {
      x: '40',
      y: '3',
      width: '3.5',
      height: '3.5',
      fill: 'var(--accent)',
    }),
  );
  return svg;
}

function createSoundIcon(on: boolean): SVGSVGElement {
  const svg = createSvg(
    '0 0 16 16',
    14,
    14,
    on ? 'world-sound__icon world-sound__icon--on' : 'world-sound__icon world-sound__icon--off',
  );
  svg.append(
    svgEl('path', {
      d: 'M2.5 6H5.2L8.75 3V13L5.2 10H2.5V6Z',
      stroke: 'currentColor',
      'stroke-width': '1.3',
      'stroke-linejoin': 'miter',
    }),
    svgEl(
      'path',
      on
        ? {
            d: 'M11 5.6C11.9 6.2 12.4 7.05 12.4 8C12.4 8.95 11.9 9.8 11 10.4M12.9 3.6C14.3 4.7 15 6.3 15 8C15 9.7 14.3 11.3 12.9 12.4',
            stroke: 'currentColor',
            'stroke-width': '1.25',
            'stroke-linecap': 'square',
          }
        : {
            d: 'M11 6L14 10M14 6L11 10',
            stroke: 'currentColor',
            'stroke-width': '1.3',
            'stroke-linecap': 'square',
          },
    ),
  );
  return svg;
}

function createArrowOut(): SVGSVGElement {
  const svg = createSvg('0 0 12 12', 10, 10, 'world-action__arrow');
  svg.append(
    svgEl('path', {
      d: 'M3.25 8.75L8.75 3.25M8.75 3.25H4.25M8.75 3.25V7.75',
      stroke: 'currentColor',
      'stroke-width': '1.4',
      'stroke-linecap': 'square',
    }),
  );
  return svg;
}

function createCloseIcon(): SVGSVGElement {
  const svg = createSvg('0 0 14 14', 12, 12);
  svg.append(
    svgEl('path', {
      d: 'M2.5 2.5L11.5 11.5M11.5 2.5L2.5 11.5',
      stroke: 'currentColor',
      'stroke-width': '1.4',
      'stroke-linecap': 'square',
    }),
  );
  return svg;
}

function isWebGLAvailable(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return false;
    const ext = gl.getExtension('WEBGL_lose_context');
    if (ext) ext.loseContext();
    return true;
  } catch {
    return false;
  }
}

export function createWorldUI(
  container: HTMLElement,
  callbacks: WorldUICallbacks,
): WorldUIController {
  const isCoarse = window.matchMedia('(pointer: coarse)').matches;
  const baseHint = isCoarse
    ? 'Drag to pan · Pinch to zoom'
    : 'Drag to pan · Shift+drag to orbit · Scroll to zoom';

  let openState = false;
  let worldHandle: WorldHandle | null = null;
  let loadToken = 0;
  let activeLandmark: LandmarkId = 'overview';
  let stationTrainsActive = false;
  let lastActionTrigger: HTMLElement | null = null;

  // Full-viewport canvas host
  const host = document.createElement('div');
  host.className = 'world-host';

  // Loading & fallback layer
  const loadingEl = document.createElement('div');
  loadingEl.className = 'world-loading';
  loadingEl.setAttribute('role', 'status');
  loadingEl.setAttribute('aria-live', 'polite');
  const loadDot = document.createElement('span');
  loadDot.className = 'world-loading__sq';
  loadDot.setAttribute('aria-hidden', 'true');
  const loadText = document.createElement('span');
  loadText.className = 'world-loading__text';
  loadText.textContent = 'Loading Sheikhpura…';
  loadingEl.append(loadDot, loadText);

  const fallbackEl = document.createElement('div');
  fallbackEl.className = 'world-fallback';
  fallbackEl.hidden = true;

  // HUD wrapper (pointer-events: none; interactive children opt in)
  const hud = document.createElement('div');
  hud.className = 'world-hud';

  // Top bar
  const topBar = document.createElement('div');
  topBar.className = 'world-top';

  const brandBtn = document.createElement('button');
  brandBtn.type = 'button';
  brandBtn.className = 'world-brand';
  brandBtn.setAttribute('aria-label', 'Sheikhpura — fly to overview');
  const brandDivider = document.createElement('span');
  brandDivider.className = 'world-brand__sep';
  brandDivider.setAttribute('aria-hidden', 'true');
  const brandText = document.createElement('span');
  brandText.className = 'world-brand__titles';
  const brandTitle = document.createElement('span');
  brandTitle.className = 'world-brand__title';
  brandTitle.textContent = 'Sheikhpura';
  const brandTitleCompact = document.createElement('span');
  brandTitleCompact.className = 'world-brand__title-compact';
  brandTitleCompact.textContent = 'Sheikhpura';
  const brandSub = document.createElement('span');
  brandSub.className = 'world-brand__sub';
  brandSub.textContent = 'Bihar, IN';
  brandText.append(brandTitle, brandTitleCompact, brandSub);
  brandBtn.append(createMonogram(), brandDivider, brandText);

  const topActions = document.createElement('div');
  topActions.className = 'world-top__actions';

  const soundBtn = document.createElement('button');
  soundBtn.type = 'button';
  soundBtn.className = 'world-sound';
  soundBtn.setAttribute('aria-label', 'Toggle subtle interaction sound');
  const soundDot = document.createElement('span');
  soundDot.className = 'world-sound__dot';
  soundDot.setAttribute('aria-hidden', 'true');
  soundBtn.append(soundDot, createSoundIcon(false), createSoundIcon(true));

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'world-close';
  closeBtn.setAttribute('aria-label', 'Return to campus game');
  const closeLabel = document.createElement('span');
  closeLabel.textContent = 'Campus game';
  const closeHint = document.createElement('kbd');
  closeHint.className = 'world-kbd';
  closeHint.textContent = 'ESC';
  closeBtn.append(closeLabel, closeHint, createCloseIcon());

  topActions.append(soundBtn, closeBtn);
  topBar.append(brandBtn, topActions);

  // Bottom dock: compact caption + world nav + hint
  const bottomDock = document.createElement('div');
  bottomDock.className = 'world-bottom';

  const captionCard = document.createElement('div');
  captionCard.className = 'world-caption';
  captionCard.setAttribute('aria-live', 'polite');

  const captionCopy = document.createElement('div');
  captionCopy.className = 'world-caption__copy';
  const captionEye = document.createElement('div');
  captionEye.className = 'world-caption__eyebrow';
  const eyeSq = document.createElement('span');
  eyeSq.className = 'world-caption__sq';
  eyeSq.setAttribute('aria-hidden', 'true');
  const eyeText = document.createElement('span');
  const eyeCount = document.createElement('span');
  eyeCount.className = 'world-caption__count';
  eyeCount.hidden = true;
  captionEye.append(eyeSq, eyeText, eyeCount);
  const captionText = document.createElement('p');
  captionText.className = 'world-caption__text';
  captionCopy.append(captionEye, captionText);

  const captionActionSlot = document.createElement('div');
  captionActionSlot.className = 'world-caption__action';

  captionCard.append(captionCopy, captionActionSlot);

  // Main world 5-landmark nav
  const worldNav = document.createElement('nav');
  worldNav.className = 'world-nav';
  worldNav.setAttribute('aria-label', 'Miniature Bihar landmarks');
  const worldNavButtons = new Map<LandmarkId, HTMLButtonElement>();

  const hint = document.createElement('p');
  hint.className = 'world-hint';
  hint.textContent = `Illustrative locations · ${baseHint}`;

  bottomDock.append(captionCard, worldNav, hint);
  hud.append(topBar, bottomDock);

  function syncTopChrome(): void {
      brandTitle.textContent = 'Sheikhpura';
      brandTitleCompact.textContent = 'Sheikhpura';
      brandSub.textContent = 'Bihar, IN';
      brandBtn.setAttribute('aria-label', 'Sheikhpura — fly to overview');
      hint.textContent = `Illustrative locations · ${baseHint}`;
  }

  function renderWorldCaption(id: LandmarkId): void {
    const meta = getLandmark(id);
    const inTrainView = id === 'station' && stationTrainsActive;
    eyeText.textContent = inTrainView
      ? '03 / Sheikhpura Junction · Rear tracks'
      : meta.eyebrow;
    eyeCount.hidden = true;
    captionText.textContent = inTrainView
      ? 'Gaya local · Vande Bharat'
      : meta.caption;

    captionActionSlot.replaceChildren();
    let hasActions = false;

    if (id === 'station') {
      const trainsBtn = document.createElement('button');
      trainsBtn.type = 'button';
      trainsBtn.className = 'world-action world-action--quiet world-action--toggle';
      trainsBtn.setAttribute('aria-pressed', String(inTrainView));
      trainsBtn.setAttribute(
        'aria-label',
        inTrainView
          ? 'Return to station front view'
          : 'View Gaya local and Vande Bharat trains behind the station',
      );
      const toggleDot = document.createElement('span');
      toggleDot.className = 'world-action__dot';
      toggleDot.setAttribute('aria-hidden', 'true');
      const toggleLabel = document.createElement('span');
      toggleLabel.textContent = inTrainView ? 'Station front' : 'View trains';
      trainsBtn.append(toggleDot, toggleLabel);
      trainsBtn.addEventListener('click', () => {
        const nextActive = !stationTrainsActive;
        stationTrainsActive = nextActive;
        callbacks.onTickSound();
        goToTarget(nextActive ? 'station-trains' : 'station');
        const refreshed = captionActionSlot.querySelector<HTMLButtonElement>('.world-action--toggle');
        if (refreshed) {
          lastActionTrigger = refreshed;
          refreshed.focus({ preventScroll: true });
        }
      });
      captionActionSlot.appendChild(trainsBtn);
      hasActions = true;
    }

    if (meta.showCampusTour) {
      const tourBtn = document.createElement('button');
      tourBtn.type = 'button';
      tourBtn.className = 'world-action world-action--primary';
      tourBtn.textContent = 'Campus tour';
      tourBtn.addEventListener('click', () => {
        lastActionTrigger = tourBtn;
        enterCampusTour(true);
      });
      captionActionSlot.appendChild(tourBtn);
      hasActions = true;
    }

    if (meta.actionLabel && meta.section) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = meta.showCampusTour ? 'world-action world-action--quiet' : 'world-action';
      btn.textContent = meta.actionLabel;
      btn.addEventListener('click', () => {
        lastActionTrigger = btn;
        callbacks.openSection(meta.section!);
      });
      captionActionSlot.appendChild(btn);
      hasActions = true;
    } else if (meta.actionLabel && meta.href) {
      const link = document.createElement('a');
      link.className = 'world-action world-action--link';
      link.href = meta.href;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.setAttribute('aria-label', `${meta.actionLabel} for Chalo Chhath Ghat (opens in a new tab)`);
      const span = document.createElement('span');
      span.textContent = meta.actionLabel;
      link.append(span, createArrowOut());
      link.addEventListener('click', () => {
        lastActionTrigger = link;
        callbacks.onClickSound();
      });
      captionActionSlot.appendChild(link);
      hasActions = true;
    }

    captionCard.classList.toggle('has-action', hasActions);
  }

  function renderSatelliteCaption(id: SatelliteBrowseId): void {
    const meta = SATELLITE_INFO[id];
    eyeText.textContent = meta.eyebrow;
    eyeCount.hidden = true;
    captionText.textContent = meta.caption;
    captionActionSlot.replaceChildren();
    captionCard.classList.remove('has-action');
  }

  function setWorldFocus(rawId: string): void {
    const key = rawId.trim().toLowerCase();
    if (key === 'station-trains') {
      activeLandmark = 'station';
      stationTrainsActive = true;
      syncTopChrome();

      for (const [id, btn] of worldNavButtons) {
        const isCurrent = id === 'station';
        btn.setAttribute('aria-pressed', String(isCurrent));
        if (isCurrent) {
          btn.setAttribute('aria-current', 'location');
          btn.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        } else {
          btn.removeAttribute('aria-current');
        }
      }

      renderWorldCaption('station');
      return;
    }

    stationTrainsActive = false;
    if (isSatelliteBrowseId(key)) {
      activeLandmark = 'overview';
      syncTopChrome();

      for (const [, btn] of worldNavButtons) {
        btn.setAttribute('aria-pressed', 'false');
        btn.removeAttribute('aria-current');
      }

      renderSatelliteCaption(key);
      return;
    }

    const meta = getLandmark(key);
    activeLandmark = meta.id;
    syncTopChrome();

    for (const [id, btn] of worldNavButtons) {
      const isCurrent = id === meta.id;
      btn.setAttribute('aria-pressed', String(isCurrent));
      if (isCurrent) {
        btn.setAttribute('aria-current', 'location');
        btn.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      } else {
        btn.removeAttribute('aria-current');
      }
    }

    renderWorldCaption(meta.id);
  }

  function goToTarget(id: string): void {
    try {
      worldHandle?.goTo(id);
    } catch {
      // Keep HUD responsive if camera command throws
    }
  }

  function enterCampusTour(playSound: boolean, place?: CampusPlaceId): void {
    if (playSound) callbacks.onClickSound();
    const params = new URLSearchParams({
      campus: 'tps',
      origin: activeLandmark === 'campus' ? 'campus' : 'overview',
    });
    if (place) {
      params.set('place', place === 'college' ? 'admin' : place);
    }
    location.assign(`${callbacks.standalone ? '/' : ''}?${params.toString()}`);
  }

  function flyToLandmark(id: LandmarkId, playSound: boolean): void {
    if (playSound) callbacks.onTickSound();
    setWorldFocus(id);
    goToTarget(id);
  }

  function runLandmarkAction(id: string): void {
    const key = id.trim().toLowerCase();
    if (key === 'campus') {
      enterCampusTour(true);
      return;
    }
    if (isCampusPlaceId(key)) {
      enterCampusTour(true, key);
      return;
    }
    if (!isLandmarkId(key)) {
      return;
    }
    const meta = getLandmark(key);
    if (meta.section) {
      callbacks.openSection(meta.section);
    } else if (meta.href) {
      window.open(meta.href, '_blank', 'noopener,noreferrer');
    }
  }

  // Populate main world nav
  let addedLocalDivider = false;
  for (const meta of LANDMARKS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'world-nav__btn';
    if (meta.group === 'local') {
      btn.dataset.kind = 'local';
      if (!addedLocalDivider) {
        addedLocalDivider = true;
        btn.classList.add('is-group-start');
      }
    }
    btn.dataset.landmark = meta.id;
    btn.setAttribute('aria-pressed', 'false');
    if (meta.ariaLabel) {
      btn.setAttribute('aria-label', meta.ariaLabel);
    }
    btn.textContent = meta.navLabel;
    btn.addEventListener('click', () => {
      lastActionTrigger = btn;
      flyToLandmark(meta.id, true);
    });
    worldNavButtons.set(meta.id, btn);
    worldNav.appendChild(btn);
  }

  worldNav.addEventListener('keydown', (event) => {
    if (
      event.key === 'ArrowLeft' ||
      event.key === 'ArrowRight' ||
      event.key === 'ArrowUp' ||
      event.key === 'ArrowDown' ||
      event.key === 'Home' ||
      event.key === 'End'
    ) {
      // Prevent arrow keys from also panning the 3D camera in engine.ts
      event.stopPropagation();
    }

    const ordered = LANDMARKS.map((m) => worldNavButtons.get(m.id)).filter(
      (b): b is HTMLButtonElement => Boolean(b),
    );
    const idx = ordered.findIndex((b) => b === document.activeElement);
    if (idx < 0 || ordered.length === 0) return;

    let nextIdx = -1;
    if (event.key === 'ArrowRight') nextIdx = (idx + 1) % ordered.length;
    else if (event.key === 'ArrowLeft') nextIdx = (idx - 1 + ordered.length) % ordered.length;
    else if (event.key === 'Home') nextIdx = 0;
    else if (event.key === 'End') nextIdx = ordered.length - 1;

    if (nextIdx >= 0) {
      event.preventDefault();
      const target = ordered[nextIdx];
      const id = target?.dataset.landmark;
      if (target && id && isLandmarkId(id)) {
        target.focus();
        lastActionTrigger = target;
        flyToLandmark(id, true);
      }
    }
  });

  function syncSound(enabled: boolean): void {
    soundBtn.setAttribute('aria-pressed', String(enabled));
    soundBtn.setAttribute(
      'aria-label',
      enabled ? 'Mute subtle interaction sound' : 'Enable subtle interaction sound',
    );
  }

  soundBtn.addEventListener('click', () => {
    const next = callbacks.onToggleSound();
    syncSound(next);
  });

  brandBtn.addEventListener('click', () => {
      flyToLandmark('overview', true);
  });

  closeBtn.addEventListener('click', () => {
    callbacks.onClickSound();
    callbacks.onClose();
  });

  function showFallback(reason: string): void {
    loadingEl.hidden = true;
    const eye = document.createElement('p');
    eye.className = 'world-fallback__eyebrow';
    eye.textContent = 'SHEIKHPURA, BIHAR';

    const title = document.createElement('h2');
    title.className = 'world-fallback__title';
    title.textContent = '3D world unavailable';

    const copy = document.createElement('p');
    copy.className = 'world-fallback__copy';
    copy.textContent = reason;

    const links = document.createElement('div');
    links.className = 'world-fallback__links';

    for (const meta of LANDMARKS) {
      if (meta.section) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'world-action';
        b.textContent = `${meta.navLabel} — ${meta.actionLabel ?? ''}`.replace(/ — $/, '');
        b.addEventListener('click', () => {
          lastActionTrigger = b;
          callbacks.openSection(meta.section!);
        });
        links.appendChild(b);
      } else if (meta.href) {
        const a = document.createElement('a');
        a.className = 'world-action world-action--link';
        a.href = meta.href;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        const span = document.createElement('span');
        span.textContent = 'Chalo Chhath Ghat (Ganga)';
        a.append(span, createArrowOut());
        links.appendChild(a);
      }
    }

    const back = document.createElement('button');
    back.type = 'button';
    back.className = 'world-close world-fallback__back';
    back.textContent = 'Campus game';
    back.addEventListener('click', () => {
      callbacks.onClickSound();
      callbacks.onClose();
    });

    fallbackEl.replaceChildren(eye, title, copy, links, back);
    fallbackEl.hidden = false;
  }

  function disposeEngine(): void {
    loadToken += 1;
    if (worldHandle) {
      try {
        worldHandle.dispose();
      } catch {
        // Ignore disposal errors
      }
      worldHandle = null;
    }
    host.replaceChildren();
  }

  const onContextLost = (event: Event): void => {
    event.preventDefault();
    disposeEngine();
    if (openState) {
      showFallback('Graphics context was lost. You can still jump to every place below.');
    }
  };
  host.addEventListener('webglcontextlost', onContextLost, true);

  async function bootEngine(): Promise<void> {
    if (!isWebGLAvailable()) {
      showFallback('WebGL is disabled or unavailable on this device. Jump to each place below.');
      return;
    }

    const token = ++loadToken;
    loadingEl.hidden = false;
    fallbackEl.hidden = true;

    try {
      const mod = await import('./engine');
      if (!openState || token !== loadToken) return;

      const mounted = mod.mountWorld(
        host,
        (id: string) => {
          runLandmarkAction(id);
        },
        (id: string) => {
          const key = id.trim().toLowerCase();
            setWorldFocus(key);
        },
      );

      if (!openState || token !== loadToken) {
        try {
          mounted.dispose();
        } catch {
          // Ignore teardown error after rapid exit
        }
        return;
      }

      worldHandle = mounted;
      const url = new URL(location.href);
      const back = url.searchParams.get('returnTo');
      const tour = url.searchParams.get('tour');
      if (back === 'campus' || back === 'overview') {
        url.searchParams.delete('returnTo');
        if (tour !== null) url.searchParams.delete('tour');
        history.replaceState(history.state, '', url);
        flyToLandmark(back, false);
        captionActionSlot.querySelector<HTMLButtonElement>('.world-action--primary')?.focus({preventScroll:true});
      } else if (tour !== null) {
        url.searchParams.delete('tour');
        history.replaceState(history.state, '', url);
        flyToLandmark('campus', false);
      }
      loadingEl.hidden = true;
    } catch {
      if (!openState || token !== loadToken) return;
      showFallback('Could not load the miniature diorama right now. Jump to each place below.');
    }
  }

  container.replaceChildren(host, loadingEl, fallbackEl, hud);
  syncSound(callbacks.isSoundEnabled());
  setWorldFocus('overview');

  return {
    open(): void {
      if (openState) return;
      openState = true;
      container.hidden = false;
      syncSound(callbacks.isSoundEnabled());
      setWorldFocus('overview');
      container.classList.add('is-entering');
      window.requestAnimationFrame(() => {
        container.classList.remove('is-entering');
        closeBtn.focus({ preventScroll: true });
      });
      void bootEngine();
    },

    close(): void {
      if (!openState) return;
      openState = false;
      disposeEngine();
      stationTrainsActive = false;
      syncTopChrome();
      loadingEl.hidden = true;
      fallbackEl.hidden = true;
      container.hidden = true;
      lastActionTrigger = null;
    },

    isOpen(): boolean {
      return openState;
    },

    syncSound,

    focusReturn(): void {
      if (!openState) return;
      if (lastActionTrigger && lastActionTrigger.isConnected) {
        lastActionTrigger.focus({ preventScroll: true });
        return;
      }
      const activeBtn = worldNavButtons.get(activeLandmark);
      if (activeBtn && activeBtn.isConnected) {
        activeBtn.focus({ preventScroll: true });
        return;
      }
      closeBtn.focus({ preventScroll: true });
    },

    dispose(): void {
      openState = false;
      disposeEngine();
      host.removeEventListener('webglcontextlost', onContextLost, true);
    },
  };
}
