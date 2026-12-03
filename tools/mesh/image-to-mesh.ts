/**
 * Image -> textured GLB on Legion (TRELLIS.2 in ComfyUI), decimated for phones.
 *
 *   node tools/mesh/image-to-mesh.ts <image.png> --out <dir> [--faces 30000] [--seed 42] [--texture 2048] [--upsample 1024]
 *
 * The graph follows the official ComfyUI template "3d_pixal3d_trellis2_image_to_model".
 * The image may have a transparent background; BiRefNet cuts the subject out again anyway.
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { basename, extname, join } from 'node:path';
import { parseArgs } from 'node:util';

type Link = [string, number];
type Value = string | number | boolean | Link;
interface GraphNode { class_type: string; inputs: Record<string, Value> }
interface OutputFile { filename: string; subfolder: string; type: string }
interface HistoryEntry {
  status: { completed: boolean; status_str: string; messages: unknown[] };
  outputs: Record<string, Record<string, (OutputFile | null)[]>>;
}
type InputSpec = [unknown, { default?: Value; options?: unknown[] }?];

const base = process.env.COMFY_URL ?? 'http://legion-michala:8188';
const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    out: { type: 'string', default: 'assets-raw/mesh' },
    faces: { type: 'string', default: '30000' },
    seed: { type: 'string', default: '42' },
    texture: { type: 'string', default: '2048' },
    upsample: { type: 'string', default: '1024' },
  },
});
const image = positionals[0];
if (!image) throw new Error('Usage: image-to-mesh.ts <image.png> --out <dir>');
const name = basename(image, extname(image));
const seed = Number(values.seed);

const form = new FormData();
form.append('image', new Blob([new Uint8Array(await readFile(image))]), `mesh-${name}.png`);
form.append('overwrite', 'true');
const uploaded = await json<{ name: string }>('/upload/image', { method: 'POST', body: form });

const graph: Record<string, GraphNode> = {};
let nextId = 1;
async function node(type: string, inputs: Record<string, Value>): Promise<string> {
  const info = await json<Record<string, { input: { required?: Record<string, InputSpec> } }>>(`/object_info/${type}`);
  const filled: Record<string, Value> = {};
  for (const [key, spec] of Object.entries(info[type]?.input.required ?? {})) {
    if (spec[1]?.default !== undefined) filled[key] = spec[1].default;
  }
  const id = String(nextId++);
  graph[id] = { class_type: type, inputs: { ...filled, ...inputs } };
  return id;
}
const sample = (model: string, stage: string, latent: Link, steps: number, cfg: number, scheduler: string, offset: number) =>
  node('KSampler', { model: [model, 0], positive: [stage, 0], negative: [stage, 1], latent_image: latent, seed: seed + offset, steps, cfg, sampler_name: 'euler', scheduler, denoise: 1 });

const unet = await node('UNETLoader', { unet_name: 'trellis_2_int8_convrot.safetensors', weight_dtype: 'default' });
const shapeVae = await node('VAELoader', { vae_name: 'trellis_2_shape_vae_bf16.safetensors' });
const textureVae = await node('VAELoader', { vae_name: 'trellis_2_texture_vae_bf16.safetensors' });
const vision = await node('CLIPVisionLoader', { clip_name: 'dino_v3_L_naf_fp32.safetensors' });
const matting = await node('LoadBackgroundRemovalModel', { bg_removal_name: 'birefnet.safetensors' });
const source = await node('LoadImage', { image: uploaded.name });
const mask = await node('RemoveBackground', { bg_removal_model: [matting, 0], image: [source, 0] });
const crop = await node('ImageCropToMask', { images: [source, 0], masks: [mask, 0], width: 1024, height: 1024, pad_factor: 1.1 });
const cond = await node('Trellis2Conditioning', { clip_vision_model: [vision, 0], image: [crop, 0] });

const cfgStructure = await node('CFGOverride', { model: [unet, 0], cfg: 1, start_percent: 0.667, end_percent: 1 });
const rescaleStructure = await node('RescaleCFG', { model: [cfgStructure, 0], multiplier: 0.7 });
const structureModel = await node('ModelSamplingSD3', { model: [rescaleStructure, 0], shift: 5 });
const cfgShape = await node('CFGOverride', { model: [unet, 0], cfg: 1, start_percent: 0.769, end_percent: 1 });
const shapeModel = await node('RescaleCFG', { model: [cfgShape, 0], multiplier: 0.5 });

const empty = await node('EmptyTrellis2LatentStructure', {});
const structure = await sample(structureModel, cond, [empty, 0], 12, 7.5, 'normal', 0);
const voxel = await node('VaeDecodeStructureTrellis2', { samples: [structure, 0], vae: [shapeVae, 0], resolution: '32' });
const shapeStage = await node('Trellis2ShapeStage', { positive: [cond, 0], negative: [cond, 1], voxel: [voxel, 0] });
const shape = await sample(shapeModel, shapeStage, [shapeStage, 2], 20, 7.5, 'normal', 1);
const upStage = await node('Trellis2UpsampleStage', { positive: [shapeStage, 0], negative: [shapeStage, 1], shape_latent: [shape, 0], vae: [shapeVae, 0], target_resolution: Number(values.upsample) });
const fine = await sample(shapeModel, upStage, [upStage, 2], 12, 7.5, 'simple', 1);
const dense = await node('VaeDecodeShapeTrellis', { samples: [fine, 0], vae: [shapeVae, 0] });
const textureStage = await node('Trellis2TextureStage', { positive: [upStage, 0], negative: [upStage, 1], shape_latent: [fine, 0] });
const texture = await sample(unet, textureStage, [textureStage, 2], 12, 1, 'normal', 2);
const colors = await node('VaeDecodeTextureTrellis', { samples: [texture, 0], vae: [textureVae, 0], shape_subdivides: [dense, 1] });

// A closed remesh first: decimating the raw surface directly can tear it apart.
const remesh = await node('RemeshMesh', { mesh: [dense, 0], resolution: 512, sign_mode: 'udf', 'sign_mode.qef': false, 'sign_mode.drop_inverted_components': true, 'sign_mode.drop_enclosed_components': false });
const low = await node('DecimateMesh', { mesh: [remesh, 0], target_face_count: Number(values.faces), placement_mode: 'midpoint' });
const smooth = await node('MeshSmoothNormals', { mesh: [low, 0], crease_angle: 180 });
const size = Number(values.texture);
const unwrapped = await node('UnwrapMesh', { mesh: [smooth, 0], segmenter: 'pec', resolution: size, padding: 4, weld_distance: 0.0002 });
const baked = await node('BakeTextureFromVoxel', { mesh: [unwrapped, 0], voxel_colors: [colors, 0], texture_size: size, reference_mesh: [dense, 0] });
const normals = await node('BakeNormalMapFromMesh', { low_poly: [unwrapped, 0], high_poly: [remesh, 0], resolution: size });
const textured = await node('ApplyTextureToMesh', { mesh: [unwrapped, 0], base_color: [baked, 0], metallic: [baked, 1], roughness: [baked, 2], normal_map: [normals, 0] });
const final = await node('MeshSmoothNormals', { mesh: [textured, 0], crease_angle: 180 });
await node('SaveGLB', { mesh: [final, 0], filename_prefix: `appslab-3d/${name}` });

const started = Date.now();
const { prompt_id: id } = await json<{ prompt_id: string }>('/prompt', { method: 'POST', body: JSON.stringify({ prompt: graph }) });
let entry: HistoryEntry | undefined;
while (!entry) {
  await new Promise((done) => setTimeout(done, 3000));
  entry = (await json<Record<string, HistoryEntry>>(`/history/${id}`))[id];
  if (Date.now() - started > 30 * 60_000) throw new Error('Timed out after 30 minutes');
}
if (entry.status.status_str !== 'success') throw new Error(JSON.stringify(entry.status.messages.slice(-1)).slice(0, 2000));

await mkdir(values.out, { recursive: true });
for (const file of Object.values(entry.outputs).flatMap((o) => Object.values(o).flat()).filter((f): f is OutputFile => Boolean(f?.filename?.endsWith('.glb')))) {
  const data = await fetch(`${base}/view?${new URLSearchParams({ filename: file.filename, subfolder: file.subfolder, type: file.type })}`);
  const target = join(values.out, `${name}.glb`);
  await writeFile(target, new Uint8Array(await data.arrayBuffer()));
  await writeFile(join(values.out, `${name}.json`), JSON.stringify({ image, ...values }, null, 2));
  console.log(`${target} (${Math.round((Date.now() - started) / 1000)} s)`);
}

async function json<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(base + path, init);
  if (!response.ok) throw new Error(`${path}: ${response.status} ${(await response.text()).slice(0, 2000)}`);
  return (await response.json()) as T;
}
