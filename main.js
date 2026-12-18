import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import {
  createIcons,
  House,
  ShieldCheck,
  Wind,
  Leaf,
  Lightbulb,
  Boxes,
  Sun,
  RotateCcw,
  Maximize,
  Axis3d,
  Scan,
  Armchair,
  Layers,
  Tags,
  X,
} from "lucide";
const $ = (s) => document.querySelector(s),
  V = (...a) => new T.Vector3(...a),
  pi = Math.PI;
const scene = new T.Scene(),
  cam = new T.PerspectiveCamera(32, 1, 0.05, 200),
  r = new T.WebGLRenderer({
    alpha: true,
    antialias: true,
    preserveDrawingBuffer: true,
  });
document.body.prepend(r.domElement);
const orbit = new OrbitControls(cam, r.domElement);
orbit.maxPolarAngle = pi * 0.495;
orbit.minDistance = 1;
orbit.maxDistance = 44;
orbit.enableDamping = true;
let eco = false;
r.shadowMap.enabled = true;
r.shadowMap.type = T.PCFShadowMap;
r.shadowMap.autoUpdate = false;
const sun = new T.DirectionalLight(0xffedd3, 2),
  sky = new T.HemisphereLight(0xfffaff, 0xc5c1ae, 1.8);
sun.castShadow = true;
Object.assign(sun.shadow.camera, {
  left: -12,
  right: 12,
  top: 12,
  bottom: -12,
  near: 0.1,
  far: 60,
});
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.normalBias = 0.022;
sun.shadow.bias = -0.00025;
scene.add(sun, sky);
let seed = 124,
  rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const white = 0xfff8e8,
  oak = 0xb7794f,
  dark = 0x293735,
  green = 0x447c69,
  brass = 0xbb8a49;
const solid = new T.MeshLambertMaterial({ vertexColors: true });
const glass = new T.MeshStandardMaterial({
  color: 0x94cfd7,
  transparent: true,
  opacity: 0.32,
  depthWrite: false,
  side: T.DoubleSide,
});
const group = (name, parent = scene) => {
  let g = new T.Group();
  g.name = name;
  parent.add(g);
  return g;
};
let obj = group("庭院"),
  roof = group("屋顶光伏"),
  front = group("南立面"),
  lights = [],
  rooms = [],
  flows = [];
function mesh(geo, c, x, y, z, p = obj) {
  let m = new T.Mesh(geo, c.isMaterial ? c : solid);
  m.position.set(x, y, z);
  p.add(m);
  if (!c.isMaterial) {
    let col = new T.Color(c),
      a = [];
    for (let i = 0; i < geo.attributes.position.count; i++)
      a.push(col.r, col.g, col.b);
    geo.setAttribute("color", new T.Float32BufferAttribute(a, 3));
  }
  m.castShadow = m.receiveShadow = c !== glass;
  return m;
}
function box(x, y, z, w, h, d, c, b = 0, p = obj) {
  return mesh(
    b ? new RoundedBoxGeometry(w, h, d, 1, b) : new T.BoxGeometry(w, h, d),
    c,
    x,
    y,
    z,
    p,
  );
}
function oval(x, y, z, w, h, d, c, p = obj) {
  let m = mesh(new T.SphereGeometry(1, 12, 8), c, x, y, z, p);
  m.scale.set(w, h, d);
  return m;
}
function cyl(x, y, z, a, h, c, b = a, p = obj) {
  return mesh(new T.CylinderGeometry(a, b, h, 16), c, x, y, z, p);
}
function rod(a, b, w, c, p = obj) {
  a = V(...a);
  b = V(...b);
  let m = cyl(...a.clone().lerp(b, 0.5).toArray(), w, a.distanceTo(b), c, w, p);
  m.quaternion.setFromUnitVectors(V(0, 1, 0), b.sub(a).normalize());
  return m;
}
// 每一类静态物体合并为一个可拾取网格
function batch(g) {
  const list = g.children.filter((m) => m.material === solid);
  if (list.length < 2) return;
  const geos = list.map((m) => {
    m.updateMatrix();
    let geo = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry;
    geo.applyMatrix4(m.matrix);
    g.remove(m);
    return geo;
  });
  const m = new T.Mesh(mergeGeometries(geos), solid);
  m.castShadow = m.receiveShadow = true;
  g.add(m);
}
function part(name) {
  obj = group(name);
  return obj;
}
function plant(x, y, z, s) {
  cyl(x, y + 0.17 * s, z, 0.21 * s, 0.34 * s, white, 0.15 * s);
  cyl(x, y + 0.34 * s, z, 0.19 * s, 0.01, 0x553c28);
  for (let i = 0; i < 11; i++) {
    let a = i * 2.4,
      k = (0.2 + 0.08 * rand()) * s,
      u = Math.sin(a) * k,
      v = Math.cos(a) * k,
      h = (0.55 + rand() * 0.45) * s;
    rod([x, y + 0.33 * s, z], [x + u, y + h, z + v], 0.009 * s, green);
    let leaf = oval(
      x + u,
      y + h,
      z + v,
      0.105 * s,
      0.24 * s,
      0.05 * s,
      [0x326345, 0x57863f, 0x8aa552][i % 3],
    );
    leaf.rotation.order = "YXZ";
    leaf.rotation.set(0.95, a, 0);
  }
}
// 场地、步道、植被
box(0, -0.62, 0, 16.6, 0.6, 12.6, 0xf4efde, 0.23);
box(0, -0.34, 0, 16.52, 0.18, 12.52, 0x95b571, 0.09);
box(0, -0.16, 0, 12.4, 0.32, 8.4, 0xd1c7af, 0.04);
for (let i = 0; i < 4; i++)
  box(0, -0.05 - i * 0.05, 4.42 + i * 0.48, 2.1, 0.1, 0.43, white, 0.025);
for (let i = 0; i < 8; i++)
  box(6.95, -0.214, -3.1 + i * 0.97, 1.05, 0.08, 0.8, 0xe9e4cd, 0.05);
for (let i = 0; i < 21; i++)
  box(3.72, -0.126, 4.24 + i * 0.077, 4.7, 0.13, 0.073, oak);
function tree(x, z, s) {
  cyl(x, s * 0.65 - 0.25, z, 0.075 * s, 1.4 * s, 0x694831, 0.13 * s);
  for (let i = 0; i < 10; i++) {
    let a = i * 2.4,
      k = rand() * 0.6 * s,
      u = x + k * Math.sin(a),
      v = z + k * Math.cos(a),
      y = (1.5 + rand() * 0.96) * s;
    rod([x, 0.6 * s, z], [u, y, v], 0.04 * s, 0x694831);
    let m = mesh(
      new T.DodecahedronGeometry((0.46 + 0.26 * rand()) * s, 1),
      [0x699749, 0x427451, 0x8aab4c, 0x588947][i % 4],
      u,
      y,
      v,
    );
    m.rotation.y = a;
    m.scale.y = 1.2;
  }
}
for (let a of [
  [-7, 3, 1.1],
  [-7, -3.6, 1.5],
  [-5, -5, 1.1],
  [6.9, -4.86, 1.42],
  [7.36, 5.35, 0.86],
  [2, -5.25, 1.3],
])
  tree(...a);
