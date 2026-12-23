import * as THREE from 'three';
import { buildMarket } from './market';
import { buildObservatory } from './observatory';
import { buildSolar } from './solar';
import { buildFerry } from './ferry';
import { buildJetty } from './jetty';
import { buildKites } from './kites';
import { buildRatoiya } from './ratoiya';
import { buildGirihinda } from './girihinda';

export type SatelliteId =
  | 'market'
  | 'observatory'
  | 'solar'
  | 'ferry'
  | 'jetty'
  | 'ratoiya'
  | 'girihinda';
export type SceneryId = SatelliteId | 'kites';

export interface ScenerySpec {
  id: SceneryId;
  position: readonly [number, number, number];
  defaultBoxSize: readonly [number, number, number];
  defaultAzimuthDeg: number;
  defaultElevationDeg: number;
  fitPadding: number;
  clickable: boolean;
}

export const SCENERY_SPECS: readonly ScenerySpec[] = [
  {
    id: 'market',
    position: [-59, 0, 8],
    defaultBoxSize: [20, 10, 16],
    defaultAzimuthDeg: 22,
    defaultElevationDeg: 29,
    fitPadding: 0.74,
    clickable: true,
  },
  {
    id: 'observatory',
    position: [58, 0, -18],
    defaultBoxSize: [20, 12, 16],
    defaultAzimuthDeg: -16,
    defaultElevationDeg: 30,
    fitPadding: 0.74,
    clickable: true,
  },
  {
    id: 'solar',
    position: [-58, 0, -18],
    defaultBoxSize: [20, 9, 16],
    defaultAzimuthDeg: 18,
    defaultElevationDeg: 31,
    fitPadding: 0.74,
    clickable: true,
  },
  {
    id: 'ferry',
    position: [0, 0, 43],
    defaultBoxSize: [22, 10, 16],
    defaultAzimuthDeg: 15,
    defaultElevationDeg: 28,
    fitPadding: 0.74,
    clickable: true,
  },
  {
    id: 'jetty',
    position: [-16, 0, 27],
    defaultBoxSize: [14, 8, 14],
    defaultAzimuthDeg: 24,
    defaultElevationDeg: 27,
    fitPadding: 0.72,
    clickable: true,
  },
  {
    id: 'ratoiya',
    position: [59, 0, 10],
    defaultBoxSize: [24, 10, 20],
    defaultAzimuthDeg: -22,
    defaultElevationDeg: 29,
    fitPadding: 0.74,
    clickable: true,
  },
  {
    id: 'girihinda',
    position: [-20, 0, -48],
    defaultBoxSize: [22, 16, 18],
    defaultAzimuthDeg: 20,
    defaultElevationDeg: 28,
    fitPadding: 0.74,
    clickable: true,
  },
  {
    id: 'kites',
    position: [-6, 0, -3],
    defaultBoxSize: [12, 18, 12],
    defaultAzimuthDeg: 14,
    defaultElevationDeg: 30,
    fitPadding: 0.75,
    clickable: false,
  },
] as const;

type SceneryBuilderFn = (parent: THREE.Group) => void | ((timeSeconds: number) => void);
type UpdateFn = (timeSeconds: number) => void;

const SCENERY_BUILDERS: Record<SceneryId, SceneryBuilderFn> = {
  market: buildMarket,
  observatory: buildObservatory,
  solar: buildSolar,
  ferry: buildFerry,
  jetty: buildJetty,
  ratoiya: buildRatoiya,
  girihinda: buildGirihinda,
  kites: buildKites,
};

export interface ArchipelagoMount {
  groups: Record<SceneryId, THREE.Group>;
  clickableTargets: THREE.Object3D[];
  updaters: UpdateFn[];
}

export function isSatelliteId(value: unknown): value is SatelliteId {
  return (
    value === 'market' ||
    value === 'observatory' ||
    value === 'solar' ||
    value === 'ferry' ||
    value === 'jetty' ||
    value === 'ratoiya' ||
    value === 'girihinda'
  );
}

/**
 * Mounts the six outer archipelago & atmospheric scenery modules in separate
 * positioned groups and returns clickable satellite groups plus animation updaters.
 *
 * Groups returned here are never passed through static merging so per-module
 * animation closures stay intact.
 */
export function mountArchipelago(scene: THREE.Scene): ArchipelagoMount {
  const groups = {} as Record<SceneryId, THREE.Group>;
  const clickableTargets: THREE.Object3D[] = [];
  const updaters: UpdateFn[] = [];

  for (const spec of SCENERY_SPECS) {
    const group = new THREE.Group();
    group.name = spec.id;
    group.position.set(spec.position[0], spec.position[1], spec.position[2]);

    if (spec.clickable) {
      group.userData['satelliteId'] = spec.id;
      clickableTargets.push(group);
    }

    scene.add(group);
    groups[spec.id] = group;

    const builder = SCENERY_BUILDERS[spec.id];
    const maybeUpdate = builder(group);
    if (typeof maybeUpdate === 'function') {
      updaters.push(maybeUpdate);
    }
  }

  return { groups, clickableTargets, updaters };
}
