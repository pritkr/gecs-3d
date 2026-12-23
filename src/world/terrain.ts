import * as THREE from 'three';
import { roadNetworkSignedDist, smoothstep } from './terrainMath.ts';
import { createTerrainTextures } from './terrainTextures.ts';
import {
  buildChowkShrine,
  buildDistantHills,
  buildIslandMesh,
  buildNorthPond,
  buildPaddyFields,
  buildRiverWater,
  buildRoadNetwork,
} from './terrainFeatures.ts';
import { buildFoliageAndRocks } from './terrainFoliage.ts';

/**
 * Builds the handcrafted stylized miniature Bihar landscape island, broad teal
 * river with animated ripples & SDF shore foam, dusty ochre road network
 * (including the straight vehicle corridor at z = 1), flat y = 0 landmark
 * pads, terraced golden paddy fields, north lotus pond, central chowk tree
 * shrine, sculpted mango/palm groves, rock-lined shores, and distant hazy hills.
 *
 * Returns an animation update callback accepting elapsed time in seconds.
 */
export function buildTerrain(parent: THREE.Group): (timeSeconds: number) => void {
  const root = new THREE.Group();
  root.name = 'bihar-terrain';

  const textures = createTerrainTextures();

  // 1. Broad teal river water at y = -0.55 extending to horizon (#29656b)
  const river = buildRiverWater(textures);
  root.add(river.mesh);

  // 2. Distant hazy blue-teal hills framing the north/west/east horizon behind the island
  const hills = buildDistantHills();
  root.add(hills);

  // 3. Main contoured island terrain (strictly y = 0 at all 4 landmark footprints,
  //    straight shore drop at z = 24 for the Ghat steps)
  const island = buildIslandMesh(textures);
  root.add(island);

  // 4. Connected dusty ochre lane network, straight z = 1 road, chowk plaza & rail gravel
  const roads = buildRoadNetwork(textures);
  // Break up the shoulder in vertex colors, visiting only the retained ribbon.
  const lanes = roads.getObjectByName('bihar-dusty-lanes');
  if (lanes instanceof THREE.Mesh && lanes.geometry.index) {
    const { position, color } = lanes.geometry.attributes;
    const seen = new Uint8Array(position.count);
    const verge = new THREE.Color('#b9cd86');
    const tint = new THREE.Color();
    for (const i of lanes.geometry.index.array) {
      if (seen[i]) continue;
      seen[i] = 1;
      const x = position.getX(i);
      const z = position.getZ(i);
      const d = roadNetworkSignedDist(x, z);
      if (d < -1.1) continue;
      const tuft = Math.sin(x * 3.7 + z * 2.1) * Math.cos(z * 4.3 - x);
      const blend = smoothstep(-0.76, 0.12, d + tuft * 0.32);
      tint.fromBufferAttribute(color, i).lerp(verge, blend * 0.72);
      color.setXYZ(i, tint.r, tint.g, tint.b);
    }
  }
  root.add(roads);

  // 5. Terraced golden/mustard paddy fields & low earthen bunds (medhs)
  const paddies = buildPaddyFields(textures);
  root.add(paddies);

  // 6. North lotus irrigation pond with gentle ripples & floating lily pads
  const pond = buildNorthPond(textures);
  root.add(pond.group);

  // 7. Central octagonal chowk shrine (chabutra) with marigold rim & glowing diya
  const shrine = buildChowkShrine(textures);
  root.add(shrine.group);

  // 8. Sculpted mango groves, curved toddy palms, hero banyan/peepal, shrubs,
  //    tufts, rock-lined irregular shores, reeds & subtle terracotta mileposts
  const foliage = buildFoliageAndRocks();
  root.add(foliage.group);

  parent.add(root);

  return (timeSeconds: number) => {
    river.update(timeSeconds);
    pond.update(timeSeconds);
    shrine.update(timeSeconds);
    foliage.update(timeSeconds);
  };
}
