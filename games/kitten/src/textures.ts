import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, SRGBColorSpace } from 'three';

/**
 * Draws on a canvas and hands over plain pixels. Uploading the canvas itself gave transparent textures
 * on a real iPhone (lesson code-01).
 */
export function paintTexture(size: number, paint: (ctx: CanvasRenderingContext2D) => void, repeat?: [number, number]): DataTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  paint(ctx);
  const texture = new DataTexture(ctx.getImageData(0, 0, size, size).data, size, size);
  texture.colorSpace = SRGBColorSpace;
  texture.generateMipmaps = true;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.magFilter = LinearFilter;
  texture.anisotropy = 8;
  if (repeat) {
    texture.wrapS = texture.wrapT = RepeatWrapping;
    texture.repeat.set(...repeat);
  }
  texture.needsUpdate = true;
  return texture;
}
