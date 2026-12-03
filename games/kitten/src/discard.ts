import type { BufferGeometry, Material, Mesh, Object3D, Texture } from 'three';

/** Takes something out of the scene for good and frees what it held on the graphics card. Not for shared geometry or materials. */
export function discard(object: Object3D): void {
  object.removeFromParent();
  object.traverse((o) => {
    const { geometry, material } = o as Partial<Pick<Mesh, 'geometry' | 'material'>>;
    (geometry as BufferGeometry | undefined)?.dispose();
    for (const m of [material ?? []].flat() as (Material & { map?: Texture | null })[]) {
      m.map?.dispose();
      m.dispose();
    }
  });
}