for (let i = 0; i < 110; i++) {
  let x = rand() * 15 - 7.5,
    z = i < 45 ? -5.35 : i < 73 ? 5.39 : rand() * 10 - 5;
  if (i >= 73) x = -7.42;
  if (z > 4 && x > -1.6 && x < 6.5) continue;
  let s = 0.17 + 0.34 * rand();
  mesh(
    new T.DodecahedronGeometry(s, 0),
    [0x45815a, 0x7c9e42, 0xb3c557][i % 3],
    x,
    -0.13,
    z + rand() * 0.56,
  );
  if (i % 3 === 0)
    for (let j = 0; j < 5; j++)
      oval(
        x + rand() * 0.4 - 0.2,
        s - 0.12,
        z + 0.22 + rand() * 0.18,
        0.052,
        0.065,
        0.05,
        j % 2 ? white : 0xffae50,
      );
}
// 程序木地板和瓷砖
part("橡木地板");
for (let j = 0; j < 40; j++) {
  let x = -6;
  while (x < 5.999) {
    let w = Math.min(6 - x, x === -6 ? 0.4 + rand() * 2 : 2.4);
    box(
      x + w / 2,
      0.012,
      -3.9 + j * 0.2,
      w - 0.004,
      0.024,
      0.196,
      [0xdfb789, 0xe7c398, 0xe1b885, 0xeacaa8, 0xd9ad7d][
        Math.floor(rand() * 5)
      ],
    );
    x += w;
  }
}
part("建筑围护");
for (let i = 0; i < 14; i++)
  for (let j = 0; j < 8; j++)
    box(
      -5.75 + i * 0.5,
      0.031,
      -3.75 + j * 0.5,
      0.494,
      0.014,
      0.494,
      i < 8 ? 0xe2decd : 0xaabbb6,
    );
function wall(x, z, w, d, h = 2.85, p = obj) {
  box(x, h / 2, z, w, h, d, 0xf8f1df, 0, p);
  box(x, h, z, w + 0.012, 0.044, d + 0.012, 0x52635d, 0, p);
}
function windowWall(x, z, w, p) {
  if (p === front) box(x, 0.505, z, w, 0.39, 0.16, white, 0, p);
  else wall(x, z, w, 0.16, 0.7, p);
  box(x, 2.68, z, w, 0.34, 0.16, white, 0, p);
  box(x, 1.6, z, w, 1.8, 0.025, glass, 0, p);
  for (let i = -2; i <= 2; i++)
    box(x + (i * w) / 4, 1.61, z, 0.058, 1.82, 0.12, dark, 0, p);
  for (let y of [0.75, 2.49]) box(x, y, z, w, 0.07, 0.21, dark, 0, p);
}
for (let [x, w] of [
  [-5.6, 0.8],
  [-1.9, 1.6],
  [1.1, 1.4],
  [5.5, 1],
])
  wall(x, -4, w, 0.16);
for (let [x, w] of [
  [-3.95, 2.5],
  [-0.35, 1.5],
  [3.4, 3.2],
])
  windowWall(x, -4, w, obj);
for (let x of [-6, 6]) {
  wall(x, -2, 0.16, 4);
  wall(x, 2, 0.16, 4, 1.08);
  box(x, 1.965, 2, 0.16, 1.77, 4, white, 0, front);
}
for (let x of [-2, 1]) wall(x, -2, 0.14, 3.86);
for (let [x, w] of [
  [-1.2, 1.6],
  [0.88, 0.24],
  [1.24, 0.48],
  [4.3, 3.4],
])
  wall(x, 0, w, 0.14, 1.12);
for (let [x, w] of [
  [-1.2, 1.6],
  [0.88, 0.24],
  [1.24, 0.48],
  [4.3, 3.4],
])
  box(x, 1.985, 0, w, 1.73, 0.14, white, 0, front);
for (let x of [0.18, 2.04]) box(x, 2.59, 0, 1.16, 0.52, 0.14, white, 0, front);
for (let x of [-3.34, 3.34]) windowWall(x, 4, 5.32, front);
box(0, 1.43, 4, 1.36, 2.86, 0.14, oak, 0, front);
box(0.46, 1.1, 4.1, 0.055, 0.52, 0.07, brass, 0, front);
for (let x of [-3.34, 3.34]) box(x, 0.16, 4, 5.32, 0.29, 0.16, white);
// 光伏阵列
box(0, 3, 0, 12.6, 0.25, 8.6, white, 0.04, roof);
box(0, 3.14, 0, 12.26, 0.06, 8.26, 0x647875, 0, roof);
for (let x of [-4.4, -2.2, 0, 2.2, 4.4])
  for (let z of [-2.6, 0, 2.6]) {
    box(x, 3.21, z, 2.09, 0.1, 2.38, 0xbdcbd0, 0, roof);
    for (let i = -2; i <= 2; i++)
      for (let j = 0; j < 6; j++)
        box(
          x + i * 0.405,
          3.27,
          z + (j - 2.5) * 0.383,
          0.389,
          0.025,
          0.368,
          0x213e61,
          0,
          roof,
        );
  }
// 客厅
part("客厅 · 组合沙发");
box(-3.24, 0.045, 2, 4.05, 0.04, 3.12, 0xf8edcf, 0.02);
for (let j of [-1, 1])
  for (let i = 0; i < 5; i++)
    box(-3.24, 0.067, 2 + j * (1.29 + i * 0.05), 3.98, 0.004, 0.018, 0xb58751);
box(-1.96, 0.24, 2.02, 1.11, 0.34, 3.09, 0x477765, 0.1);
box(-1.49, 0.66, 2.02, 0.24, 0.84, 3.06, green, 0.095);
for (let z of [1.09, 2, 2.91]) {
  box(-2.07, 0.49, z, 0.88, 0.26, 0.89, 0x79a58d, 0.1);
  box(-1.73, 0.82, z, 0.25, 0.61, 0.88, 0x78a38a, 0.1).rotation.z = -0.16;
}
for (let z of [0.57, 3.47]) box(-1.99, 0.53, z, 1.1, 0.67, 0.22, green, 0.085);
for (let z of [0.92, 3.12])
  box(
    -2,
    0.867,
    z,
    0.23,
    0.54,
    0.53,
    z < 2 ? 0xea9846 : white,
    0.11,
  ).rotation.set(0.18, 0, -0.28);
part("客厅 · 茶几");
for (let [x, z, s, h] of [
  [-3.7, 1.67, 0.62, 0.43],
  [-3.44, 2.65, 0.42, 0.32],
]) {
  cyl(x, h / 2, z, s * 0.47, h, oak);
  cyl(x, h, z, s, 0.075, white);
  cyl(x, h + 0.08, z, 0.15, 0.09, 0xa95f36);
}
plant(-3.91, 0.47, 1.95, 0.39);
part("客厅 · 影音系统");
box(-5.78, 1.32, 1.95, 0.24, 2.64, 3.16, oak);
for (let i = 0; i < 38; i++)
  box(-5.64, 1.32, 0.45 + i * 0.081, 0.055, 2.64, 0.038, 0xd69f68);
box(-5.58, 1.42, 1.94, 0.08, 1.22, 2.18, dark, 0.03);
const tv = new T.MeshStandardMaterial({ color: 0x192630 });
box(-5.535, 1.42, 1.94, 0.014, 1.13, 2.09, tv);
box(-5.39, 0.267, 1.95, 0.58, 0.48, 3.19, white, 0.035);
for (let i = 0; i < 4; i++)
  box(-5.09, 0.27, 0.765 + i * 0.79, 0.03, 0.4, 0.77, oak);
