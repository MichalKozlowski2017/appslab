import { BufferAttribute, BufferGeometry, CustomBlending, DstColorFactor, Mesh, OneFactor, ShaderMaterial, ZeroFactor } from 'three';

/** Drawn over everything else in the room. */
export const DUSK_ORDER = 1000;

/** Evening in a lamplit room: the middle of the screen stays bright and warm, the corners sink into violet. */
export class Dusk extends Mesh<BufferGeometry, ShaderMaterial> {
  constructor() {
    const geometry = new BufferGeometry();
    // One triangle covers the whole screen.
    geometry.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    super(geometry, new ShaderMaterial({
      uniforms: { strength: { value: 0 } },
      vertexShader: 'varying vec2 at; void main() { at = position.xy; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: `
        uniform float strength;
        varying vec2 at;
        void main() {
          float far = smoothstep(0.35, 1.5, length((at - vec2(0.0, -0.12)) * vec2(0.95, at.y > -0.12 ? 0.8 : 1.0)));
          // Grain hides the steps of a long, dim gradient.
          float grain = (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 128.0;
          vec3 shade = mix(vec3(1.0, 0.97, 0.91), vec3(0.42, 0.3, 0.56), far);
          gl_FragColor = vec4(mix(vec3(1.0), shade, strength) + grain * strength, 1.0);
        }`,
      transparent: true, depthTest: false, depthWrite: false,
      blending: CustomBlending, blendSrc: DstColorFactor, blendDst: ZeroFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor,
    }));
    this.frustumCulled = false;
    this.renderOrder = DUSK_ORDER;
  }

  /** A finger goes through it. */
  override raycast(): void {}

  /** 0 in daylight, 1 in the evening. */
  set strength(value: number) {
    this.material.uniforms.strength!.value = value;
    this.visible = value > 0.01;
  }
}
