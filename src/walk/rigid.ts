import * as T from "three/webgpu";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

export function mergeStaticMeshes(
  group: T.Group,
  skipGroups: ReadonlySet<T.Object3D> = new Set(),
): void {
  type Entry = { mesh: T.Mesh; relMatrix: T.Matrix4 };
  type Bucket = {
    mat: T.Material;
    castShadow: boolean;
    receiveShadow: boolean;
    entries: Entry[];
  };

  const buckets = new Map<string, Bucket>();
  const emptyCandidates: T.Group[] = [];
  const sourceGeos = new Set<T.BufferGeometry>();

  const collect = (node: T.Object3D, parentRel: T.Matrix4): void => {
    for (const child of node.children) {
      if (skipGroups.has(child)) continue;
      child.updateMatrix();
      const rel = parentRel.clone().multiply(child.matrix);
      if (child instanceof T.Mesh) {
        if (child instanceof T.InstancedMesh || child instanceof T.SkinnedMesh)
          continue;
        const mat = child.material;
        if (Array.isArray(mat) || mat.transparent) continue;
        const geo = child.geometry;
        if (!geo.attributes.position) continue;
        const key = `${mat.uuid}|${child.castShadow ? 1 : 0}|${child.receiveShadow ? 1 : 0}`;
        let bucket = buckets.get(key);
        if (!bucket) {
          bucket = {
            mat,
            castShadow: child.castShadow,
            receiveShadow: child.receiveShadow,
            entries: [],
          };
          buckets.set(key, bucket);
        }
        bucket.entries.push({ mesh: child, relMatrix: rel });
      } else if (child instanceof T.Group) {
        emptyCandidates.push(child);
        collect(child, rel);
      }
    }
  };

  collect(group, new T.Matrix4());

  for (const { mat, castShadow, receiveShadow, entries } of buckets.values()) {
    if (entries.length < 2) continue;

    let commonAttrs: Set<string> | null = null;
    for (const { mesh } of entries) {
      const names = Object.keys(mesh.geometry.attributes);
      if (commonAttrs === null) {
        commonAttrs = new Set(names);
      } else {
        for (const name of commonAttrs) {
          if (!mesh.geometry.attributes[name]) commonAttrs.delete(name);
        }
      }
    }
    if (!commonAttrs || !commonAttrs.has("position")) continue;

    const prepared: T.BufferGeometry[] = [];
    for (const { mesh, relMatrix } of entries) {
      const src = mesh.geometry;
      const g = src.index ? src.toNonIndexed() : src.clone();
      for (const name of Object.keys(g.attributes)) {
        if (!commonAttrs.has(name)) g.deleteAttribute(name);
      }
      g.applyMatrix4(relMatrix);
      prepared.push(g);
    }

    const mergedGeo = mergeGeometries(prepared, false);
    for (const g of prepared) g.dispose();
    if (!mergedGeo) continue;

    const mergedMesh = new T.Mesh(mergedGeo, mat);
    mergedMesh.castShadow = castShadow;
    mergedMesh.receiveShadow = receiveShadow;
    group.add(mergedMesh);

    for (const { mesh } of entries) {
      mesh.parent?.remove(mesh);
      sourceGeos.add(mesh.geometry);
    }
  }

  for (let i = emptyCandidates.length - 1; i >= 0; i--) {
    const g = emptyCandidates[i]!;
    if (g.children.length === 0) g.parent?.remove(g);
  }

  // Dispose source geometries that are no longer referenced by any remaining mesh.
  // Shared geometries (e.g. boxGeo/cylGeo) may still be used by meshes in other
  // groups or by singleton meshes, so check the whole root before disposing.
  if (sourceGeos.size === 0) return;
  let root: T.Object3D = group;
  while (root.parent) root = root.parent;
  const stillUsed = new Set<string>();
  root.traverse((o) => {
    if (o instanceof T.Mesh) stillUsed.add(o.geometry.uuid);
  });
  for (const g of sourceGeos) {
    if (!stillUsed.has(g.uuid)) g.dispose();
  }
}