plant(-5.32, 0.51, 3.17, 0.55);
plant(-5.34, 0.03, -0.23, 1.23);
// ROOMS
{
  // 室内陈设。坐标采用米，橡木地板、瓷砖、露台标高各不相同。
  const ash = 0xd6ae7d,
    walnut = 0x845334,
    ink = 0x283339,
    jade = 0x537d71,
    celadon = 0x9eb9ac,
    pearl = 0xf7f1df,
    clay = 0xc67247,
    steel = 0xa7b7b8;
  function mug(x, y, z, c) {
    cyl(x, y + 0.055, z, 0.045, 0.11, c, 0.038);
    cyl(x, y + 0.111, z, 0.037, 0.002, 0x664434);
    mesh(new T.TorusGeometry(0.032, 0.006, 6, 12), c, x + 0.045, y + 0.055, z);
  }
  function faucet(x, y, z, h = 0.31) {
    rod([x, y, z], [x, y + h, z], 0.016, steel);
    rod([x, y + h, z], [x, y + h, z + 0.16], 0.016, steel);
    rod([x, y + h, z + 0.16], [x, y + h - 0.05, z + 0.16], 0.016, steel);
  }
  // L 形操作台，门扇按模块排布
  part("厨房 · 橱柜与水槽");
  box(-4.4, 0.463, -3.55, 2.92, 0.85, 0.625, jade);
  box(-5.55, 0.463, -2.09, 0.61, 0.85, 2.28, jade);
  for (let i = 0; i < 5; i++) {
    let x = -5.52 + i * 0.565;
    box(x, 0.494, -3.22, 0.55, 0.78, 0.035, green, 0.012);
    box(x, 0.82, -3.19, 0.22, 0.021, 0.03, brass);
  }
  for (let i = 0; i < 4; i++) {
    let z = -2.945 + i * 0.57;
    box(-5.226, 0.494, z, 0.035, 0.78, 0.555, green, 0.012);
    box(-5.195, 0.82, z, 0.031, 0.021, 0.2, brass);
  }
  box(-4.4, 0.903, -3.54, 2.98, 0.055, 0.69, pearl, 0.014);
  box(-5.55, 0.903, -2.06, 0.68, 0.055, 2.27, pearl, 0.014);
  box(-4.22, 0.936, -3.52, 0.82, 0.014, 0.457, steel, 0.007);
  box(-4.22, 0.944, -3.52, 0.74, 0.006, 0.398, 0x64777b);
  cyl(-4.36, 0.949, -3.52, 0.047, 0.005, dark);
  faucet(-4.22, 0.93, -3.804);
  plant(-4.96, 0.931, -3.58, 0.6);
  for (let i = 0; i < 3; i++) {
    const x = -3.55 + 0.18 * i,
      h = 0.16 + 0.056 * i;
    cyl(x, 0.93 + h / 2, -3.655, 0.073, h, i === 1 ? clay : pearl);
    cyl(x, 0.94 + h, -3.655, 0.076, 0.02, oak);
  }
  part("厨房 · 双门冰箱");
  box(-2.51, 1.057, -3.56, 0.794, 2.035, 0.69, steel, 0.045);
  for (let i of [-1, 1]) {
    box(-2.51 + i * 0.196, 1.07, -3.182, 0.384, 1.947, 0.067, 0xdbe1dd, 0.027);
    box(-2.51 + i * 0.039, 1.09, -3.124, 0.025, 0.69, 0.049, ink, 0.012);
  }
  box(-2.691, 1.502, -3.142, 0.18, 0.232, 0.023, dark, 0.01);
  for (let i = 0; i < 3; i++)
    box(-2.729 + i * 0.04, 1.56, -3.128, 0.023, 0.014, 0.006, 0x86e9e0);
  part("厨房 · 双头灶");
  box(-5.55, 0.95, -2.24, 0.503, 0.038, 0.94, ink, 0.014);
  for (let z of [-2.45, -2.03]) {
    cyl(-5.55, 0.973, z, 0.177, 0.009, steel);
    cyl(-5.55, 0.979, z, 0.165, 0.01, 0x18212a);
    cyl(-5.55, 0.989, z, 0.098, 0.011, 0x4c5a5f);
    cyl(-5.345, 0.98, z, 0.029, 0.032, steel);
  }
  box(-5.72, 2.238, -2.24, 0.37, 1.06, 0.44, steel, 0.028);
  box(-5.595, 1.717, -2.24, 0.634, 0.118, 1.062, dark, 0.036);
  for (let z of [-3.234, -1.34]) {
    box(-5.69, 2.23, z, 0.424, 1.055, 0.715, ash, 0.012);
    box(-5.462, 2.23, z, 0.03, 1.04, 0.703, oak, 0.012);
    box(-5.437, 1.764, z, 0.032, 0.018, 0.234, brass);
  }
  part("厨房 · 备餐岛台");
  box(-3.253, 0.459, -0.54, 2.095, 0.842, 0.649, oak, 0.012);
  for (let i = 0; i < 31; i++)
    box(-4.265 + 0.0675 * i, 0.462, -0.205, 0.042, 0.8, 0.023, ash);
  box(-3.25, 0.916, -0.54, 2.246, 0.078, 0.79, pearl, 0.025);
  box(-3.94, 0.968, -0.609, 0.503, 0.026, 0.32, ash, 0.013);
  for (let i = 0; i < 3; i++)
    oval(
      -4.082 + i * 0.12,
      1.035,
      -0.62,
      0.052,
      0.054,
      0.051,
      i % 2 ? 0xfcbb3e : 0xbc503a,
    );
  mug(-2.755, 0.955, -0.524, jade);
  mug(-2.528, 0.955, -0.64, clay);
  // 干湿分区与扶手
  part("卫浴 · 玻璃淋浴间");
  box(-0.495, 0.067, -3.278, 2.787, 0.058, 1.225, 0xdfebe7, 0.028);
  box(-1.035, 1.111, -2.682, 1.758, 2.031, 0.022, glass);
  for (let x of [-1.91, -0.156])
    box(x, 1.111, -2.682, 0.031, 2.046, 0.035, dark);
  box(-1.034, 2.124, -2.682, 1.8, 0.03, 0.036, dark);
  for (let i = 0; i < 6; i++)
    box(-0.56 + 0.044 * i, 0.098, -3.538, 0.02, 0.003, 0.168, ink);
  rod([-1.827, 0.994, -3.346], [-1.827, 2.23, -3.346], 0.023, steel);
  rod([-1.827, 2.23, -3.346], [-1.387, 2.23, -3.346], 0.023, steel);
  cyl(-1.387, 2.192, -3.346, 0.168, 0.047, dark);
  box(-1.813, 0.98, -3.346, 0.223, 0.104, 0.346, steel, 0.031);
  rod([0.843, 0.911, -3.64], [0.843, 0.911, -2.94], 0.023, brass);
  for (let z of [-3.64, -2.94])
    rod([0.843, 0.911, z], [0.93, 0.911, z], 0.023, brass);
  part("卫浴 · 坐便器");
  box(-1.794, 0.435, -2.047, 0.254, 0.793, 0.467, white, 0.055);
  cyl(-1.785, 0.839, -2.047, 0.047, 0.016, steel);
  oval(-1.446, 0.238, -2.047, 0.323, 0.23, 0.2, white);
  oval(-1.426, 0.445, -2.047, 0.331, 0.051, 0.228, pearl);
  part("卫浴 · 镜柜与洗手池");
  box(-1.608, 0.509, -0.766, 0.621, 0.684, 1.246, jade, 0.032);
  box(-1.602, 0.88, -0.766, 0.651, 0.06, 1.283, white, 0.02);
  for (let i of [-1, 1]) {
    box(-1.284, 0.52, -0.766 + i * 0.307, 0.032, 0.651, 0.59, celadon, 0.016);
    box(-1.259, 0.713, -0.766 + i * 0.077, 0.029, 0.16, 0.023, brass);
  }
  oval(-1.52, 0.948, -0.771, 0.199, 0.104, 0.307, white);
  oval(-1.52, 1.01, -0.771, 0.165, 0.054, 0.264, 0xbcd1cd);
  rod([-1.842, 0.91, -0.771], [-1.842, 1.187, -0.771], 0.017, steel);
  rod([-1.842, 1.187, -0.771], [-1.634, 1.187, -0.771], 0.017, steel);
  for (let [x, rad, col] of [
    [-1.888, 0.445, brass],
    [-1.864, 0.417, 0xbcd8da],
  ])
    cyl(x, 1.754, -0.771, rad, 0.038, col).rotation.z = pi / 2;
  plant(-1.64, 0.91, -1.247, 0.362);
  box(0.167, 0.049, -1.287, 0.931, 0.02, 1.52, pearl, 0.01);
  for (let i of [-1, 1])
    for (let j = 0; j < 3; j++)
      box(
        0.167,
        0.06,
        -1.287 + i * (0.563 + j * 0.05),
        0.923,
        0.002,
        0.023,
        jade,
      );
  // 主卧。软包床头、被褥和叠毯
  part("卧室 · 双人床");
  box(4.07, 0.039, -1.975, 3.093, 0.03, 3.021, 0xf7e4c8, 0.015);
  for (let i = 0; i < 5; i++)
    box(2.61 + i * 0.052, 0.056, -1.975, 0.023, 0.004, 2.997, 0xc59368);
  box(4.661, 0.177, -1.975, 2.216, 0.245, 1.994, oak, 0.065);
  box(4.661, 0.414, -1.975, 2.155, 0.26, 1.952, white, 0.102);
  box(5.8, 0.627, -1.975, 0.209, 1.2, 2.089, 0x976541, 0.076);
  for (let i = 0; i < 6; i++)
    box(5.653, 0.845, -2.822 + i * 0.339, 0.128, 0.691, 0.33, 0xd8a878, 0.055);
  box(4.252, 0.553, -1.975, 1.51, 0.197, 2.04, 0xf5ede0, 0.096);
  box(4.856, 0.658, -1.975, 0.341, 0.086, 2.043, 0xe3d3b5, 0.042);
  for (let i of [-1, 1]) {
    box(
      5.314,
      0.71,
      -1.975 + i * 0.476,
      0.534,
      0.232,
      0.893,
      white,
      0.112,
    ).rotation.z = 0.236;
    box(
      5.087,
      0.823,
      -1.975 + i * 0.392,
      0.231,
      0.392,
      0.583,
      i < 0 ? clay : jade,
      0.106,
    ).rotation.z = -0.253;
    box(4.061, 0.505, -1.975 + i * 1.036, 0.593, 0.371, 0.069, jade, 0.034);
  }
  box(4.061, 0.67, -1.975, 0.593, 0.053, 2.104, jade, 0.026);
  for (let i of [-1, 1])
    for (let j = 0; j < 3; j++)
      box(
        4.061 + i * (0.186 + j * 0.042),
        0.698,
        -1.975,
        0.016,
        0.004,
        2.075,
        celadon,
      );
  part("卧室 · 床头灯与边柜");
  for (let z of [-3.398, -0.55]) {
    box(5.555, 0.303, z, 0.591, 0.55, 0.589, oak, 0.041);
    for (let h of [0.194, 0.434]) {
      box(5.25, h, z, 0.033, 0.231, 0.531, ash, 0.015);
      rod([5.239, h, z], [5.199, h, z], 0.026, brass);
    }
    cyl(5.544, 0.594, z, 0.11, 0.032, brass);
    cyl(5.544, 0.731, z, 0.016, 0.264, brass);
    cyl(5.544, 0.998, z, 0.147, 0.29, 0xffdda2, 0.216);
  }
  part("卧室 · 衣柜");
  box(1.392, 1.246, -2.443, 0.619, 2.444, 2.78, oak, 0.019);
  for (let i = 0; i < 6; i++) {
    let z = -3.593 + i * 0.46;
    box(1.727, 1.28, z, 0.043, 2.353, 0.45, pearl, 0.012);
    box(1.77, 1.18, z + (i % 2 ? -0.182 : 0.182), 0.031, 0.591, 0.022, brass);
  }
  part("卧室 · 窗帘");
  for (let x of [2.073, 4.796])
    for (let i = 0; i < 6; i++)
      cyl(
        x + i * 0.063,
        1.366,
        -3.793 + (i % 2) * 0.042,
        0.045,
        2.626,
        i % 2 ? 0xe0cca5 : 0xf8eacd,
      );
  rod([1.86, 2.716, -3.784], [5.212, 2.716, -3.784], 0.024, brass);
  plant(4.537, 0.024, -3.482, 0.67);
  // 餐椅与露台椅共用框架，局部 +Z 指向椅背
  function chair(x, y, z, a, c) {
    const p = (u, v, w) => [
      x + u * Math.cos(a) + w * Math.sin(a),
      y + v,
      z + w * Math.cos(a) - u * Math.sin(a),
    ];
    for (let i of [-1, 1]) {
      for (let j of [-1, 1])
        rod(
          p(0.204 * i, 0, 0.207 * j),
          p(0.178 * i, 0.433, 0.173 * j),
          0.024,
          walnut,
        );
      rod(
        p(i * 0.191, 0.411, 0.194),
        p(i * 0.212, 0.858, 0.267),
        0.022,
        walnut,
      );
    }
    box(...p(0, 0.411, 0), 0.476, 0.055, 0.465, oak, 0.025).rotation.y = a;
    box(...p(0, 0.476, 0), 0.481, 0.085, 0.456, c, 0.042).rotation.y = a;
    box(...p(0, 0.806, 0.258), 0.503, 0.227, 0.079, c, 0.038).rotation.set(
      -0.139,
      a,
      0,
      "YXZ",
    );
  }
  part("餐厅 · 四人餐桌");
  for (let i of [-1, 1])
    for (let j of [-1, 1]) {
      rod(
        [3 + i * 0.76, 0.024, 2 + j * 0.351],
        [3 + i * 0.635, 0.729, 2 + j * 0.304],
        0.049,
        walnut,
      );
      chair(3 + i * 0.477, 0.024, 2 + j * 0.76, j > 0 ? 0 : pi, 0xdd995c);
    }
  box(3, 0.761, 2, 1.919, 0.089, 0.952, ash, 0.044);
  box(3, 0.808, 2, 0.335, 0.005, 0.938, jade);
  for (let i of [-1, 1])
    for (let j of [-1, 1]) {
      let x = 3 + i * 0.477,
        z = 2 + j * 0.272;
      box(x, 0.81, z, 0.537, 0.008, 0.344, 0xb4885f, 0.004);
      cyl(x, 0.829, z, 0.136, 0.029, white);
      cyl(x, 0.845, z, 0.109, 0.005, pearl);
      for (let k of [-1, 1])
        box(x + k * 0.165, 0.82, z, 0.014, 0.012, 0.214, steel, 0.005);
      mug(x - 0.223, 0.815, z - j * 0.088, white);
    }
  part("餐厅 · 花器");
  cyl(3, 0.949, 2, 0.066, 0.279, 0x22605b, 0.107);
  for (let i = 0; i < 9; i++) {
    let x = 3 + 0.129 * Math.sin(i * 2.4),
      y = 1.256 + Math.cos(i * 1.8) * 0.096,
      z = 2 + 0.129 * Math.cos(i * 2.4);
    rod([3, 1.081, 2], [x, y, z], 0.006, jade);
    oval(x, y, z, 0.047, 0.064, 0.047, [clay, white, 0xffba33][i % 3]);
  }
  part("餐厅 · 餐边柜");
  box(5.639, 0.467, 1.807, 0.492, 0.884, 2.77, oak, 0.026);
  box(5.608, 0.927, 1.807, 0.578, 0.041, 2.805, pearl, 0.019);
  for (let i = 0; i < 5; i++) {
    let z = 0.715 + i * 0.545;
    box(5.365, 0.48, z, 0.056, 0.793, 0.529, ash, 0.018);
    rod([5.337, 0.735, z], [5.301, 0.735, z], 0.027, brass);
  }
  plant(5.528, 0.949, 0.736, 0.597);
  for (let i = 0; i < 4; i++)
    box(
      5.584,
      0.982 + i * 0.068,
      2.584,
      0.324,
      0.065,
      0.406,
      [clay, white, jade, walnut][i],
      0.009,
    ).rotation.y = i * 0.107;
  for (let i = 0; i < 3; i++) {
    let h = 0.252 + i * 0.114,
      z = 1.379 + 0.257 * i;
    cyl(
      5.576,
      0.948 + h * 0.356,
      z,
      0.111,
      h * 0.712,
      [jade, white, clay][i],
      0.082,
    );
    cyl(
      5.576,
      0.948 + h * 0.747,
      z,
      0.062,
      h * 0.092,
      [jade, white, clay][i],
      0.111,
    );
    cyl(5.576, 0.948 + h * 0.896, z, 0.062, h * 0.208, [jade, white, clay][i]);
  }
  plant(1.17, 0.024, 3.532, 0.858);
  // 南向户外休闲平台
  part("露台 · 休闲桌椅");
  for (let i of [-1, 1])
    chair(3.664 + i * 0.837, -0.061, 5.02, i * 1.82, pearl);
  cyl(3.664, -0.033, 5.02, 0.286, 0.056, dark);
  cyl(3.664, 0.274, 5.02, 0.042, 0.56, dark);
  cyl(3.664, 0.575, 5.02, 0.424, 0.055, white);
  mug(3.474, 0.603, 4.929, jade);
  mug(3.82, 0.603, 5.118, clay);
  plant(5.57, -0.061, 4.762, 1.145);
  plant(1.767, -0.061, 4.597, 0.841);
}
// HUMAN
import { resident } from "./human.js";
const person = resident(T);
person.position.set(0, 0.025, 2);
person.rotation.y = -0.36;
scene.add(person);
part("一键呼救器");
box(-1.33, 0.86, 2, 0.075, 0.22, 0.18, white, 0.03);
const alarmMat = new T.MeshBasicMaterial({ color: 0x19c994 });
oval(-1.28, 0.86, 2, 0.03, 0.067, 0.067, alarmMat);
const beacon = group("定位");
for (let i = 0; i < 3; i++) {
  let m = mesh(
    new T.RingGeometry(0.91, 1, 60),
    new T.MeshBasicMaterial({
      color: 0xff331c,
      transparent: true,
      side: T.DoubleSide,
    }),
    0,
    0.07,
    2,
    beacon,
  );
  m.rotation.x = -pi / 2;
}
const zoneData = [
  ["客厅", -3, 2, 6, 4, 1],
  ["餐厅", 3, 2, 6, 4, 0.2],
  ["厨房", -4, -2, 4, 4, 2.5],
  ["卫浴", -0.5, -2, 3, 4, -1],
  ["卧室", 3.5, -2, 5, 4, -0.3],
];
const heat = group("温度"),
  air = group("新风"),
  power = group("电能");
