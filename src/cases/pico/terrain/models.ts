import { BufferAttribute, InstancedBufferGeometry } from 'three';
import { download } from './download';

/** Rocks, wood, shrubs and camp objects scanned from real ones. */
export type ScanName =
  | 'boulder' | 'slab' | 'moss0' | 'moss1' | 'moss2' | 'moss3' | 'moss4' | 'moss5' | 'stone'
  | 'stump' | 'trunk' | 'branch0' | 'branch1' | 'branch2' | 'shrub0' | 'shrub1' | 'shrub2' | 'shrub3'
  | 'firepit' | 'table' | 'bucket' | 'pot'
  /** What the summit is made of: ten metres of jointed cliff and more, a boulder red with lichen, and finer copies of `boulder` and `slab`. */
  | 'wall' | 'crag' | 'redrock' | 'block' | 'shelf';
export type ModelName = 'bust' | ScanName;

export interface Model {
  position: Float32Array;
  normal: Float32Array;
  /** Place in the scan's own picture. */
  uv: Float32Array;
  /** Which picture of scans.webp each vertex wears. */
  layer: Float32Array;
  index: Uint16Array;
}

type Header = Record<ModelName, { at: number; vertices: number; indices: number; faces: number; low: number[]; size: number[]; uv: number[] }>;

/** Shapes packed as whole numbers. Metres, standing on the ground. */
export async function loadModels(): Promise<Record<ModelName, Model>> {
  const [header, bytes] = await Promise.all([
    download('models.json').then(async (blob) => JSON.parse(await blob.text()) as Header),
    download('models.bin').then(unzip),
  ]);
  const unpack = ({ at, vertices, indices, faces, low, size, uv: span }: Header[ModelName]): Model => {
    const place = new Uint16Array(bytes, at, vertices * 3);
    const picture = new Uint16Array(bytes, at + vertices * 6, vertices * 2);
    const facing = new Int8Array(bytes, at + vertices * 10, vertices * 4);
    const position = new Float32Array(vertices * 3);
    const normal = new Float32Array(vertices * 3);
    const uv = new Float32Array(vertices * 2);
    const layer = new Float32Array(vertices);
    for (let i = 0; i < vertices; i++) {
      for (let k = 0; k < 3; k++) {
        position[i * 3 + k] = low[k]! + (size[k]! * place[i * 3 + k]!) / 65535;
        normal[i * 3 + k] = facing[i * 4 + k]! / 127;
      }
      for (let k = 0; k < 2; k++) uv[i * 2 + k] = span[k]! + (span[k + 2]! * picture[i * 2 + k]!) / 65535;
      layer[i] = facing[i * 4 + 3]!;
    }
    return { position, normal, uv, layer, index: new Uint16Array(bytes, faces, indices) };
  };
  return Object.fromEntries(Object.entries(header).map(([name, entry]) => [name, unpack(entry)])) as Record<ModelName, Model>;
}

async function unzip(blob: Blob): Promise<ArrayBuffer> {
  // Some servers unpack .gz files on the way out.
  const [first, second] = new Uint8Array(await blob.slice(0, 2).arrayBuffer());
  if (first !== 0x1f || second !== 0x8b) return blob.arrayBuffer();
  return new Response(blob.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}

export function modelGeometry(model: Model): InstancedBufferGeometry {
  const geometry = new InstancedBufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(model.position, 3));
  geometry.setAttribute('normal', new BufferAttribute(model.normal, 3));
  geometry.setAttribute('uv', new BufferAttribute(model.uv, 2));
  geometry.setAttribute('layer', new BufferAttribute(model.layer, 1));
  geometry.setIndex(new BufferAttribute(model.index, 1));
  return geometry;
}
