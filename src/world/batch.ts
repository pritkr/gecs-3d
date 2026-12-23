import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export interface BatchStats {
  groupsMerged: number;
  meshesBefore: number;
  meshesAfter: number;
}

const SKIP_USER_DATA_KEYS = ['dynamic', 'noMerge', 'skipMerge'] as const;

function shouldSkipMesh(mesh: THREE.Mesh): boolean {
  if (!mesh.visible) return true;
  if (mesh.children.length > 0) return true;
  if (
    mesh instanceof THREE.InstancedMesh ||
    mesh instanceof THREE.SkinnedMesh ||
    mesh instanceof THREE.BatchedMesh
  ) {
    return true;
  }
  if (Array.isArray(mesh.material)) return true;

  const mat = mesh.material;
  if (
    mat instanceof THREE.ShaderMaterial ||
    mat instanceof THREE.RawShaderMaterial
  ) {
    return true;
  }

  // Keep transparent / custom-blended meshes separate so painter sort order stays intact.
  if (mat.transparent && mat.opacity < 0.999) return true;

  for (const key of SKIP_USER_DATA_KEYS) {
    if (mesh.userData[key] === true) return true;
  }
  if (typeof mesh.userData['landmarkId'] === 'string') return true;

  const geom = mesh.geometry;
  if (!geom || !geom.attributes['position']) return true;
  if (Object.keys(geom.morphAttributes).length > 0) return true;
  if (geom.groups.length > 1 && Array.isArray(mesh.material)) return true;

  return false;
}

function attributeSignature(geom: THREE.BufferGeometry): string {
  const keys = Object.keys(geom.attributes).sort();
  return keys
    .map((k) => {
      const attr = geom.attributes[k];
      return attr ? `${k}:${attr.itemSize}` : k;
    })
    .join('|');
}

function hasNegativeDeterminant(matrix: THREE.Matrix4): boolean {
  return matrix.determinant() < 0;
}

function normalizeForMerge(
  source: THREE.BufferGeometry,
  relativeMatrix: THREE.Matrix4,
): THREE.BufferGeometry | null {
  let working: THREE.BufferGeometry | null = null;

  try {
    working = source.index ? source.toNonIndexed() : source.clone();
    working.clearGroups();

    // Drop interleaved attributes cleanly by copying into standard Float32BufferAttributes if needed
    for (const name of Object.keys(working.attributes)) {
      const attr = working.getAttribute(name);
      if (attr instanceof THREE.InterleavedBufferAttribute) {
        const data = new Float32Array(attr.count * attr.itemSize);
        for (let i = 0; i < attr.count; i++) {
          for (let c = 0; c < attr.itemSize; c++) {
            data[i * attr.itemSize + c] =
              c === 0
                ? attr.getX(i)
                : c === 1
                  ? attr.getY(i)
                  : c === 2
                    ? attr.getZ(i)
                    : attr.getW(i);
          }
        }
        working.setAttribute(name, new THREE.BufferAttribute(data, attr.itemSize));
      }
    }

    working.applyMatrix4(relativeMatrix);

    if (!working.getAttribute('normal')) {
      working.computeVertexNormals();
    }

    return working;
  } catch {
    working?.dispose();
    return null;
  }
}

/**
 * Safely merges repeated static meshes inside a root group by material,
 * shadow flags, renderOrder, and attribute signature.
 *
 * Call ONLY on groups whose builder returned void (no animation closure).
 */