for (const [name, x, z, w, d] of zoneData) {
  let mat = new T.MeshBasicMaterial({
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
  });
  let tile = box(x, 0.12, z, w - 0.08, 0.012, d - 0.08, mat, 0, heat);
  tile.castShadow = false;
  let light = new T.PointLight(0xffbb70, 0, 5);
  light.position.set(x, 2.17, z);
  lights.push(light);
  scene.add(light);
}
function flow(parent, points, color) {
  let path = new T.CatmullRomCurve3(points.map((a) => V(...a)));
  let trail = mesh(
    new T.TubeGeometry(path, 50, 0.024, 6, false),
    new T.MeshBasicMaterial({ color, transparent: true, opacity: 0.64 }),
    0,
    0,
    0,
    parent,
  );
  trail.castShadow = false;
  let mat = new T.MeshBasicMaterial({ color });
  for (let i = 0; i < 10; i++) {
    let dot = oval(0, 0, 0, 0.073, 0.073, 0.073, mat, parent);
    dot.castShadow = false;
    flows.push({ dot, path, i, parent });
  }
}
for (let x of [-3.6, 0.2, 2.15])
  flow(
    air,
    [
      [x, 1.68, -4.35],
      [x, 1.54, -2],
      [x, 1.57, 0],
      [x - 0.37, 1.2, 2],
      [x, 1, 4.6],
    ],
    0x11bbff,
  );
