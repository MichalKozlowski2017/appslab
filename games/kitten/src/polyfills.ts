/**
 * Built-ins newer than the oldest WebView the game is built for (Android WebView 89, Safari 15, see vite.config.ts):
 * the build rewrites new syntax, but not missing functions. Imported first in main.ts, before anything calls them.
 * A tester's Android 11 phone with WebView 90 had neither.
 */

// Chrome 98, Safari 15.4. The game only clones plain data (saves, the kitten's life), so JSON is enough.
if (typeof globalThis.structuredClone !== 'function') {
  globalThis.structuredClone = (<T>(value: T): T => (value === undefined ? value : (JSON.parse(JSON.stringify(value)) as T))) as typeof structuredClone;
}

// Chrome 92, Safari 15.4.
function at<T>(this: ArrayLike<T>, index: number): T | undefined {
  const i = Math.trunc(index) || 0;
  return this[i < 0 ? this.length + i : i];
}
const TYPED = [Int8Array, Uint8Array, Uint8ClampedArray, Int16Array, Uint16Array, Int32Array, Uint32Array, Float32Array, Float64Array];
for (const type of [Array, String, ...TYPED]) {
  if (!('at' in type.prototype)) Object.defineProperty(type.prototype, 'at', { value: at, writable: true, configurable: true });
}
