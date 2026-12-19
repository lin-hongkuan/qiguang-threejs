// 从指定的本地 HumanForge 工作树生成可独立导入的二进制 glTF。
// 不依赖编辑器状态，也不需要在访问栖光时安装或启动角色生成器。
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { MeshoptSimplifier } from "three/addons/libs/meshopt_simplifier.module.js";
import { BufferAttribute, BufferGeometry, DoubleSide, RepeatWrapping, Vector3 } from "three";
import { accessories } from "./wardrobe.mjs";
import { openForge, profiles, revision } from "./forge-source.mjs";

const folder = process.argv[2];
if (!folder) throw new Error("用法：node tools/build-residents.mjs <HumanForge 本地路径>");
const source = join(folder, "assets", "human");
const dst = fileURLToPath(new URL("../assets/people", import.meta.url));
mkdirSync(dst, { recursive: true });
const make = await openForge(folder);
await MeshoptSimplifier.ready;
const expressions = [
  ...["eyeBlink", "eyeWide", "eyeSquint", "browInnerUp", "browOuterUp", "browDown"]
    .flatMap(name => [name + "Left", name + "Right"]),
  "mouthSmile", "mouthFrown", "mouthDimple", "jawOpen",
];

for (const id of Object.keys(profiles)) {
  const model = await make(id);
  accessories(model, id);
  const bytes = pack(model, id);
  writeFileSync(join(dst, id + ".glb"), bytes);
  console.log(id, "GLB", bytes.length, "字节");
}

// 鞋底不跟小腿弯折。鞋面以上四厘米逐渐回到原始权重，袜口仍跟随小腿。
function fixShoes(attrs, bones) {
  const p = attrs.position, j = attrs.skinIndex, w = attrs.skinWeight;
  const left = bones.findIndex(b => b.name.endsWith(":LeftFoot"));
  const right = bones.findIndex(b => b.name.endsWith(":RightFoot"));
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    if (y >= 0.125) continue;
    const foot = p.getX(i) > 0 ? left : right;
    const t = Math.max(0, (y - 0.085) / 0.04), blend = t * t * (3 - 2 * t);
    const influences = new Map([[foot, 1 - blend]]);
    for (let k = 0; k < 4; k++) {
      const b = j.getComponent(i, k);
      influences.set(b, (influences.get(b) || 0) + w.getComponent(i, k) * blend);
    }
    const sorted = [...influences].sort((a, b) => b[1] - a[1]).slice(0, 4);
    const total = sorted.reduce((s, item) => s + item[1], 0);
    for (let k = 0; k < 4; k++) {
      const [bone, weight] = sorted[k] || [0, 0];
      j.setComponent(i, k, weight ? bone : 0);
      w.setComponent(i, k, weight / total);
    }
  }
}