flow(
  power,
  [
    [-4.5, 3.45, -2.5],
    [0, 3.45, -2.5],
    [5.9, 3.45, -2.5],
    [6.5, 2.7, -2],
    [6.55, 1, 0],
    [6.55, 0.36, 3.1],
  ],
  0xffcb25,
);
part("储能电池");
box(6.44, 0.24, 3.33, 0.48, 0.98, 0.84, white, 0.05);
box(6.45, 0.57, 3.76, 0.32, 0.1, 0.02, green);
part("庭院照明");
for (let x of [-1.24, 1.24]) {
  cyl(x, 0.03, 5.59, 0.076, 0.56, dark);
  cyl(x, 0.37, 5.59, 0.078, 0.13, white);
  cyl(x, 0.46, 5.59, 0.08, 0.05, dark);
}
// 局部软阴影贴图由径向函数生成
let cv = document.createElement("canvas");
cv.width = cv.height = 128;
let ctx = cv.getContext("2d"),
  gr = ctx.createRadialGradient(64, 64, 2, 64, 64, 64);
gr.addColorStop(0, "#142311aa");
gr.addColorStop(1, "#14231100");
ctx.fillStyle = gr;
ctx.fillRect(0, 0, 128, 128);
let contact = new T.MeshBasicMaterial({
  map: new T.CanvasTexture(cv),
  transparent: true,
  depthWrite: false,
  opacity: 0.62,
});
for (let [x, z, w, d, y] of [
  [0, 2, 0.9, 0.63, 0.029],
  [-2, 2, 1.9, 4, 0.07],
  [-3.7, 1.67, 1.8, 1.65, 0.071],
  [0, 0, 25, 19, -0.94],
  [-7, 3, 3, 3, -0.246],
  [7.27, 4.8, 3, 3, -0.245],
]) {
  let m = mesh(new T.PlaneGeometry(w, d), contact, x, y, z);
  m.rotation.x = -pi / 2;
  m.castShadow = false;
}
scene.children.filter((g) => g.isGroup).forEach(batch);
// 由世界坐标采样木纹，让长短不同的木板保持相同纹理密度。
const grain = document.createElement("canvas");
grain.width = 512;
grain.height = 256;
const gc = grain.getContext("2d");
gc.fillStyle = "#fff";
gc.fillRect(0, 0, 512, 256);
for (let i = 0; i < 1650; i++) {
  let x = rand() * 512,
    y = rand() * 256;
  gc.strokeStyle = "rgba(115,64,24," + (0.025 + 0.09 * rand()) + ")";
  gc.beginPath();
  gc.moveTo(x, y);
  gc.bezierCurveTo(x + 33, y - 4, x + 60, y + 3, x + 150, y + 0.2);
  gc.stroke();
}
const woodMap = new T.CanvasTexture(grain);
woodMap.colorSpace = T.SRGBColorSpace;
woodMap.wrapS = woodMap.wrapT = T.RepeatWrapping;
woodMap.anisotropy = 4;
const floor = scene.getObjectByName("橡木地板").children[0];
floor.material = solid.clone();
floor.material.map = woodMap;
const { position, uv } = floor.geometry.attributes;
for (let j = 0; j < position.count; j++)
  uv.setXY(j, position.getX(j) / 2, position.getZ(j) / 0.9);
