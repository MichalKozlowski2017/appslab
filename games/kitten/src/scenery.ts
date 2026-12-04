import { MeshBasicMaterial, type Texture } from 'three';

const SECONDS = 1.6;

/** A picture of the world outside that turns slowly into another one. */
export class Scenery extends MeshBasicMaterial {
  private readonly before: { value: Texture | null } = { value: null };
  private readonly turned = { value: 1 };

  constructor() {
    super({ toneMapped: false });
    this.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, { before: this.before, turned: this.turned });
      shader.fragmentShader = `uniform sampler2D before;\nuniform float turned;\n${shader.fragmentShader}`.replace('#include <map_fragment>', `#include <map_fragment>
#ifdef USE_MAP
  diffuseColor.rgb = mix(texture2D(before, vMapUv).rgb, diffuseColor.rgb, turned);
#endif`);
    };
  }

  change(picture: Texture): void {
    this.before.value?.dispose();
    this.before.value = this.map;
    this.turned.value = this.map ? 0 : 1;
    this.map = picture;
    this.needsUpdate = true;
  }

  update(dt: number): void {
    if (this.turned.value === 1) return;
    this.turned.value = Math.min(1, this.turned.value + dt / SECONDS);
    if (this.turned.value < 1) return;
    this.before.value?.dispose();
    this.before.value = null;
  }
}