function pack(model, id) {
  const { group, bones } = model;
  group.updateMatrixWorld(true);
  const gltf = {
    asset: { version: "2.0", generator: "栖光 · 双层庭院别墅", copyright: "MakeHuman, MPFB2, CC0 1.0" },
    extensionsUsed: ["EXT_texture_webp"], extensionsRequired: ["EXT_texture_webp"],
    scene: 0, scenes: [{ name: id, nodes: [0] }], nodes: [], skins: [], meshes: [], materials: [],
    images: [], textures: [], samplers: [{ wrapS: 33071, wrapT: 33071 }, { wrapS: 10497, wrapT: 10497 }],
    accessors: [], bufferViews: [], buffers: [],
    extras: { source: "HumanForge " + revision },
  };
  const parts = [], textures = new Map(), cache = new Map();
  let offset = 0;

  function view(array, target, byteStride) {
    const b = Buffer.from(array.buffer, array.byteOffset, array.byteLength);
    const item = { buffer: 0, byteLength: b.length, byteOffset: offset, target, byteStride };
    const padding = (4 - b.length % 4) % 4;
    parts.push(b, Buffer.alloc(padding));
    offset += b.length + padding;
    return gltf.bufferViews.push(item) - 1;
  }
  function bounds(values) {
    const min = [Infinity, Infinity, Infinity], max = min.map(x => -x);
    for (let i = 0; i < values.length; i++) {
      const j = i % 3;
      min[j] = Math.min(min[j], values[i]);
      max[j] = Math.max(max[j], values[i]);
    }
    return { min, max };
  }
  function accessor(array, size, extra, target) {
    const type = size === 16 ? "MAT4" : size === 1 ? "SCALAR" : "VEC" + size;
    const componentType = array instanceof Float32Array ? 5126 : array instanceof Uint16Array ? 5123 : 5121;
    return gltf.accessors.push({
      bufferView: view(array, target), count: array.length / size, componentType, type, ...extra,
    }) - 1;
  }
  function shape(values) {
    // 表情只在少数顶点上有位移，使用 glTF 稀疏访问器，省掉衣物与躯干上的零。
    const indices = [], deltas = [];
    for (let i = 0; i < values.length; i += 3) {
      const x = values[i], y = values[i + 1], z = values[i + 2];
      if (x === 0 && y === 0 && z === 0) continue;
      indices.push(i / 3);
      deltas.push(x, y, z);
    }
    const sparse = indices.length ? {
      count: indices.length,
      indices: { bufferView: view(new Uint16Array(indices)), componentType: 5123 },
      values: { bufferView: view(new Float32Array(deltas)) },
    } : undefined;
    return gltf.accessors.push({ type: "VEC3", componentType: 5126, count: values.length / 3,
      ...bounds(values), sparse }) - 1;
  }
  function texture(t) {
    if (!t) return undefined;
    if (textures.has(t.name)) return { index: textures.get(t.name) };
    const b = readFileSync(join(source, t.name));
    const image = gltf.images.push({ name: t.name, mimeType: "image/webp", bufferView: view(b) }) - 1;
    const index = gltf.textures.push({
      sampler: t.wrapS === RepeatWrapping ? 1 : 0, extensions: { EXT_texture_webp: { source: image } },
    }) - 1;
    textures.set(t.name, index);
    return { index };
  }
  function geometry(mesh) {
    const g = mesh.geometry;
    if (cache.has(g)) return cache.get(g);
    const { position } = g.attributes;
    if (mesh.name.startsWith("clothes-shoes")) fixShoes(g.attributes, bones);
    const remap = new Int32Array(position.count).fill(-1), src = [], triangles = [];
    for (let k = 0; k < g.index.count; k += 3) {
      const v = g.index.array.subarray(k, k + 3);
      // 只留下长裤下方的鞋和袜根，避免袜筒在转身时穿过牛仔裤。
      if (mesh.name === "clothes-shoes01" && v.every(i => position.getY(i) > 0.121)) continue;
      for (const i of v) {
        if (remap[i] < 0) remap[i] = src.push(i) - 1;
        triangles.push(remap[i]);
      }
    }
    if (src.length > 65534) throw new Error("网格超出 16 位索引范围");
    function copy(attr, Type = Float32Array) {
      const array = new Type(src.length * attr.itemSize);
      src.forEach((v, i) => {
        for (let k = 0; k < attr.itemSize; k++) array[i * attr.itemSize + k] = attr.getComponent(v, k);
      });
      return array;
    }
    const attr = g.attributes, pos = copy(position), normal = copy(attr.normal);
    const joints = copy(attr.skinIndex, Uint8Array), weights = copy(attr.skinWeight);
    for (let i = 0; i < weights.length; i += 4) {
      const sum = weights[i] + weights[i+1] + weights[i+2] + weights[i+3];
      for (let j = i; j < i + 4; j++) {
        weights[j] /= sum;
        if (!weights[j]) joints[j] = 0;
      }
    }
    for (let j = 0; j < normal.length; j += 3) {
      const mag = Math.hypot(normal[j], normal[j+1], normal[j+2]);
      if (!mag) normal[j+1] = 1;
      else for (let k = 0; k < 3; k++) normal[j+k] /= mag;
    }
    const uv = copy(attr.uv);
    const attributes = {
      POSITION: accessor(pos, 3, bounds(pos), 34962),
      NORMAL: accessor(normal, 3, null, 34962),
      TEXCOORD_0: accessor(uv, 2, null, 34962),
      JOINTS_0: accessor(joints, 4, null, 34962),
      WEIGHTS_0: accessor(weights, 4, null, 34962),
    };
    if (attr.color) attributes.COLOR_0 = accessor(copy(attr.color), attr.color.itemSize, null, 34962);
    const targets = g.morphAttributes.position && expressions.map(name => {
      const delta = g.morphAttributes.position[mesh.morphTargetDictionary[name]];
      return { POSITION: shape(copy(delta)) };
    });
    const full = new Uint16Array(triangles);
    if (mesh.material.normalMap) {
      const buffer = new BufferGeometry();
      buffer.setIndex(new BufferAttribute(full, 1));
      buffer.setAttribute("position", new BufferAttribute(pos, 3));
      buffer.setAttribute("normal", new BufferAttribute(normal, 3));
      buffer.setAttribute("uv", new BufferAttribute(uv, 2));
      buffer.computeTangents();
      const t = buffer.getAttribute("tangent"), n = new Vector3(), v = new Vector3();
      for (let i = 0; i < t.count; i++) {
        v.fromBufferAttribute(t, i);
        if (v.lengthSq() > 0.999) continue;
        n.fromArray(normal, 3 * i);
        if (Math.abs(n.y) < 0.96) v.set(0, 1, 0);
        else v.set(1, 0, 0);
        v.cross(n).normalize();
        t.setXYZW(i, v.x, v.y, v.z, 1);
      }
      attributes.TANGENT = accessor(t.array, 4, null, 34962);
    }
    const ratio = mesh.name.startsWith("hair-") ? 0.2 : mesh.name.startsWith("clothes-") ? 0.24 : 0.12;
    const target = Math.max(12, Math.floor(full.length * ratio / 3) * 3);
    let [small] = MeshoptSimplifier.simplify(full, pos, 3, target, 0.05, ["Permissive", "Prune"]);
    if (small.length > target * 1.35 || !small.length) {
      const [fast] = MeshoptSimplifier.simplifySloppy(full, pos, 3, null, target, 0.2);
      if (fast.length) small = fast;
    }
    if (!small.length) small = full;
    const info = { attributes, indices: accessor(full, 1, null, 34963), targets,
      extras: { farIndices: accessor(new Uint16Array(small), 1, null, 34963) } };
    cache.set(g, info);
    return info;
  }
  gltf.nodes = bones.map(b => ({
    name: b.name, translation: b.position.toArray(), rotation: b.quaternion.clone().normalize().toArray(),
    children: b.children.length ? b.children.map(child => bones.indexOf(child)) : undefined,
  }));
  const matrices = bones.flatMap(b => b.matrixWorld.clone().invert().toArray());
  gltf.skins.push({ inverseBindMatrices: accessor(new Float32Array(matrices), 16),
    joints: bones.map((_, i) => i), skeleton: 0 });
  for (const m of group.children) {
    const a = m.material;
    const material = gltf.materials.push({
      name: m.name, doubleSided: a.side === DoubleSide, normalTexture: texture(a.normalMap),
      alphaMode: a.transparent ? "BLEND" : a.alphaTest ? "MASK" : "OPAQUE",
      alphaCutoff: a.alphaTest && !a.transparent ? a.alphaTest : undefined,
      pbrMetallicRoughness: { baseColorFactor: [...a.color.toArray(), a.opacity],
        metallicFactor: a.metalness, roughnessFactor: a.roughness, baseColorTexture: texture(a.map) },
      extras: { renderOrder: m.renderOrder, alphaTest: a.alphaTest, depthWrite: a.depthWrite },
    }) - 1;
    const primitive = geometry(m);
    // 发梢的第二道混合由查看器绘制，通用 DCC 中只保留一层发片，避免重叠。
    if (m.userData.softPass) {
      gltf.meshes.at(-1).extras.tips = material;
      continue;
    }
    const mesh = gltf.meshes.push({ name: m.name, primitives: [{ ...primitive, material }],
      extras: { targetNames: primitive.targets ? expressions : undefined } }) - 1;
    gltf.scenes[0].nodes.push(gltf.nodes.push({ name: m.name, skin: 0, mesh }) - 1);
  }
  gltf.buffers.push({ byteLength: offset });
  const json = Buffer.from(JSON.stringify(gltf));
  const body = Buffer.concat([json, Buffer.alloc((4 - json.length % 4) % 4, 32)]);
  const header = Buffer.alloc(20), binary = Buffer.alloc(8);
  header.write("glTF");
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(28 + offset + body.length, 8);
  header.writeUInt32LE(body.length, 12);
  header.write("JSON", 16);
  binary.writeUInt32LE(offset);
  binary.write("BIN", 4);
  return Buffer.concat([header, body, binary, ...parts]);
}