// 天空盒跟随相机，日光随时间变化。下半球淡出到页面底色。
const atmosphere = new T.ShaderMaterial({
  side: T.BackSide,
  depthWrite: false,
  transparent: true,
  uniforms: { day: { value: 1 } },
  vertexShader: `
 varying vec3 direction;
 void main(){direction=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
 `,
  fragmentShader: `
 varying vec3 direction;uniform float day;
 void main(){
  float y=normalize(direction).y;
  vec3 horizon=mix(vec3(.09,.13,.19),vec3(.91,.94,.86),day);
  vec3 top=mix(vec3(.01,.02,.06),vec3(.22,.55,.91),day);
  gl_FragColor=vec4(mix(horizon,top,smoothstep(-.06,.61,y)),smoothstep(-.25,-.04,y));
  #include <colorspace_fragment>
 }`,
});
const dome = new T.Mesh(new T.BoxGeometry(130, 130, 130), atmosphere);
dome.renderOrder = -10;
scene.add(dome);
// 给电器提供实际开关状态
const unit = part("卧室 · 变频空调");
box(5.78, 2.24, -1.33, 0.26, 0.37, 1.04, white, 0.05);
box(5.638, 2.16, -1.33, 0.029, 0.062, 0.91, dark);
const led = new T.MeshBasicMaterial({ color: 0x39efa0 });
box(5.636, 2.31, -1.69, 0.024, 0.041, 0.078, led);
batch(unit);
const selected = solid.clone();
selected.emissive.set(0x153d26);
let marked = [];
function highlight(group) {
  dirty = true;
  for (let [m, old] of marked) m.material = old;
  marked = [];
  if (group)
    group.traverse((m) => {
      if (m.material === solid) {
        marked.push([m, m.material]);
        m.material = selected;
      }
    });
}

const icons = {
  House,
  ShieldCheck,
  Wind,
  Leaf,
  Lightbulb,
  Boxes,
  Sun,
  RotateCcw,
  Maximize,
  Axis3d,
  Scan,
  Armchair,
  Layers,
  Tags,
  X,
};
const icon = (name) => '<i data-lucide="' + name + '"></i>';
const panel = $("aside"),
  slider = $("#hour");
let mode = 0,
  view = 0,
  labels = true,
  hour = 10,
  alarm = 0,
  vent = true,
  temp = 24,
  pv = true,
  smart = 0,
  load = 2.4,
  focus,
  move,
  active = null;
const views = [
  [
    [7, 18.7, 22.7],
    [0, 0, 0],
  ],
  [
    [0, 24, 0.01],
    [0, 0, 0],
  ],
  [
    [0.79, 1.55, 3.67],
    [-2.15, 1.04, 0.8],
  ],
  [
    [12, 11, 21],
    [0, 0.6, 0],
  ],
];
function framing() {
  let a = innerWidth / innerHeight,
    small = innerWidth <= 760,
    open = !!panel.innerHTML;
  cam.aspect = a;
  cam.fov =
    view === 2
      ? 67
      : (2 *
          Math.atan(
            Math.tan((16 * pi) / 180) *
              Math.max(1, 1.36 / a) *
              (open && !small ? 1.12 : 1),
          ) *
          180) /
        pi;
  cam.setViewOffset(
    innerWidth,
    innerHeight,
    open && !small ? 130 : 0,
    open && small ? innerHeight * 0.095 : 0,
    innerWidth,
    innerHeight,
  );
  cam.updateProjectionMatrix();
}
function resize() {
  r.setPixelRatio(
    eco ? Math.min(0.75, 780 / innerWidth) : Math.min(devicePixelRatio, 1.4),
  );
  r.setSize(innerWidth, innerHeight);
  framing();
}
function quality() {
  eco = !eco;
  resize();
  r.shadowMap.type = eco ? T.BasicShadowMap : T.PCFShadowMap;
  sun.shadow.mapSize.setScalar(eco ? 1024 : 2048);
  sun.shadow.map?.dispose();
  sun.shadow.map = null;
  r.shadowMap.needsUpdate = true;
  scene.traverse((m) => {
    if (m.material) m.material.needsUpdate = true;
  });
  $("#status").textContent = (eco ? "性能模式" : "画质模式") + "　/　模拟数据";
}
$("#status").onclick = quality;
$("#status").style.cursor = "pointer";
$("#status").title = "切换画质 / 性能模式 (Q) · 帧率 (F)";
window.onresize = resize;
resize();
function go(i, instant = false) {
  view = i;
  power.visible = mode === 3 && pv && hour > 6 && hour < 18 && i === 3;
  roof.visible = front.visible = i === 3;
  r.shadowMap.needsUpdate = true;
  const [pos, target] = views[i].map((a) => V(...a));
  if (instant) {
    cam.position.copy(pos);
    orbit.target.copy(target);
    move = null;
  } else
    move = {
      start: performance.now(),
      from: cam.position.clone(),
      to: pos,
      old: orbit.target.clone(),
      target,
    };
  framing();
  document
    .querySelectorAll("footer button")
    .forEach((b, k) => b.classList.toggle("on", k === 4 ? labels : k === i));
  tags();
}
orbit.addEventListener("start", () => (move = null));
function menu(sel, items, fn) {
  items.forEach(([ic, name], i) => {
    let b = document.createElement("button");
    b.innerHTML = icon(ic) + name;
    b.onclick = () => fn(i);
    $(sel).append(b);
  });
}
menu(
  "nav",
  [
    ["Boxes", "总览"],
    ["ShieldCheck", "安全"],
    ["Wind", "舒适"],
    ["Leaf", "绿色"],
    ["Lightbulb", "智慧"],
  ],
  (i) => switchMode(i),
);
menu(
  "footer",
  [
    ["Axis3d", "全景"],
    ["Scan", "俯视"],
    ["Armchair", "室内"],
    ["Layers", "外观"],
    ["Tags", "标注"],
  ],
  (i) => {
    if (i === 4) {
      labels = !labels;
      tags();
      $("footer").lastChild.classList.toggle("on", labels);
    } else go(i);
  },
);
$("#logo").innerHTML = icon("House");
$(".clock i").outerHTML = icon("Sun");
$("#reset").innerHTML = icon("RotateCcw");
$("#full").innerHTML = icon("Maximize");
$("#full").onclick = () =>
  document.fullscreenElement
    ? document.exitFullscreen()
    : document.documentElement.requestFullscreen();
$("#reset").onclick = () => {
  labels = vent = pv = true;
  temp = 24;
  load = 2.4;
  switchMode(0);
  setTime(10);
};
function setTime(h) {
  hour = +h;
  slider.value = h;
  $("#time").textContent = String(h).padStart(2, "0") + ":00";
  const a = ((hour - 6) * pi) / 12,
    k = Math.max(0, Math.sin(a));
  atmosphere.uniforms.day.value = Math.sqrt(k);
  led.color.set(mode === 4 && smart === 1 ? 0x717572 : 0x39efa0);
  sun.position.set(-17 * Math.cos(a), 2 + 18 * k, 8);
  sun.intensity = 2.05 * k;
  sky.intensity = 0.42 + 1.55 * Math.sqrt(k);
  sky.color.set(k > 0.1 ? 0xfffaff : 0xaacaff);
  sun.color.set(k > 0.55 ? 0xfff1d9 : 0xffc68c);
  document.body.style.background =
    k > 0.1 ? "" : "radial-gradient(ellipse,#607278,#293d4b)";
  $("#status").style.color =
    $("#tip").style.color =
    $("header").style.color =
      k > 0.1 ? "" : "white";
  $(".clock").style.color = "#203d39";
  tv.emissive.set(mode === 4 && smart === 2 ? 0x508bde : 0);
  lights.forEach(
    (l, i) =>
      (l.intensity =
        mode === 4
          ? [
              [14, 13, 9, 5, 7],
              [0, 0, 0, 0, 0],
              [2, 1, 0, 0, 0],
              [0, 0, 0, 1, 2],
            ][smart][i]
          : 0),
  );
  r.shadowMap.needsUpdate = true;
  update();
}
slider.oninput = () => setTime(slider.value);
$(".clock").onclick = (e) => {
  if (e.target !== slider && innerWidth <= 760)
    setTime(hour === 21 ? 6 : hour + 1);
};
const row = (s) => '<div class="row">' + s + "</div>",
  btn = (s, id, cls = "") =>
    '<button class="' + cls + '" id="' + id + '">' + s + "</button>";