export function mergeStaticGroup(
  root: THREE.Group,
  landmarkId?: string,
): BatchStats {
  root.updateMatrixWorld(true);
  const inverseRoot = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const relMatrix = new THREE.Matrix4();

  interface Bucket {
    material: THREE.Material;
    castShadow: boolean;
    receiveShadow: boolean;
    renderOrder: number;
    meshes: THREE.Mesh[];
  }

  const buckets = new Map<string, Bucket>();
  let meshesBefore = 0;

  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    meshesBefore++;
    if (shouldSkipMesh(obj)) return;

    // Preserve meshes nested under a non-mergeable ancestor
    let ancestor: THREE.Object3D | null = obj.parent;
    while (ancestor && ancestor !== root) {
      if (ancestor.userData['dynamic'] === true || ancestor.userData['noMerge'] === true) {
        return;
      }
      if (ancestor instanceof THREE.Mesh || ancestor instanceof THREE.InstancedMesh) {
        return;
      }
      ancestor = ancestor.parent;
    }

    relMatrix.multiplyMatrices(inverseRoot, obj.matrixWorld);
    if (hasNegativeDeterminant(relMatrix)) return;

    const mat = obj.material as THREE.Material;
    const geom = obj.geometry;
    const hasNormal = Boolean(geom.getAttribute('normal'));
    const attrSig = hasNormal
      ? attributeSignature(geom)
      : `${attributeSignature(geom)}|normal:3`;

    const key = [
      mat.uuid,
      obj.castShadow ? 'c1' : 'c0',
      obj.receiveShadow ? 'r1' : 'r0',
      obj.renderOrder,
      attrSig,
    ].join('::');

    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = {
        material: mat,
        castShadow: obj.castShadow,
        receiveShadow: obj.receiveShadow,
        renderOrder: obj.renderOrder,
        meshes: [],
      };
      buckets.set(key, bucket);
    }
    bucket.meshes.push(obj);
  });

  const removedMeshes = new Set<THREE.Mesh>();
  const mergedMeshes: THREE.Mesh[] = [];
  let groupsMerged = 0;

  for (const bucket of buckets.values()) {
    if (bucket.meshes.length < 2) continue;

    const clonedGeoms: THREE.BufferGeometry[] = [];
    let failed = false;

    for (const mesh of bucket.meshes) {
      relMatrix.multiplyMatrices(inverseRoot, mesh.matrixWorld);
      const g = normalizeForMerge(mesh.geometry, relMatrix);
      if (!g) {
        failed = true;
        break;
      }
      clonedGeoms.push(g);
    }

    if (failed || clonedGeoms.length < 2) {
      for (const g of clonedGeoms) g.dispose();
      continue;
    }

    let merged: THREE.BufferGeometry | null = null;
    try {
      merged = mergeGeometries(clonedGeoms, false);
    } catch {
      merged = null;
    } finally {
      for (const g of clonedGeoms) g.dispose();
    }

    if (!merged) continue;

    merged.computeBoundingBox();
    merged.computeBoundingSphere();

    const mergedMesh = new THREE.Mesh(merged, bucket.material);
    mergedMesh.castShadow = bucket.castShadow;
    mergedMesh.receiveShadow = bucket.receiveShadow;
    mergedMesh.renderOrder = bucket.renderOrder;
    mergedMesh.name = `merged_${landmarkId ?? root.name ?? 'static'}_${groupsMerged}`;
    if (landmarkId) {
      mergedMesh.userData['landmarkId'] = landmarkId;
    }
    mergedMesh.matrixAutoUpdate = false;
    mergedMesh.updateMatrix();

    mergedMeshes.push(mergedMesh);
    for (const mesh of bucket.meshes) {
      removedMeshes.add(mesh);
    }
    groupsMerged++;
  }

  // Track geometries referenced by removed meshes so we only dispose orphaned ones
  const candidateGeoms = new Set<THREE.BufferGeometry>();
  for (const mesh of removedMeshes) {
    candidateGeoms.add(mesh.geometry);
    mesh.parent?.remove(mesh);
  }

  for (const m of mergedMeshes) {
    root.add(m);
  }

  // Dispose source geometries only when no surviving scene object still references them.
  // Check the whole attached tree (not just root) so geometry shared with sibling groups is safe.
  let referenceRoot: THREE.Object3D = root;
  while (referenceRoot.parent) referenceRoot = referenceRoot.parent;

  const survivingGeoms = new Set<THREE.BufferGeometry>();
  referenceRoot.traverse((obj) => {
    const geom = (obj as THREE.Object3D & { geometry?: unknown }).geometry;
    if (geom instanceof THREE.BufferGeometry) {
      survivingGeoms.add(geom);
    }
  });
  for (const geom of candidateGeoms) {
    if (!survivingGeoms.has(geom)) {
      geom.dispose();
    }
  }

  return {
    groupsMerged,
    meshesBefore,
    meshesAfter: meshesBefore - removedMeshes.size + mergedMeshes.length,
  };
}

const PBR_TEXTURE_KEYS = [
  'map',
  'roughnessMap',
  'normalMap',
  'bumpMap',
  'metalnessMap',
  'emissiveMap',
  'aoMap',
  'alphaMap',
] as const;

/**
 * Dispose all geometries, materials, and textures owned inside a root Object3D.
 */
export function disposeSceneResources(root: THREE.Object3D): void {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();
  const shadowTargets = new Set<{ dispose(): void }>();
  const seenValues = new WeakSet<object>();

  const collectTexture = (value: unknown): void => {
    if (value instanceof THREE.Texture) {
      textures.add(value);
      return;
    }
    if (Array.isArray(value)) {
      if (seenValues.has(value)) return;
      seenValues.add(value);
      for (const item of value) {
        collectTexture(item);
      }
    }
  };

  root.traverse((obj) => {
    if (
      obj instanceof THREE.Mesh ||
      obj instanceof THREE.Line ||
      obj instanceof THREE.Points
    ) {
      if (obj.geometry) geometries.add(obj.geometry);
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const mat of mats) {
        if (mat) materials.add(mat);
      }
    } else if (obj instanceof THREE.Sprite) {
      if (obj.material) materials.add(obj.material);
    }

    if (
      obj instanceof THREE.DirectionalLight ||
      obj instanceof THREE.SpotLight ||
      obj instanceof THREE.PointLight
    ) {
      if (obj.shadow.map) shadowTargets.add(obj.shadow.map);
      const mapPass = (obj.shadow as THREE.LightShadow & {
        mapPass?: { dispose(): void } | null;
      }).mapPass;
      if (mapPass) shadowTargets.add(mapPass);
    }
  });

  for (const mat of materials) {
    const record = mat as unknown as Record<string, unknown>;

    // Explicitly cover standard PBR texture slots even if a material/factory
    // defines them non-enumerably or on a prototype.
    for (const key of PBR_TEXTURE_KEYS) {
      collectTexture(record[key]);
    }
    for (const value of Object.values(record)) {
      collectTexture(value);
    }
    if (mat instanceof THREE.ShaderMaterial && mat.uniforms) {
      for (const uniform of Object.values(mat.uniforms)) {
        if (uniform && typeof uniform === 'object' && 'value' in uniform) {
          collectTexture((uniform as { value: unknown }).value);
        }
      }
    }
    mat.dispose();
  }

  for (const tex of textures) {
    tex.dispose();
  }

  for (const target of shadowTargets) {
    target.dispose();
  }

  for (const geom of geometries) {
    geom.dispose();
  }
}