function show(title, body) {
  panel.innerHTML =
    row("<h2>" + title + "</h2>" + btn(icon("X"), "close")) +
    body +
    '<div id="info"></div>';
  $("#close").onclick = () => switchMode(0);
  createIcons({ icons });
  framing();
}
function switchMode(i) {
  highlight(null);
  mode = i;
  alarm = smart = 0;
  active = null;
  panel.innerHTML = "";
  document
    .querySelectorAll("nav button")
    .forEach((b, j) => b.classList.toggle("on", i === j));
  if (i === 1) {
    show(
      "安全 · 一键呼救",
      '<p>客厅沙发旁设有紧急按钮。点击呼救，查看住户位置和救援进度。</p><b id="result"></b><p id="note"></p>' +
        btn("模拟呼救", "call", "primary"),
    );
    $("#call").onclick = () => {
      alarm = (alarm + 1) % 3;
      if (view === 3 || view === 2) go(0);
      update();
    };
  }
  if (i === 2) {
    show(
      "舒适 · 室内环境",
      '<p>拖动顶部时间查看日照变化。蓝色粒子表示通风路径。</p>空调设定　<b id="result"></b><input id="ac" aria-label="空调温度" type="range" min="18" max="30" value="' +
        temp +
        '"><div class="bar"></div><small>18°C　　　 24°C　　　 30°C</small><p id="note"></p>' +
        btn("", "fan", "primary"),
    );
    $("#ac").oninput = (e) => {
      temp = +e.target.value;
      update();
    };
    $("#fan").onclick = () => {
      vent = !vent;
      update();
    };
  }
  if (i === 3) {
    show(
      "绿色 · 光伏供电",
      '<p>屋顶铺设 15 组光伏板，黄色粒子表示光伏电能输送至配电储能单元。</p>当前发电功率<br><b id="result"></b><p id="note"></p>住宅负载　<span id="watts"></span><input id="load" aria-label="用电负载" type="range" min=".5" max="6" step=".1" value="' +
        load +
        '">' +
        btn("", "grid", "primary"),
    );
    $("#load").oninput = (e) => {
      load = +e.target.value;
      update();
    };
    $("#grid").onclick = () => {
      pv = !pv;
      update();
    };
  }
  if (i === 4) {
    show(
      "智慧 · 场景联动",
      "<p>选择生活场景，联动分区照明、空调和影音设备。</p>" +
        row(
          ["回家", "离家", "观影", "睡眠"]
            .map((n, j) => btn(n, "s" + j))
            .join(""),
        ) +
        '<b id="result"></b><p id="note"></p>',
    );
    for (let j = 0; j < 4; j++)
      $("#s" + j).onclick = () => {
        smart = j;
        updateLights();
      };
  }
  go(i === 3 ? 3 : 0, !cam.position.length());
  setTime(i === 4 ? 20 : 10);
}
function updateLights() {
  setTime(hour);
}
function temperatures() {
  return zoneData.map(
    (a) =>
      temp +
      a[5] +
      Math.max(0, Math.sin(((hour - 6) * pi) / 12)) * 1.7 -
      (vent ? 1.2 : 0),
  );
}
function update() {
  dirty = true;
  beacon.visible = !!alarm;
  alarmMat.color.set(alarm ? 0xff3015 : 0x19c994);
  heat.visible = mode === 2;
  air.visible = heat.visible && vent;
  let gen = pv ? 6 * Math.max(0, Math.sin(((hour - 6) * pi) / 12)) : 0;
  power.visible = mode === 3 && gen > 0.001 && view === 3;
  const result = $("#result"),
    note = $("#note");
  if (mode === 1) {
    result.textContent = ["运行正常", "客厅紧急求助", "救援已响应"][alarm];
    result.style.color = ["", "#d53c25", "#cf8014"][alarm];
    note.textContent = [
      "呼救器在线，等待触发。",
      "家庭网关已将位置发送至模拟值班台，等待确认。",
      "值班人员已接单。确认住户安全后解除警报。",
    ][alarm];
    $("#call").textContent = ["模拟呼救", "确认接警", "解除警报"][alarm];
  }
  if (mode === 2) {
    result.textContent = temp + " °C";
    let ts = temperatures();
    heat.children.forEach((m, i) => {
      let t = T.MathUtils.clamp((ts[i] - 18) / 12, 0, 1);
      m.material.color
        .set(t < 0.5 ? 0x308ff5 : 0xfada55)
        .lerp(
          new T.Color(t < 0.5 ? 0xfada55 : 0xed5337),
          t < 0.5 ? t * 2 : t * 2 - 1,
        );
    });
    note.textContent =
      "五区平均 " +
      (ts.reduce((a, b) => a + b) / 5).toFixed(1) +
      " °C　新风 " +
      (vent ? "120" : "0") +
      " m³/h";
    $("#fan").textContent = vent ? "关闭新风" : "开启新风";
  }
  if (mode === 3) {
    result.textContent = gen.toFixed(2) + " kW";
    $("#watts").textContent = load.toFixed(1) + " kW";
    note.innerHTML =
      "电网购电　" +
      Math.max(0, load - gen).toFixed(2) +
      " kW<br>储能输入　" +
      Math.max(0, gen - load).toFixed(2) +
      " kW<br>相较纯电网供电，购电减少 " +
      Math.min(100, (gen / load) * 100).toFixed(0) +
      "%";
    $("#grid").textContent = pv ? "关闭光伏，对比购电" : "启用光伏";
  }
  if (mode === 4) {
    for (let j = 0; j < 4; j++) $("#s" + j).classList.toggle("on", j === smart);
    result.textContent = ["全屋暖光", "全屋熄灯", "客厅微光", "夜间引导"][
      smart
    ];
    note.innerHTML =
      "照明开启　" +
      lights.filter((l) => l.intensity).length +
      " / 5 区<br>空调设定　" +
      ["24 °C", "关闭", "25 °C", "26 °C"][smart] +
      "<br>影音设备　" +
      (smart === 2 ? "播放中" : "待机");
  }
  tags();
}
function tags() {
  dirty = true;
  let data = zoneData.map(([n, x, z], i) => [
    n + (mode === 2 ? " " + temperatures()[i].toFixed(1) + "°" : ""),
    x,
    1.7,
    z,
  ]);
  if (view === 3)
    data = [
      ["屋顶光伏", 0, 3.6, 0],
      ["储能电池", 6.4, 1.2, 3.3],
    ];
  if (mode === 1 && view !== 3)
    data = [
      [["呼救按钮", "紧急求助", "已接警"][alarm], -1.3, 1.51, 2],
      ["林女士", 0, 2.2, 2],
    ];
  if (view === 2 || !labels) data = [];
  $("#tags").innerHTML = "";
  rooms = data.map(([n, x, y, z]) => {
    let el = document.createElement("span");
    el.textContent = n;
    $("#tags").append(el);
    el.onclick = () => {
      if (n === "呼救按钮") $("#call").click();
      else {
        move = {
          start: performance.now(),
          from: cam.position.clone(),
          to: V(x + 1, y + 4, z + 6),
          old: orbit.target.clone(),
          target: V(x, y - 0.72, z),
        };
      }
    };
    return { el, pos: V(x, y, z) };
  });
}
const ray = new T.Raycaster();
let down;
r.domElement.addEventListener(
  "pointerdown",
  (e) => (down = [e.clientX, e.clientY]),
);
r.domElement.addEventListener("pointerup", (e) => {
  if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5) return;
  ray.setFromCamera(
    new T.Vector2(
      (e.clientX / innerWidth) * 2 - 1,
      1 - (e.clientY / innerHeight) * 2,
    ),
    cam,
  );
  let hit = ray
    .intersectObjects(
      scene.children.filter(
        (g) =>
          g.visible && g.isGroup && ![air, heat, power, beacon].includes(g),
      ),
    )
    .find((h) => h.object.material !== contact);
  if (!hit) return;
  let g = hit.object;
  while (g.parent !== scene) g = g.parent;
  if (g.name === "一键呼救器") {
    if (mode !== 1) switchMode(1);
    if (!alarm) $("#call").click();
    return;
  }
  let size = new T.Box3().setFromObject(g).getSize(V());
  let detail =
    g === person
      ? "成年住户 · 身高 1.70 m · 可通过沙发侧面按钮求助。"
      : g === unit
        ? "变频空调 · " +
          (mode === 4
            ? ["24 °C", "待机", "25 °C", "26 °C"][smart]
            : temp + " °C")
        : g === roof
          ? "15 组组件 · 峰值功率 6 kW"
          : g.name.includes("影音")
            ? mode === 4 && smart === 2
              ? "播放中"
              : "待机"
            : g.name.includes("沙发")
              ? "沙发侧面安装一键呼救器，点击绿色按钮可模拟求助。"
              : "";
  let desc =
    "<p>" +
    detail +
    "</p>" +
    "<p>包围盒尺寸（宽 × 高 × 深）<br>" +
    size
      .toArray()
      .map((v) => v.toFixed(2))
      .join(" × ") +
    " m</p>";
  if (!mode) show(g.name, desc + btn("返回全景", "back", "primary"));
  else $("#info").innerHTML = '<div id="detail">' + g.name + desc + "</div>";
  if ($("#back")) $("#back").onclick = () => switchMode(0);
  highlight(g);
  active = g;
});
// 性能模式下将静态场景颜色和深度写入离屏缓冲。
// 相机或场景参数变化时重绘，动态物体仍逐帧参加深度测试。
const backgroundRT = new T.WebGLRenderTarget(1, 1, {
  depthTexture: new T.DepthTexture(1, 1),
});
const backdrop = new T.Scene(),
  quadCam = new T.Camera();
const cacheMat = new T.ShaderMaterial({
  uniforms: {
    base: { value: backgroundRT.texture },
    depth: { value: backgroundRT.depthTexture },
  },
  vertexShader: `varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`,
  fragmentShader: `uniform sampler2D base,depth;varying vec2 vUv;void main(){
 gl_FragDepth=texture2D(depth,vUv).r;
 gl_FragColor=texture2D(base,vUv);
 gl_FragColor.rgb/=max(.001,gl_FragColor.a);
 #include <colorspace_fragment>
 gl_FragColor.rgb*=gl_FragColor.a;
 }`,
});
const screen = new T.Mesh(new T.PlaneGeometry(2, 2), cacheMat);
screen.frustumCulled = false;
backdrop.add(screen);
const actors = [person, beacon, air, power];
const cachedMatrix = new T.Matrix4(),
  pvMatrix = new T.Matrix4();
let dirty = true;
function draw() {
  if (!eco) {
    r.render(scene, cam);
    return;
  }
  pvMatrix.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
  let { width, height } = r.domElement;
  if (width !== backgroundRT.width || height !== backgroundRT.height) {
    backgroundRT.setSize(width, height);
    dirty = true;
  }
  const repaint =
    !cachedMatrix.equals(pvMatrix) || dirty || r.shadowMap.needsUpdate;
  if (repaint) {
    const states = actors.map((a) => a.visible);
    actors.forEach((a) => (a.visible = false));
    r.setRenderTarget(backgroundRT);
    r.render(scene, cam);
    r.setRenderTarget(null);
    actors.forEach((a, i) => (a.visible = states[i]));
    cachedMatrix.copy(pvMatrix);
    dirty = false;
  }
  // 镜头和背景静止时仅刷新角色附近像素。
  if (!repaint && !air.visible && !power.visible && !beacon.visible) {
    let bounds = new T.Box3(
      V(-0.52, -0.1, 1.48),
      V(0.52, 1.86, 2.52),
    ).applyMatrix4(pvMatrix);
    if (bounds.min.z > 0 && bounds.max.z < 1) {
      const x0 = Math.max(0, ((bounds.min.x + 1) * innerWidth) / 2 - 4),
        y0 = Math.max(0, ((bounds.min.y + 1) * innerHeight) / 2 - 4);
      r.setScissor(
        x0,
        y0,
        Math.max(1, ((bounds.max.x + 1) * innerWidth) / 2 - x0 + 4),
        Math.max(1, ((bounds.max.y + 1) * innerHeight) / 2 - y0 + 4),
      );
      r.setScissorTest(true);
    }
  }
  r.render(backdrop, quadCam);
  const stable = scene.children.filter(
    (a) => a.visible && !a.isLight && !actors.includes(a),
  );
  stable.forEach((a) => (a.visible = false));
  r.autoClear = false;
  r.render(scene, cam);
  r.autoClear = true;
  stable.forEach((a) => (a.visible = true));
  r.setScissorTest(false);
}

createIcons({ icons });
switchMode(0);
let debug = false;
window.addEventListener("keydown", (e) => {
  if (e.key.toLowerCase() === "q") quality();
  if (e.key.toLowerCase() === "f") {
    debug = !debug;
    $("#status").textContent = debug ? fps + " FPS" : "系统在线　/　模拟数据";
  }
});
let count = 0,
  last = performance.now(),
  fps = 0;
function frame(now) {
  let t = now / 1000;
  if (move) {
    let k = Math.min(1, (now - move.start) / 700);
    k = k * k * (3 - 2 * k);
    cam.position.lerpVectors(move.from, move.to, k);
    orbit.target.lerpVectors(move.old, move.target, k);
    if (k === 1) move = null;
  }
  orbit.update();
  cam.updateMatrixWorld();
  dome.position.copy(cam.position);
  if (
    !eco ||
    dirty ||
    !cachedMatrix.equals(
      pvMatrix.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse),
    )
  )
    for (let { el, pos } of rooms) {
      let p = pos.clone().project(cam);
      el.style.display = p.z > 1 || p.z < 0 ? "none" : "";
      el.style.left = (1 + p.x) * 50 + "%";
      el.style.top = (1 - p.y) * 50 + "%";
    }
  if (alarm)
    beacon.children.forEach((m, i) => {
      let k = (t * 0.65 + i / 3) % 1;
      m.scale.setScalar(0.2 + k);
      m.material.opacity = 1 - k;
    });
  for (let { dot, path, i, parent } of flows)
    if (parent.visible) path.getPointAt((t * 0.24 + i * 0.1) % 1, dot.position);
  person.userData.animate(t);
  draw();
  count++;
  if (now - last > 1200) {
    fps = ((count * 1000) / (now - last)).toFixed(1);
    count = 0;
    last = now;
    if (debug) $("#status").textContent = "模拟数据　/　" + fps + " FPS";
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
