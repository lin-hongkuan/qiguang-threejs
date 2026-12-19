import { buildCanopy } from "./villa-canopy.js";
import { zoneData, lowerCount, floorArea, indoorArea, roomsAt } from "./villa-plan.js";
import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import {
  createIcons,
  House,
  UsersRound,
  Play,
  Footprints,
  SquareStack,
  ChevronLeft,
  ChevronRight,
  Pause,
  Piano,
  MoveUpRight,
  SunMedium,
  Gauge,
  ShieldCheck,
  Wind,
  Leaf,
  Lightbulb,
  Route,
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
orbit.maxDistance = 60;
orbit.enableDamping = true;
let eco = false;
r.shadowMap.enabled = true;
r.shadowMap.type = T.PCFShadowMap;
r.shadowMap.autoUpdate = false;
const sun = new T.DirectionalLight(0xffedd3, 2),
  sky = new T.HemisphereLight(0xfffaff, 0xc5c1ae, 1.8);
sun.castShadow = true;
Object.assign(sun.shadow.camera, {
  left: -18.5,
  right: 18.5,
  top: 18.5,
  bottom: -18.5,
  near: 0.1,
  far: 60,
});
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.normalBias = 0.022;
sun.shadow.bias = -0.00025;
sun.target.position.set(-1.2, 1.9, 2.1);
scene.add(sun, sky, sun.target);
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
  roof = group("屋顶 · 庭院两翼"),
  arrayPV = group("屋顶光伏"),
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
    // 保留箱体、球体与圆柱体的共享顶点，避免同一顶点重复着色。
    const geo = m.geometry;
    if (!geo.index) {
      const index = new Uint32Array(geo.attributes.position.count);
      for (let i = 0; i < index.length; i++) index[i] = i;
      geo.setIndex(new T.BufferAttribute(index, 1));
    }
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
// 南庭预留可拆卸草坪，剖开后能看到蓄水池和管线。
const hatch = group("庭院 · 水池盖板");
for (const [x0,x1,z0,z1,p] of [
  [-16.3,8.3,-6.3,7.2,obj], [-16.3,1.6,7.2,11.3,obj],
  [5.6,8.3,7.2,11.3,obj], [1.6,5.6,7.2,11.3,hatch],
]) {
  const x=(x0+x1)/2, z=(z0+z1)/2;
  box(x,-0.675,z,x1-x0,0.49,z1-z0,0xf4efde,0,p);
  box(x,-0.34,z,x1-x0,0.18,z1-z0,0x99b876,0,p);
}
box(-2, -0.16, 0, 16.4, 0.32, 8.4, 0xd1c7af, 0.04);
// 平缓入户坡道与防滑纹，室外地坪 -0.25 m
{
  const rise = 0.25,
    run = 2.05,
    angle = Math.atan2(rise, run),
    length = Math.hypot(rise, run);
  box(0, -0.167, 5.225, 2.1, 0.084, length, 0xe8e5d8, 0.01).rotation.x = angle;
  for (let i = 0; i < 14; i++) {
    const f = (i + 0.5) / 14;
    box(
      0,
      -rise * f + 0.002,
      4.2 + run * f,
      2.068,
      0.004,
      0.012,
      0xbabaae,
    ).rotation.x = angle;
    box(
      0,
      -0.25 + rise * (1 - f) * 0.5 - 0.025,
      4.2 + run * f,
      2.04,
      Math.max(0.008, rise * (1 - f) - 0.049),
      0.146,
      0x9f9986,
    );
  }
  for (let x of [-1.035, 1.035]) {
    box(x, -0.108, 5.225, 0.047, 0.048, length, 0xbcb9a4, 0.008).rotation.x =
      angle;
    for (let z of [4.32, 5.12, 6.09]) {
      let y = (-(z - 4.2) * rise) / run;
      cyl(x, y + 0.396, z, 0.018, 0.801, dark);
      cyl(x, y + 0.027, z, 0.052, 0.054, dark);
    }
    rod([x, 0.797, 4.286], [x, 0.566, 6.179], 0.032, oak);
  }
}
for (let i = 0; i < 8; i++)
  box(
    i === 7 ? 7.12 : 6.95,
    -0.214,
    -3.1 + i * 0.97,
    i === 7 ? 0.79 : 1.05,
    0.08,
    0.8,
    0xe9e4cd,
    0.04,
  );
box(3.72, -0.226, 5.01, 4.642, 0.073, 1.585, 0x705642);
for (let i = 0; i < 21; i++)
  box(
    3.72,
    -0.126,
    4.24 + i * 0.077,
    4.7,
    0.13,
    0.073,
    [oak, 0xb27749, 0xc18754][i % 3],
  );
// 露台边侧低护栏，留出正面观景视线
for (let x of [1.439, 6.007]) {
  for (let z of [4.28, 5.016, 5.74]) box(x, 0.333, z, 0.045, 0.79, 0.045, dark);
  for (let y of [0.172, 0.4, 0.629]) box(x, y, 5.01, 0.024, 0.023, 1.492, dark);
  box(x, 0.749, 5.01, 0.083, 0.052, 1.562, oak, 0.013);
}
buildCanopy({ T, mesh, rand }, "grounds");
// 低矮庭院边界及花坛
for (const [x, z, w, d] of [
  [-8.84, 11.089, 14.51, 0.097],
  [-4, -6.054, 23.93, 0.094],
  [-16.07, 2.52, 0.095, 17.01],
]) {
  box(x, -0.151, z, w, 0.198, d, 0xad9977);
  box(x, -0.036, z, w + 0.026, 0.04, d + 0.026, 0xeee3ca);
}
// 前庭无台阶步道、草缝铺装与沿花池的木坐凳。
for (let i = 0; i < 7; i++) {
  for (const side of [-1,1])
    box(side*0.525,-0.28,6.6+i*0.72,1.025,0.068,0.68,0xe5dfcb,0.015);
  box(6.98,-0.222,4.76+i*0.62,0.94,0.065,0.53,0xede6d6,0.026);
}
for(let i=0;i<6;i++) box(-9.32+i*1.24,-0.16,9.54,1.22,0.19,0.105,0xc39870);
for(let x of [2.1,5.18]) {
  for(let d of [-0.19,0.19])box(x,0,6.58+d,0.11,0.50,0.085,dark,0,obj);
}
for(let i=0;i<5;i++)box(3.64,0.245,6.34+i*0.12,3.38,0.07,0.112,oak,0.015,obj);
// 前庭检修区上方的碎石浅铺与嵌草汀步随草坪整块揭开。
for(let i=0;i<7;i++){
  const p=i/6, x=1.63+4.52*p,z=8.61+0.56*Math.sin(p*Math.PI);
  const stone=cyl(x,-0.236,z,0.357,0.043,i%2 ? 0xe9e1c8 : 0xe0d7b9,0.36,hatch);
  stone.scale.z=0.79;
}
buildCanopy({ T, mesh, rand, hatch }, "hatch");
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
      Math.max(0.0005, w - 0.004),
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
  if (p === front) box(x, 0.5025, z, w, 0.395, 0.16, white, 0, p);
  else wall(x, z, w, 0.16, 0.7, p);
  box(x, 2.69, z, w, 0.37, 0.16, white, 0, p);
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
  wall(x, -2, 0.16, 4.001);
  if (x > 0) {
    wall(x, 2, 0.16, 4, 1.08);
    box(x, 1.985, 2, 0.16, 1.78, 4, white, 0, front);
  } else {
    // 西翼通道净宽1.2米
    for (const [z, d] of [
      [0.325, 0.65],
      [2.225, 0.75],
    ]) {
      wall(x, z, 0.16, d, 1.08);
      box(x, 1.985, z, 0.16, 1.78, d, white, 0, front);
    }
    for (const z of [0.62, 1.88]) {
      box(x, 0.561, z, 0.192, 1.076, 0.06, oak);
      box(x, 1.739, z, 0.192, 1.28, 0.06, oak, 0, front);
    }
    box(x, 2.625, 1.25, 0.16, 0.5, 1.2, white, 0, front);
    box(x, 2.345, 1.25, 0.192, 0.06, 1.2, oak, 0, front);
    box(x, 0.012, 1.25, 0.2, 0.024, 1.2, 0xd9b084);
  }
}
for (let x of [-2, 1]) wall(x, -1.995, 0.14, 3.85);
for (let [x, w] of [
  [-1.63, 0.88],
  [1.015, 2.09],
  [4.575, 2.69],
])
  wall(x, 0, w, 0.14, 1.12);
for (let [x, w] of [
  [-1.63, 0.88],
  [1.015, 2.09],
  [4.575, 2.69],
])
  box(x, 2.0085, 0, w, 1.733, 0.14, white, 0, front);
// 卫浴与卧室门套。移门打开后收在墙面外侧，通行净宽 1.04 m 和 1.06 m。
for (let [x, w, side] of [
  [-0.61, 1.16, 1],
  [2.65, 1.18, 1],
]) {
  box(x, 2.6025, 0, w, 0.545, 0.14, white, 0, front);
  for (let i of [-1, 1]) {
    const edge = x + i * (w / 2 - 0.03);
    box(edge, 0.579, 0, 0.06, 1.112, 0.183, oak);
    box(edge, 1.7325, 0, 0.06, 1.195, 0.183, oak, 0, front);
  }
  box(x, 2.29, 0, w, 0.08, 0.183, oak, 0, front);
  const center = x + side * (w - 0.03);
  box(
    x + side * w * 0.5,
    2.348,
    0.13,
    2 * w + 0.08,
    0.071,
    0.094,
    dark,
    0,
    front,
  );
  box(center, 1.178, 0.129, w, 2.27, 0.056, oak, 0, front);
  box(
    center,
    1.18,
    0.16,
    w - 0.143,
    2.11,
    0.012,
    x > 0 ? 0xe4c399 : 0xb6d0c6,
    0,
    front,
  );
  box(
    center - side * (w * 0.5 - 0.133),
    1.09,
    0.192,
    0.04,
    0.347,
    0.06,
    dark,
    0.013,
    front,
  );
  box(x, 0.031, 0, w - 0.12, 0.016, 0.183, 0xd1b486);
}
// 落地推拉门置于客厅与南露台之间。门槛与木地板齐平。
for (let [x, w] of [
  [-4.79, 2.42],
  [-1.45, 1.54],
  [1.695, 2.03],
  [4.985, 2.03],
]) {
  windowWall(x, 4, w, front);
  box(x, 0.159, 4, w, 0.292, 0.16, white);
}
// 餐厅通往南翼，木饰面门套内侧净宽 1.36 m。
for (const x of [-3.61,-2.19]) box(x,1.18,4,0.06,2.36,0.19,oak,0,front);
box(-2.9,2.62,4,1.36,0.51,0.16,white,0,front);
box(-2.9,2.35,4,1.36,0.06,0.19,oak,0,front);
for (const x of [2.723, 3.957])
  box(x, 1.27, 4, 0.04, 2.49, 0.14, dark, 0, front);
box(3.34, 2.692, 4, 1.26, 0.365, 0.16, white, 0, front);
box(3.34, 2.481, 4, 1.26, 0.061, 0.17, dark, 0, front);
box(3.34, 1.24, 4, 1.19, 2.407, 0.026, glass, 0, front);
box(3.84, 1.161, 4.046, 0.028, 0.327, 0.069, dark, 0, front);
box(3.34, 0.012, 4.126, 1.26, 0.024, 0.249, 0xcbbc9c);
box(3.34, -0.019, 4.279, 1.26, 0.025, 0.197, 0xbd976c).rotation.x = 0.44;

// 门楣与雨篷
for (let i of [-1, 1]) {
  box(i * 0.632, 1.21, 4, 0.096, 2.42, 0.2, dark, 0, front);
  box(i * 0.65, 2.548, 4.4, 0.048, 0.09, 0.84, dark, 0, front);
  for (let j = 0; j < 5; j++)
    box(
      i * (5.24 + j * 0.15),
      1.443,
      4.146,
      0.075,
      2.857,
      0.091,
      oak,
      0,
      front,
    );
}
box(0, 2.6375, 4, 1.36, 0.475, 0.16, white, 0, front);
box(0, 2.393, 4, 1.179, 0.088, 0.2, dark, 0, front);
box(0, 1.185, 4, 1.168, 2.324, 0.14, oak, 0, front);
for (let j = 0; j < 10; j++)
  box(-0.523 + j * 0.116, 1.19, 4.077, 0.103, 2.306, 0.014, 0xc89363, 0, front);
box(0.46, 1.153, 4.095, 0.133, 0.498, 0.025, dark, 0, front);
box(0, 2.639, 4.466, 2.108, 0.112, 0.953, dark, 0.017, front);
box(0, 2.583, 4.805, 1.861, 0.018, 0.059, 0xffe4a2, 0, front);
box(0.46, 1.1, 4.1, 0.055, 0.52, 0.07, brass, 0, front);

// 主楼光伏上移，两翼保留一层屋面。
arrayPV.position.y = 6.32 - 3.16;
for (let x of [-8.6, -6.4, -4.2, -2, 0.2, 2.4, 4.6])
  for (let z of [-2.6, 0, 2.6]) {
    box(x, 3.21, z, 2.09, 0.1, 2.38, 0xbdcbd0, 0, arrayPV);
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
          arrayPV,
        );
  }
// 客厅
part("客厅 · 组合沙发");
box(-3.24, 0.045, 2, 4.05, 0.04, 3.12, 0xf8edcf, 0.02);
for (let j of [-1, 1])
  for (let i = 0; i < 5; i++)
    box(-3.24, 0.067, 2 + j * (1.29 + i * 0.05), 3.98, 0.004, 0.018, 0xb58751);
box(-1.96, 0.24, 2.38, 1.11, 0.34, 2.24, 0x477765, 0.1);
box(-1.49, 0.66, 2.38, 0.24, 0.84, 2.24, green, 0.095);
for (let z of [1.91, 2.85]) {
  box(-2.07, 0.49, z, 0.88, 0.26, 0.89, 0x79a58d, 0.1);
  box(-1.73, 0.82, z, 0.25, 0.61, 0.88, 0x78a38a, 0.1).rotation.z = -0.16;
}
for (let z of [1.36, 3.4]) box(-1.99, 0.53, z, 1.1, 0.67, 0.22, green, 0.085);
for (let z of [1.75, 3.01])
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
// 玄关矮柜及通透的木格栅屏风，遮挡玄关向卫浴的斜视线。
part("玄关 · 换鞋凳与收纳");
box(-1.05, 0.232, 3.36, 0.405, 0.414, 1.035, oak, 0.017);
box(-1.05, 0.48, 3.36, 0.425, 0.092, 1.014, 0x85a899, 0.044);
for (let i of [-1, 1]) {
  box(-0.836, 0.235, 3.36 + 0.25 * i, 0.024, 0.358, 0.475, white, 0.011);
  box(-0.82, 0.344, 3.36 + 0.25 * i, 0.019, 0.024, 0.131, brass);
}
for (let j = 0; j < 9; j++)
  box(-1.222 + 0.092 * j, 0.931, 2.794, 0.046, 1.812, 0.069, oak);
for (let y of [0.063, 1.826])
  box(-0.854, y, 2.794, 0.832, 0.062, 0.101, 0x855635);
box(-0.854, 1.273, 2.794, 0.815, 0.486, 0.017, 0x9e744e);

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
  for (let i = 1; i < 5; i++) {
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
  box(-5.72, 2.238, -2.24, 0.403, 1.06, 0.44, steel, 0.028);
  box(-5.595, 1.717, -2.24, 0.65, 0.118, 1.062, dark, 0.036);
  for (let z of [-3.234, -1.34]) {
    box(-5.695, 2.23, z, 0.45, 1.055, 0.715, ash, 0.012);
    box(-5.462, 2.23, z, 0.03, 1.04, 0.703, oak, 0.012);
    box(-5.437, 1.764, z, 0.032, 0.018, 0.234, brass);
  }
  part("厨房 · 备餐岛台");
  box(-3.111, 0.459, -0.54, 1.811, 0.842, 0.649, oak, 0.012);
  for (let i = 0; i < 27; i++)
    box(-3.984 + 0.0675 * i, 0.462, -0.205, 0.042, 0.8, 0.023, ash);
  box(-3.113, 0.916, -0.54, 1.95, 0.078, 0.79, pearl, 0.025);
  box(-3.714, 0.968, -0.609, 0.503, 0.026, 0.32, ash, 0.013);
  for (let i = 0; i < 3; i++)
    oval(
      -3.849 + i * 0.12,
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
  // 带支撑脚的淋浴凳及防滑踏面。
  for (let z of [-3.467, -3.172]) {
    rod([0.506, 0.093, z], [0.506, 0.514, z], 0.019, steel);
    rod([0.48, 0.49, z], [0.93, 0.49, z], 0.017, steel);
  }
  for (let i = 0; i < 6; i++)
    box(0.686, 0.537, -3.518 + 0.08 * i, 0.453, 0.047, 0.068, ash, 0.012);
  for (let i = 0; i < 7; i++)
    box(-0.599, 0.097, -3.452 + i * 0.107, 1.617, 0.003, 0.022, 0x99b8af);
  part("卫浴 · 坐便器");
  box(-1.794, 0.435, -2.047, 0.254, 0.793, 0.467, white, 0.055);
  cyl(-1.785, 0.839, -2.047, 0.047, 0.016, steel);
  oval(-1.446, 0.238, -2.047, 0.323, 0.23, 0.2, white);
  oval(-1.426, 0.445, -2.047, 0.331, 0.051, 0.228, pearl);
  for (let z of [-2.422, -1.672]) {
    rod([-1.93, 0.779, z], [-1.26, 0.779, z], 0.022, brass);
    rod([-1.26, 0.779, z], [-1.26, 0.669, z], 0.022, brass);
    rod([-1.26, 0.669, z], [-1.93, 0.669, z], 0.022, brass);
  }
  part("卫浴 · 镜柜与洗手池");
  box(-1.89, 0.513, -0.766, 0.089, 0.624, 1.185, oak);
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
  box(-1.91, 1.754, -0.771, 0.05, 0.533, 0.388, oak);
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
        1.389,
        -3.793 + (i % 2) * 0.042,
        0.045,
        2.626,
        i % 2 ? 0xe0cca5 : 0xf8eacd,
      );
  for (let x of [1.939, 5.146])
    rod([x, 2.716, -3.784], [x, 2.716, -3.92], 0.023, brass);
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
  // 南向户外休闲平台
  part("露台 · 休闲桌椅");
  for (let i of [-1, 1]) chair(4.72 + i * 0.8, -0.061, 5.02, i * 1.82, pearl);
  cyl(4.72, -0.033, 5.02, 0.286, 0.056, dark);
  cyl(4.72, 0.274, 5.02, 0.042, 0.56, dark);
  cyl(4.72, 0.575, 5.02, 0.424, 0.055, white);
  mug(4.53, 0.603, 4.929, jade);
  mug(4.876, 0.603, 5.118, clay);
  plant(2.22, -0.061, 5.366, 1.145);
  plant(1.767, -0.061, 4.597, 0.841);
}
// 客厅与卧室同侧，餐桌靠近备餐岛。对整组镜像，保留各家具局部坐标系。
for (const roomPart of scene.children) {
  if (/^(客厅|餐厅) · /.test(roomPart.name)) roomPart.scale.x = -1;
  if (roomPart.name === "客厅 · 茶几") roomPart.position.z = -0.268;
  if (roomPart.name === "餐厅 · 四人餐桌" || roomPart.name === "餐厅 · 花器")
    roomPart.position.set(-0.70,0,-0.13);
}

// 西翼：次卧和通往画室的书房
{
  const teal = 0x456e77,
    lake = 0x86b6bb,
    skyBlue = 0xabcbd1,
    sand = 0xf3dfb9,
    cedar = 0xc7905d,
    cocoa = 0x865334,
    clay = 0xc86842,
    marigold = 0xe7a545;
  const covers = [teal, clay, sand, green, marigold, lake, cocoa, white];
  part("西翼 · 橡木地板");
  for (let j = 0; j < 40; j++) {
    const split = 0.72 + ((j * 7) % 13) * 0.2;
    for (let [start, w] of [
      [-10, split],
      [-10 + split, 4 - split],
    ])
      box(
        start + w / 2,
        0.012,
        -3.9 + 0.2 * j,
        w - 0.004,
        0.024,
        0.196,
        [0xdfb789, 0xe7c398, 0xe1b885, 0xeacaa8, 0xd9ad7d][
          (j * 3 + (start === -10 ? 0 : 2)) % 5
        ],
      );
  }
  part("西翼 · 外墙与隔热窗");
  // 沿 x、z 两方向共用同一种窗框剖面；上段随整屋立面切换。
  function facade(x, z, w, side = false, opening = false) {
    const panel = (offset, y, length, height, depth, c, p = obj) =>
      side
        ? box(x, y, z + offset, depth, height, length, c, 0, p)
        : box(
            x + offset,
            y,
            z,
            length,
            height,
            depth,
            c,
            0,
            z === -4 ? obj : p,
          );
    panel(0, 0.56, w, 1.12, 0.16, 0xf8f1df);
    panel(0, 1.12, w, 0.04, 0.172, 0x52635d);
    if (!opening) {
      panel(0, 1.995, w, 1.71, 0.16, white, front);
      return;
    }
    panel(0, 2.68, w, 0.34, 0.16, white, front);
    panel(0, 1.83, w - 0.06, 1.32, 0.025, glass, front);
    for (let i = 0; i <= 3; i++)
      panel((i / 3 - 0.5) * (w - 0.05), 1.825, 0.05, 1.37, 0.12, dark, front);
    for (let y of [1.165, 2.485]) panel(0, y, w, 0.05, 0.19, dark, front);
  }
  for (let z of [-4, 4]) {
    facade(-9.65, z, 0.86);
    facade(-7.99, z, 2.46, false, z === -4);
    facade(-6.38, z, 0.76);
  }
  facade(-10, -1.76, 4.32, true);
  facade(-10, 2.76, 2.32, true);
  part("次卧 · 隔断与移门");
  for (let [x, w] of [
    [-8.76, 2.32],
    [-6.24, 0.32],
  ]) {
    wall(x, 0, w, 0.14, 1.12);
    box(x, 1.995, 0, w, 1.71, 0.14, white, 0, front);
  }
  box(-7, 2.54, 0, 1.2, 0.62, 0.14, white, 0, front);
  for (let x of [-7.6, -6.4])
    box(x, 1.127, 0, 0.055, 2.206, 0.18, cedar, 0, front);
  box(-7.6, 2.23, -0.118, 2.51, 0.055, 0.055, dark, 0, front);
  box(-8.22, 1.114, -0.12, 1.21, 2.17, 0.047, cedar, 0, front);
  box(-7.72, 1.08, -0.15, 0.043, 0.27, 0.022, dark, 0, front);

  part("次卧 · 云蓝软包床");
  // 床侧平织毯，浅蓝床品与柿色靠枕
  box(-7.795, 0.035, -2.22, 0.54, 0.022, 1.85, sand, 0.01);
  for (let z of [-3.07, -3.02, -1.42, -1.37])
    box(-7.795, 0.047, z, 0.52, 0.003, 0.022, teal);
  for (let x of [-9.46, -8.24])
    for (let z of [-3.35, -1.62]) cyl(x, 0.106, z, 0.048, 0.164, cocoa);
  box(-8.85, 0.265, -2.49, 1.51, 0.17, 2.2, cedar, 0.036);
  box(-8.85, 0.555, -3.66, 1.6, 1.06, 0.135, teal, 0.064);
  for (let j = 0; j < 6; j++)
    box(-9.492 + j * 0.257, 0.735, -3.578, 0.246, 0.64, 0.075, lake, 0.036);
  box(-8.85, 0.452, -2.47, 1.45, 0.205, 2.065, white, 0.076);
  box(-8.85, 0.588, -2.18, 1.47, 0.132, 1.55, skyBlue, 0.061);
  box(-8.85, 0.661, -2.863, 1.466, 0.056, 0.23, white, 0.026);
  for (let x of [-9.197, -8.503])
    box(x, 0.696, -3.258, 0.66, 0.235, 0.466, white, 0.108).rotation.x = 0.25;
  box(-8.85, 0.819, -3.015, 0.53, 0.235, 0.21, marigold, 0.092);
  box(-8.85, 0.67, -1.787, 1.48, 0.04, 0.48, teal, 0.018);
  for (let z of [-1.962, -1.908, -1.623])
    box(-8.85, 0.692, z, 1.455, 0.005, 0.017, sand);

  part("次卧 · 床头阅读灯");
  box(-7.703, 0.273, -3.48, 0.59, 0.498, 0.55, cedar, 0.022);
  for (let y of [0.158, 0.39]) {
    box(-7.703, y, -3.198, 0.538, 0.205, 0.032, white, 0.01);
    cyl(-7.703, y, -3.167, 0.021, 0.031, brass).rotation.x = pi / 2;
  }
  cyl(-7.705, 0.542, -3.53, 0.109, 0.04, brass);
  cyl(-7.705, 0.72, -3.53, 0.015, 0.33, brass);
  cyl(-7.705, 0.915, -3.53, 0.126, 0.225, 0xffe2a3, 0.183);
  part("次卧 · 分区衣柜");
  box(-6.373, 1.124, -2.75, 0.54, 2.2, 1.95, cedar);
  for (let j = 0; j < 4; j++) {
    const z = -3.48 + j * 0.486;
    box(-6.664, 1.148, z, 0.042, 2.115, 0.476, j < 2 ? white : 0xead3b4, 0.01);
    box(
      -6.705,
      1.07,
      z + (j % 2 ? -0.175 : 0.175),
      0.038,
      0.37,
      0.025,
      brass,
      0.008,
    );
  }
  plant(-9.48, 0.024, -0.573, 1.07);

  part("书房 · 橡木藏书架");
  box(-8.8, 0.936, 0.118, 2, 1.824, 0.044, cedar);
  for (let x of [-9.776, -8.8, -7.824])
    box(x, 0.936, 0.31, 0.048, 1.824, 0.36, cocoa);
  for (let j = 0; j <= 5; j++)
    box(-8.8, 0.048 + j * 0.355, 0.313, 2, 0.048, 0.38, cedar);
  for (let j = 0; j < 5; j++) {
    for (let k = 0; k < 2; k++) {
      const base = -9.746 + k * 0.976,
        y = 0.072 + j * 0.355;
      if ((j === 1 && k === 1) || (j === 3 && k === 0)) {
        for (let i = 0; i < 4; i++)
          box(
            base + 0.273,
            y + 0.028 + i * 0.056,
            0.325,
            0.39,
            0.055,
            0.273,
            covers[i + j],
            0.005,
          );
        cyl(base + 0.69, y + 0.086, 0.327, 0.07, 0.172, teal, 0.109);
        continue;
      }
      for (let i = 0; i < 11; i++) {
        const h = 0.191 + 0.011 * ((i * 7 + j * 3) % 10),
          x = base + 0.04 + i * 0.078;
        box(x, y + h / 2, 0.318, 0.071, h, 0.24, covers[(i * 5 + j + k) % 8]);
        if (i % 3 === 0)
          box(x, y + h - 0.054, 0.44, 0.063, 0.017, 0.006, brass);
      }
    }
  }
  plant(-9.479, 1.847, 0.307, 0.548);
  part("书房 · 工作站").position.z = 0.16;
  box(-9.47, 0.77, 2.55, 0.77, 0.06, 2.10, cedar, 0.019);
  for (let z of [1.6, 3.52])
    for (let x of [-9.75, -9.19]) box(x, 0.382, z, 0.06, 0.716, 0.06, dark);
  box(-9.49, 0.487, 3.303, 0.641, 0.505, 0.43, white, 0.018);
  for (let y of [0.362, 0.61]) {
    box(-9.163, y, 3.303, 0.024, 0.224, 0.398, 0xe9d4b3);
    box(-9.144, y + 0.05, 3.303, 0.02, 0.022, 0.164, brass);
  }
  // 一体机、键盘、鼠标和有高低层次的桌面收纳。
  box(-9.61, 0.814, 2.49, 0.253, 0.028, 0.31, dark);
  box(-9.659, 0.965, 2.49, 0.043, 0.285, 0.074, dark);
  box(-9.601, 1.171, 2.49, 0.07, 0.467, 0.799, dark, 0.025);
  box(-9.563, 1.171, 2.49, 0.009, 0.415, 0.751, 0x244854);
  for (let i = 0; i < 7; i++)
    box(
      -9.557,
      1.064 + i * 0.035,
      2.732 - 0.018 * (i % 3),
      0.005,
      0.011,
      0.17 + 0.036 * (i % 3),
      i % 3 ? lake : marigold,
    );
  box(-9.334, 0.816, 2.49, 0.18, 0.032, 0.496, dark, 0.012);
  for (let i = 0; i < 4; i++)
    box(-9.397 + i * 0.042, 0.834, 2.49, 0.032, 0.006, 0.46, 0x8da39e);
  oval(-9.32, 0.824, 2.11, 0.058, 0.024, 0.039, white);
  cyl(-9.64, 0.818, 1.732, 0.109, 0.036, teal);
  rod([-9.64, 0.833, 1.732], [-9.74, 1.228, 1.732], 0.017, brass);
  rod([-9.74, 1.228, 1.732], [-9.475, 1.307, 1.819], 0.017, brass);
  cyl(-9.475, 1.235, 1.819, 0.046, 0.155, teal, 0.136);
  plant(-9.561, 0.8, 3.436, 0.548);
  box(-9.342, 0.814, 3.037, 0.333, 0.028, 0.266, clay, 0.009);
  box(-9.34, 0.834, 3.037, 0.316, 0.012, 0.252, white);
  rod([-9.48, 0.848, 3.105], [-9.26, 0.848, 3.009], 0.008, dark);
  part("书房 · 人体工学椅");
  for (let i = 0; i < 5; i++) {
    const t = i * pi * 0.4,
      x = -8.61 + 0.295 * Math.cos(t),
      z = 2.5 + 0.295 * Math.sin(t);
    rod([-8.61, 0.152, 2.5], [x, 0.1, z], 0.024, dark);
    oval(x, 0.066, z, 0.042, 0.042, 0.042, dark);
  }
  cyl(-8.61, 0.275, 2.5, 0.045, 0.305, dark);
  box(-8.61, 0.473, 2.5, 0.514, 0.127, 0.536, teal, 0.059);
  box(-8.339, 0.762, 2.5, 0.115, 0.589, 0.529, lake, 0.053).rotation.z = -0.12;
  for (let z of [2.217, 2.783]) {
    box(-8.56, 0.561, z, 0.051, 0.252, 0.038, dark);
    box(-8.592, 0.691, z, 0.313, 0.048, 0.063, dark, 0.019);
  }
}

import { buildWing } from "./wing.js";
import { buildStudio } from "./studio.js";
import { buildGarden } from "./garden.js";
import { buildVillaShell } from "./villa-shell.js";
import { buildVillaInterior } from "./villa-interior.js";
import { buildStairs } from "./villa-stairs.js";
import { buildPartitions } from "./villa-partitions.js";
import { buildCourtyard } from "./villa-courtyard.js";
import { buildPool } from "./villa-pool.js";
import { createVillaMusic } from "./villa-music.js";
import { createResidents } from "./villa-residents.js";
const kit = { T, box, oval, cyl, rod, mesh, part, plant, front, roof, white, dark, oak, brass, glass, green, group, batch };
buildWing(kit);
buildStudio(kit);
buildGarden(kit);

const stairs = buildStairs(kit);
const upper = buildVillaShell(kit);
const upstairs = buildVillaInterior(kit);
const eastCourt = buildPool(kit);
const courtyard = buildCourtyard(kit);
const partitions = buildPartitions(kit);
const people = createResidents(T, scene);
const { lin: person, zhou: companion } = people;
Promise.all([person.userData.ready, companion.userData.ready]).then(() => {
  document.body.dataset.residents = "ready";
  refresh();
});
const music = createVillaMusic(upstairs.piano, (playing) => {
  const control = $("#play-piano");
  if (control) {
    control.textContent = playing ? "停止演奏" : "演奏《栖光》";
    control.setAttribute("aria-pressed", String(playing));
  }
  dirty = true;
});

part("一键呼救器");
box(1.33, 0.86, 2.38, 0.075, 0.22, 0.18, white, 0.03);
const alarmMat = new T.MeshBasicMaterial({ color: 0x19c994 });
oval(1.28, 0.86, 2.38, 0.03, 0.067, 0.067, alarmMat);
const beacon = group("定位");
for (let i = 0; i < 3; i++) {
  let m = mesh(
    new T.RingGeometry(0.91, 1, 60),
    new T.MeshBasicMaterial({
      color: 0xff331c,
      transparent: true,
      side: T.DoubleSide,
    }),
    0.62,
    0.07,
    2.38,
    beacon,
  );
  m.rotation.x = -pi / 2;
}
const heat = group("温度"),
  air = group("新风"),
  power = group("电能"),
  transfer = group("电能 · 储能支路", power);
for (const [i, [name, x, z, w, d]] of zoneData.entries()) {
  const level = i >= lowerCount ? 3.176 : 0;
  let mat = new T.MeshBasicMaterial({
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
  });
  let tile = box(x, level + 0.12, z, w - 0.08, 0.012, d - 0.08, mat, 0, heat);
  tile.castShadow = false;
  let light = new T.PointLight(0xffbb70, 0, 5);
  light.position.set(x, level + 2.17, z);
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
  const dots = new T.InstancedMesh(
    new T.IcosahedronGeometry(0.073, 0),
    new T.MeshBasicMaterial({ color }),
    10,
  );
  dots.frustumCulled = false;
  parent.add(dots);
  const stream = { dots, trail, path, parent, reverse: false };
  flows.push(stream);
  return stream;
}
for (let x of [-11.4, -7, -4.68, -0.61, 2.65])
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
for (const x of [-6.3, -3.5, -0.95, 3.05])
  flow(air, [[x, 4.92, -3.72], [x, 4.7, -2.05], [x, 4.55, 0],
    [x + 0.15, 4.47, 0.85], [x + 0.7, 4.36, 1.47]], 0x11bbff);
const solarFlow = flow(
  power,
  [
    [-8.5, 6.64, -2.5],
    [0, 6.64, -2.5],
    [5.9, 6.64, -2.5],
    [6.78, 6.42, -2.5], [6.78, 5.98, -2.5], [6.68, 2.7, -2],
    [6.54, 1.68, 0.23],
  ],
  0xffcb25,
);
const batteryFlow = flow(transfer, [
  [6.54, 1.68, 0.23], [6.68, 1.44, 1.42],
  [6.63, 1.16, 2.83], [6.44, 0.74, 3.33],
], 0x22ced0);
// 屋面接入配电箱，储能支路随调度结果双向流动。
const junction = group("逆变与配电", power);
box(6.3, 1.62, 0.23, 0.44, 0.72, 0.72, white, 0.04, junction);
box(6.53, 1.62, 0.23, 0.03, 0.48, 0.54, dark, 0.01, junction);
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
people.addShadows(contact);
part("庭院 · 环境投影");
for (let [x, z, w, d, y] of [
  [-8.7,6.71,3,2.3,0.045], [-4.092,7.181,1.53,1.86,0.054],
  [-5.375,7.34,1.8,3.2,0.054], [-3.7,1.87,3.36,2.74,0.029],
  [-8.8,-2.49,2.5,3.21,0.029], [4.66,-1.975,3.4,2.96,0.059],
  [-8.59,2.5,1.33,1.15,0.029], [3.62,6.58,4.6,1.7,-0.245],
  [-15.33,-3.6,3.2,3.2,-0.246],
  [2, 2.38, 1.9, 3, 0.07],
  [3.7, 1.402, 1.8, 1.65, 0.071],
  [-1, 2.55, 46, 29, -0.94],
  [-15.18, 2.1, 3, 3, -0.246],
  [-13.12,-2.24,1.6,2.7,0.05],
  [-13.17,1.61,1.5,1.56,0.029],
  [-12.08,1.67,0.87,0.87,0.029],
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
for (const floor of ["橡木地板", "西翼 · 橡木地板", "南翼 · 橡木地板", "艺体翼 · 橡木地板", "二层 · 橡木拼板与洞石地坪"].map(
  (n) => scene.getObjectByName(n).children[0],
)) {
  floor.material = solid.clone();
  floor.material.map = woodMap;
  const { position, uv } = floor.geometry.attributes;
  for (let j = 0; j < position.count; j++)
    uv.setXY(j, position.getX(j) / 2, position.getZ(j) / 0.9);
}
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
  UsersRound,
  Play,
  Footprints,
  SquareStack,
  ChevronLeft,
  ChevronRight,
  Pause,
  Piano,
  MoveUpRight,
  SunMedium,
  Gauge,
  ShieldCheck,
  Wind,
  Leaf,
  Lightbulb,
  Route,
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
import { comfort, solarChart, energyAt } from "./analytics.js";
import { createWalk } from "./walk.js";
import { createRoutes } from "./routes.js";
let floor = 1, sceneFocus = "", follow = false, lens = 0;
const walk = createWalk({
  T, cam, orbit, scene, zoneData, canvas: r.domElement,
  onFloor(n) {
    floor = n;
    if (view === 2) {
      syncViewButtons();
      if (!extended && (mode === 2 || mode === 4)) update();
    }
  },
});
import { createShowcase } from "./villa-showcase.js";
const showcase = createShowcase({
  people, music, cinema: upstairs.cinema, show, refresh,
  respond() { switchMode(1); $("#call").click(); },
  frameShot(shot, keepTime) {
    const [, , projection, level, at, eye, aim, angle, , kind] = shot;
    go(projection, false, level);
    sceneFocus = kind || "tour";
    lens = angle;
    displayFloors();
    follow = kind === "zhou" || kind === "portrait-zhou";
    const pos = [...eye], target = [...aim];
    if (follow) {
      target[0] = companion.position.x;
      pos[0] = target[0] - 0.20;
      pos[2] = kind === "portrait-zhou" ? 2.32 : 2.51;
    }
    document.body.classList.add("closeup");
    framing();
    focusAt(pos, target);
    if (!keepTime) setTime(at);
  },
});
const shift = V();
const routes = createRoutes(T, cam, walk, {
  shift,
  showLevel(level) {
    if (level === "split") go(4, false, 1);
    else go(1, false, level === "upper" ? 2 : 1);
  },
});
let metric = 0,
  manual = {};
const presets = [
  [16, 14, 12, 6, 9, 6, 8, 9, 14, 11, 14, 11, 8, 9, 10, 12, 16],
  zoneData.map(() => 0),
  [3, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 3, 0, 0, 0, 1, 0],
  [0, 0, 0, 2, 2, 1, 0, 2, 1, 0, 0, 0, 2, 1, 0, 2, 1],
];
let mode = 0,
  view = 0,
  labels = true, exteriorLabels = false,
  hour = 10,
  alarm = 0,
  vent = true,
  temp = 24,
  pv = true,
  battery = false,
  smart = 0,
  load = 2.4,
  lab = null,
  extended = false,
  move,
  active = null;
const views = [
  [[1.2, 22.3, 31.9], [-3.4, 0.55, 2.35]],
  [[-3.9, 33.2, 2.501], [-3.9, 0.32, 2.5]],
  [[0.79, 1.55, 3.67], [-2.15, 1.04, 0.8]],
  [[14.45, 13.35, 36.7], [-1.7, 1.58, 2.48]],
  [[10.1, 29.7, 39.6], [-2.5, 4.49, 0.36]],
];
const upperViews = [
  [[3.3, 18.55, 22.6], [-2.1, 3.84, 0.45]],
  [[-2, 27, 0.601], [-2, 3.4, 0.6]],
];
const upperParts = [...upper.core, ...upper.balcony, ...upstairs.furniture, stairs.guard];
const enclosed = [...upper.front, ...upper.roof, ...upstairs.overhead, arrayPV];
const resting = new Map(upperParts.map(g => [g, g.position.clone()]));
import { createFire } from "./fire.js";
import { createWater } from "./water.js";
import { createTwin } from "./twin.js";
import { createAccess } from "./access.js";

const topics = [
  null, ["安全", "一键呼救", "火灾疏散", createFire],
  ["舒适", "室内环境", "轮椅通行", createAccess],
  ["绿色", "光伏供电", "雨水回用", createWater],
  ["智慧", "场景联动", "设备运维", createTwin],
];
function focusAt(pos, target) {
  move = {
    start:performance.now(), from:cam.position.clone(), to:V(...pos),
    old:orbit.target.clone(),target:V(...target)
  };
}
function overview() {
  if (mode===4) focusAt([15.5,4.4,2.4],[6.32,1.05,0]);
  else if (mode===3) focusAt([6.2,8.8,31.5],[-1.6,0.86,7.8]);
}
function refresh() {
  dirty=true;
  r.shadowMap.needsUpdate=true;
}
import { frameViewport } from "./villa-camera.js";
function framing() {
  const pose = floor === 2 && view < 2 ? upperViews[view] : views[view];
  frameViewport({
    cam, view, floor, shift, pose, lens, focus: sceneFocus, panel,
    pinned: extended || mode === 3 || !!alarm,
  });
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
  if (eco) contactPass?.release();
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
function syncViewButtons() {
  const selected = view === 3 ? "all" : view === 4 ? "split" : String(floor);
  for (const b of document.querySelectorAll("#levels button")) {
    const on = b.dataset.level === selected;
    b.classList.toggle("on", on);
    b.setAttribute("aria-pressed", String(on));
  }
  document.body.dataset.level = selected;
  document.body.dataset.view = ["perspective", "plan", "walk", "exterior", "split"][view];
  document.querySelectorAll("footer button[data-view]").forEach(b => {
    const on = b.dataset.view === "labels" ? (view === 3 && mode === 0 ? exteriorLabels : labels) : b.dataset.view === "tour" ? mode === 7 : Number(b.dataset.view) === view;
    b.classList.toggle("on", on);
    b.setAttribute("aria-pressed", String(on));
  });
}
function displayFloors() {
  const close1 = view === 0 && !!sceneFocus && floor === 1;
  const close2 = view === 0 && !!sceneFocus && floor === 2;
  const intact = view === 3 || view === 2 || (close1 && sceneFocus === "tour"), split = view === 4;
  const shown = intact || split || floor === 2;
  shift.set(0, split ? 5.7 : 0, split ? -6.6 : 0);
  for (const g of upperParts) {
    g.visible = shown;
    g.position.copy(resting.get(g)).add(shift);
  }
  for (const g of enclosed) g.visible = intact;
  companion.visible = shown;
  roof.visible = front.visible = intact || (!split && floor === 2);
  partitions.lower.visible = front.visible || close1;
  partitions.ceiling1.visible = view === 2 || close1;
  partitions.upper.visible = partitions.ceiling2.visible = view === 2 || close2;
  if (close2) for (const g of [...upper.front, ...upper.roof, ...upstairs.overhead]) g.visible = true;
  for (const g of courtyard.facade) g.visible = roof.visible;
  for (let i = 0; i < lights.length; i++) {
    const above = i >= lowerCount;
    const l = lights[i];
    l.position.y = above ? 5.346 + shift.y : 2.17;
    l.position.z = zoneData[i][2] + (above ? shift.z : 0);
    l.visible = (!above || shown) && ((!extended && mode === 4) || hour >= 18 || hour <= 6);
  }
  refresh();
}
function go(i, instant = false, targetFloor = floor) {
  if ((mode === 5 && (i === 3 || i === 2)) ||
    (extended && (i === 2 || (mode <= 2 ? i >= 3 : i !== 3))) ||
    ((mode === 1 || extended) && targetFloor !== 1) ||
    (i === 4 && ![0, 5].includes(mode)) || (i === 3 && mode === 2 && !extended)) {
    switchMode(0);
  }
  if (view === 2) walk.exit();
  follow = false;
  lens = 0;
  sceneFocus = "";
  document.body.classList.toggle("closeup", extended && mode === 4);
  floor = targetFloor;
  view = i;
  syncEnergy();
  beacon.visible = !!alarm && i !== 3;
  displayFloors();
  const choice = floor === 2 && i < 2 ? upperViews[i] : views[i];
  const [pos, target] = choice.map(a => V(...a));
  if (i === 2) {
    move = null;
    walk.enter(floor);
  } else if (instant) {
    cam.position.copy(pos);
    orbit.target.copy(target);
    move = null;
  } else focusAt(pos.toArray(), target.toArray());
  if (extended && i === 3) overview();
  if (extended && mode === 1 && i === 1) focusAt([-3.8,32,1.601],[-3.8,0,1.6]);
  if (extended && mode === 2 && i === 1) focusAt([-2,32,2.501],[-2,0,2.50]);
  if (mode === 3 && !extended && i === 3) focusAt([12.1, 22.7, 24.8], [-1.6, 2.9, 0.9]);
  framing();
  syncViewButtons();
  if (!extended && (mode === 2 || mode === 4)) update();
  else tags();
}
orbit.addEventListener("start", () => { move = null; follow = false; showcase.pause(); });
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
    ["Route", "动线"],
    ["UsersRound", "人物"],
  ],
  (i) => switchMode(i),
);
const viewTools = [
  ["Axis3d", "透视", "0"], ["Scan", "俯视", "1"],
  ["Footprints", "漫游", "2"], ["Tags", "标注", "labels"],
  ["Play", "导览", "tour"],
];
menu("footer", viewTools, i => {
  if (i === 3) {
    if (view === 3 && !mode) exteriorLabels = !exteriorLabels;
    else labels = !labels;
    tags();
    return;
  }
  if (i === 4) return switchMode(7);
  userView(i, view === 3 || view === 4 ? 1 : floor);
});
document.querySelectorAll("footer button").forEach((b, i) => {
  b.dataset.view = viewTools[i][2];
  b.id = "view-" + b.dataset.view;
});
function userView(i, n) {
  if (mode >= 5 || (!mode && panel.innerHTML)) switchMode(0);
  if (mode === 3 && !extended && i !== 3) switchMode(0);
  go(i, false, n);
}
for (const b of document.querySelectorAll("#levels button")) {
  b.onclick = () => {
    const dir = b.dataset.level;
    if (dir === "all" || dir === "split") userView(dir === "all" ? 3 : 4, 1);
    else userView(view < 3 ? view : 0, Number(dir));
  };
}
$("#logo").innerHTML = icon("House");
$(".clock i").outerHTML = icon("Sun");
$("#test").innerHTML = icon("Gauge");
$("#reset").innerHTML = icon("RotateCcw");
$("#full").innerHTML = icon("Maximize");
$("#full").onclick = () =>
  document.fullscreenElement
    ? document.exitFullscreen()
    : document.documentElement.requestFullscreen();
$("#reset").onclick = () => {
  labels = vent = pv = true;
  exteriorLabels = false;
  people.reset();
  floor = 1;
  temp = 24;
  load = 2.4;
  battery = false;
  metric = 0;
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
  courtyard.tick(atmosphere.uniforms.day.value);
  led.color.set(!extended && mode === 4 && smart === 1 ? 0x717572 : 0x39efa0);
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
  if (mode !== 7) upstairs.cinema.setPlaying(!extended && mode === 4 && smart === 2);
  tv.emissive.set(!extended && mode === 4 && smart === 2 ? 0x508bde : 0);
  lights.forEach(
    (l, i) => {
      const controlled = mode === 4 && !extended;
      l.visible = (i < lowerCount || companion.visible) && (controlled || h >= 18 || h <= 6);
      l.intensity = controlled ? (manual[i] ?? presets[smart][i]) :
        (h >= 18 || h <= 6 ? presets[0][i] * 0.72 : 0);
      l.color.set([0xffda9d,0xffda9d,0xffaa63,0xff9942][smart]);
    },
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
  const topic = topics[mode];
  if (topic) {
    title = ["居住安全","健康舒适","绿色低碳","智慧便捷"][mode-1];
    body = '<div class="topics">' + topic.slice(1,3).map((label,i)=>
      btn(label,"topic"+i, i===Number(extended)?"on":"")).join("")+'</div>'+body;
  }
  panel.scrollTop = 0;
  panel.innerHTML =
    row("<h2>" + title + "</h2>" + btn(icon("X"), "close")) +
    body +
    '<div id="info"></div>';
  if (topic) for(let i=0;i<2;i++) {
    const b=$("#topic"+i);
    b.setAttribute("aria-pressed",String(extended===!!i));
    b.onclick=()=>{if(extended!==!!i) switchMode(mode,!!i)};
  }
  $("#close").setAttribute("aria-label","关闭面板");
  $("#close").onclick = () => switchMode(0);
  createIcons({ icons });
  framing();
}
function residentView() {
  if (view !== 0) go(0);
  sceneFocus = "lin";
  lens = 34;
  framing();
  focusAt([0.12, 2.5, 6.52], [0.84, 0.95, 2.38]);
  document.body.classList.add("closeup");
}
function switchMode(i,extra=false) {
  showcase.close();
  follow = false;
  floor = 1;
  sceneFocus = "";
  lens = 0;
  document.body.dataset.mode = String(i);
  if(lab){
    actors.splice(actors.indexOf(lab.root),1);
    lab.dispose();
    lab=null;
  }
  extended=extra;
  routes.hide();
  manual = {};
  highlight(null);
  mode = i;
  alarm = smart = 0;
  active = null;
  panel.innerHTML = "";
  document
    .querySelectorAll("nav button")
    .forEach((b, j) => b.classList.toggle("on", i === j));
  if(extended){
    show("",'<section id="experiment"></section>');
    go(mode<=2 ? 1 : 3);
    setTime(10);
    lab=topics[i][3]({T,scene,group,box,oval,cyl,rod,batch,walk,refresh,focusAt,overview});
    actors.push(lab.root);
    lab.mount($("#experiment"));
    refresh();
    return;
  }
  if (i === 1) {
    show(
      "安全 · 一键呼救",
      '<p>客厅沙发旁设有紧急按钮。点击呼救，查看住户位置和救援进度。</p><b id="result"></b><div id="steps"></div><p id="note"></p>' +
        btn("模拟呼救", "call", "primary"),
    );
    $("#call").onclick = () => {
      alarm = (alarm + 1) % 3;
      if (alarm === 1) residentView();
      if (!alarm) go(0);
      update();
    };
  }
  if (i === 2) {
    show(
      "舒适 · 室内环境",
      '<p>拖动顶部时间查看日照变化。蓝色粒子表示通风路径。</p>空调设定　<b id="result"></b><input id="ac" aria-label="空调温度" type="range" min="18" max="30" value="' +
        temp +
        '"><div id="metrics"></div><p id="note"></p>' +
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
      '21 组光伏 · 实时功率<br><b id="result"></b><div id="daily"></div><p id="note"></p>住宅负载　<span id="watts"></span><input id="load" aria-label="用电负载" type="range" min=".5" max="9" step=".1" value="' +
        load +
        '">' +
        '<div class="row">' + btn("", "battery") + btn("", "grid") + '</div>',
    );
    $("#load").oninput = (e) => {
      load = +e.target.value;
      update();
    };
    $("#battery").onclick = () => {
      battery = !battery;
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
        '<b id="result"></b><p id="note"></p><div id="switches"></div><small>点击房间可单独开关灯光</small>',
    );
    for (let j = 0; j < 4; j++)
      $("#s" + j).onclick = () => {
        manual = {};
        smart = j;
        updateLights();
      };
  }
  if (i === 5) {
    show(
      "户型 · 生活动线",
      '<p>一层 200 m² · 二层 128 m² · 共 12 条动线</p><div id="choices"></div>预计步行距离<br><b id="routeLength"></b><p id="routeTip"></p><small>按 4 cm 网格绕开家具，模拟通行半径 20 cm。跨层按楼梯实际高差计入路程。</small>',
    );
  }
  if (i === 6 || i === 7) {
    setTime(11);
    if (i === 6) showcase.peoplePanel();
    else showcase.tour();
    return;
  }
  go(i === 3 || i === 0 ? 3 : (i === 5 || i === 2) ? 1 : 0, !cam.position.length());
  setTime(i === 4 ? 20 : 10);
  if (i === 5) routes.mount();
}
function updateLights() {
  setTime(hour);
}
function syncEnergy() {
  power.visible = !extended && mode === 3 && view === 3;
  if (extended || mode !== 3) return;
  const e = energyAt(hour, load, pv, battery);
  solarFlow.dots.visible = solarFlow.trail.visible = e.gen > 0;
  transfer.visible = e.charge > 0 || e.discharge > 0;
  batteryFlow.reverse = e.discharge > 0;
  const color = batteryFlow.reverse ? 0x4cbcff : 0x17f6af;
  batteryFlow.trail.material.color.set(color);
  batteryFlow.dots.material.color.set(color);
  return e;
}
function update() {
  dirty = true;
  person.userData.signal(!!alarm);
  beacon.visible = !!alarm && view !== 3;
  alarmMat.color.set(alarm ? 0xff3015 : 0x19c994);
  heat.visible = !extended && mode === 2;
  air.visible = heat.visible && vent;
  const energy = syncEnergy();
  if(extended) return tags();
  const result = $("#result"),
    note = $("#note");
  if (mode === 1) {
    $("#steps").innerHTML = ["监测", "呼救", "接警"]
      .map(
        (n, i) =>
          '<span class="' +
          (i === 1 && alarm === 1 ? "alarm" : i <= alarm ? "done" : "") +
          '">' +
          n +
          "</span>",
      )
      .join("");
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
    const c = comfort(metric, hour, temp, vent, floor);
    $("#metrics").innerHTML = c.html;
    $("#metrics")
      .querySelectorAll("button")
      .forEach(
        (b, i) =>
          (b.onclick = () => {
            metric = i;
            update();
          }),
      );
    const start = floor === 2 ? lowerCount : 0;
    heat.children.forEach((m, i) => {
      m.visible = (i >= lowerCount) === (floor === 2);
      if (m.visible) m.material.color.set(c.colors[i - start]);
    });
    for (const stream of flows) if (stream.parent === air) {
      stream.dots.visible = stream.trail.visible = (stream.path.points[0].y > 3) === (floor === 2);
    }
    note.textContent = c.summary;
    $("#fan").textContent = vent ? "关闭新风" : "开启新风";
  }
  if (mode === 3) {
    const { gen, grid, charge, discharge, direct, surplus, soc } = energy;
    $("#daily").innerHTML = solarChart(hour, load, pv, battery);
    result.textContent = gen.toFixed(2) + " kW";
    $("#watts").textContent = load.toFixed(1) + " kW";
    note.innerHTML = `电网购电 ${grid.toFixed(2)} kW　直供 ${direct.toFixed(2)} kW<br>` +
      (battery ? `电池 ${soc.toFixed(1)}% · ${discharge ? "放电" : "充电"} ${(discharge || charge).toFixed(2)} kW<br>` : "") +
      `未利用余电 ${surplus.toFixed(2)} kW`;
    $("#battery").textContent = battery ? "储能已开 · 12 kWh" : "启用储能";
    $("#battery").classList.toggle("on", battery);
    $("#battery").setAttribute("aria-pressed", String(battery));
    $("#grid").textContent = pv ? "关闭光伏" : "启用光伏";
    $("#grid").classList.toggle("on", pv);
  }
  if (mode === 4) {
    for (let j = 0; j < 4; j++) $("#s" + j).classList.toggle("on", j === smart);
    $("#switches").innerHTML = zoneData
      .map(([n], i) =>
        btn(
          n + (lights[i].intensity ? " · 亮" : " · 关"),
          "light" + i,
          lights[i].intensity ? "on" : "",
        ),
      )
      .join("");
    lights.forEach(
      (l, i) =>
        ($("#light" + i).onclick = () => {
          manual[i] = l.intensity ? 0 : presets[0][i];
          updateLights();
        }),
    );
    result.textContent = Object.keys(manual).length
      ? "自定义照明"
      : ["全屋暖光", "全屋熄灯", "客厅微光", "夜间引导"][smart];
    note.innerHTML =
      "照明开启　" +
      lights.filter((l) => l.intensity).length +
      " / " + zoneData.length + " 区<br>空调设定　" +
      ["24 °C", "关闭", "25 °C", "26 °C"][smart] +
      "<br>影音设备　" +
      (smart === 2 ? "播放中" : "待机");
  }
  tags();
}
function tags() {
  dirty = true;
  const vals = mode === 2 ? comfort(metric, hour, temp, vent, floor).labels : [];
  let data = roomsAt(floor).map(([n, x, z], i) => [
    n + (mode === 2 ? "\n" + vals[i] : ""),
    x,
    1.7 + (floor === 2 ? 3.176 : 0),
    z,
  ]);
  if (view === 4) data = [["二层 · 128 m²", -10, 10.8, -5.7], ["一层 · 200 m²", -13.9, 2.4, 0]];
  if (view === 3)
    data = !mode ? [
      ["屋顶光伏", -2.7, 6.87, 0.6], ["映枫池", -12.6, 0.68, 8],
      ["东庭泳池", 11, 0.78, 4.3], ["琴厅", 4.32, 4.44, 4],
      ["客厅", 1.12, 1.74, 4.5],
    ] : mode !== 3 ? [] : [
      ["屋顶光伏", -2, 6.72, 0],
      [mode === 3 && battery ? "储能 " + energyAt(hour, load, pv, battery).soc.toFixed(0) + "%" : "储能电池", 6.4, 1.2, 3.3],
    ];
  if (mode === 1 && view !== 3)
    data = [
      [["呼救按钮", "紧急求助", "已接警"][alarm], alarm ? 1.43 : 2.28, alarm ? 1.18 : 1.51, 2.38],
      ["林女士", 0.35, alarm ? 1.92 : 2.37, 2.38],
    ];
  if(extended) data = mode===3 ?
    [["南翼集水沟",-1.63,3.22,6.4],["过滤器",-1.56,1.16,8.93],["蓄水池",3.45,-0.24,10.72],["喷灌",-5.5,0.45,10.14]] : [];
  const showTags = view === 3 && !mode ? exteriorLabels : labels;
  if (view === 2 || !showTags || mode >= 5) data = [];
  const tagsButton = $("#view-labels");
  tagsButton.disabled = mode >= 5 || (extended && mode !== 3) || view === 2;
  const pressed = showTags && !tagsButton.disabled;
  tagsButton.classList.toggle("on", pressed);
  tagsButton.setAttribute("aria-pressed", String(pressed));
  $("#tags").innerHTML = "";
  rooms = data.map(([n, x, y, z]) => {
    let el = document.createElement("span");
    el.textContent = n;
    if (view === 1 && mode === 2) el.classList.add("plan");
    if (view === 1 && mode === 0) {
      el.classList.add("plan");
      el.innerHTML +=
        "<em>" +
        zoneData
          .find((d) => d[0] === n)
          .slice(3, 5)
          .reduce((a, b) => a * b, 1) +
        " m²</em>";
    }
    if (n === "紧急求助") el.classList.add("risk");
    $("#tags").append(el);
    el.tabIndex = 0;
    el.setAttribute("role", "button");
    el.onkeydown = e => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        el.click();
      }
    };
    el.onclick = () => {
      if (view === 3 && !mode) {
        if (n === "屋顶光伏") return switchMode(3);
        if (n === "客厅") return switchMode(6);
        switchMode(7);
        return showcase.tour(n === "映枫池" ? 1 : n === "琴厅" ? 6 : 8);
      }
      if (view === 4) userView(0, n.startsWith("二层") ? 2 : 1);
      else if (n === "呼救按钮") $("#call").click();
      else if (n.startsWith("储能")) focusAt([12.7, 3.7, 4.2], [6.43, 1.31, 1.91]);
      else if (mode === 1) residentView();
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
  if (lab) {
    if(lab.pick) lab.pick(ray.intersectObject(lab.root,true).find(h=>{
      for(let o=h.object;o;o=o.parent) if(!o.visible) return false;
      return true;
    }));
    return;
  }
  let hit = ray
    .intersectObjects(
      scene.children.filter(
        (g) =>
          g.visible && g.isGroup && ![air, heat, power, beacon].includes(g),
      ),
    )
    .find((h) => {
      if (h.object.material === contact) return false;
      for (let child = h.object; child; child = child.parent) if (!child.visible) return false;
      return true;
    });
  if (!hit) return;
  let g = hit.object;
  while (g.parent !== scene) g = g.parent;
  if (hit.object === upstairs.piano.keys && hit.instanceId !== undefined) {
    showcase.sound(hit.instanceId + 21);
    return;
  }
  if (g === person || g === companion) {
    if (mode === 1 || mode === 6) people.greet(g === person ? "lin" : "zhou");
    else {
      switchMode(6);
      if (g === companion) showcase.peoplePanel("zhou");
    }
    return;
  }
  if (g.name.includes("三角钢琴") && (mode === 0 || mode === 7)) {
    switchMode(7);
    showcase.tour(6, false, true);
    return;
  }
  if (hit.object === upstairs.cinema.screen && mode !== 4) {
    if ($("#screen-power")) $("#screen-power").click();
    else { switchMode(7); showcase.tour(7); }
    return;
  }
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
        : g === arrayPV
          ? "21 组组件 · 峰值功率 8.4 kW"
          : g.name.includes("影音")
            ? !extended && mode === 4 && smart === 2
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
const actors = [person, companion, beacon, air, power, eastCourt.water];
const cachedMatrix = new T.Matrix4(),
  pvMatrix = new T.Matrix4();
// 已知动态物体的最大活动范围，裁掉未变化的屏幕区域。
const residentBounds = new T.Box3(V(-0.15, -0.1, 1.61), V(1.54, 2.25, 3.17));
const companionBounds = new T.Box3(V(-8.75, 3.19, 0.09), V(4.33, 5.49, 1.82));
const poolBounds = new T.Box3(V(9.19, -0.24, -2.01), V(12.81, -0.21, 8.01));
const airBounds = new T.Box3(V(-12.2, -0.1, -4.7), V(3, 2.18, 5));
const clipBounds = new T.Box3();
let dirty = true;
import { createContactPass } from "./villa-render.js";
const contactPass = createContactPass(r, scene, cam);
function draw() {
  if (!eco) {
    if (contactPass) contactPass.draw(view === 2 || cam.position.distanceToSquared(orbit.target) < 49);
    else r.render(scene, cam);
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
  if (!repaint && !lab && !power.visible && !beacon.visible) {
    const region = air.visible ? airBounds : residentBounds;
    const bounds = clipBounds.copy(region).union(poolBounds);
    if (companion.visible) {
      bounds.union(companionBounds);
      if (shift.y) bounds.union(companionBounds.clone().translate(shift));
    }
    bounds.applyMatrix4(pvMatrix);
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
import { benchmark } from "./benchmark.js";
let lastStep;
const bench = benchmark({
  renderer: r,
  quality: () => eco ? "性能模式" : "画质模式",
  prepare(index) {
    lastStep = -1;
    if (index === 0) $("#reset").click();
    if (index === 2) go(2);
    if (index === 3) switchMode(2);
    if (index === 4) switchMode(4);
    orbit.enabled = false;
  },
  apply(index, elapsed) {
    const step = Math.floor(elapsed * (index === 2 ? zoneData.length : 10) / 30);
    if (index === 1) {
      const angle = elapsed * pi / 15, radius = 33 + 5 * Math.sin(angle * 3);
      const [x, , z] = views[3][1];
      cam.position.set(x + radius * Math.sin(angle), 22, z + radius * Math.cos(angle));
    } else if (index === 2) {
      if (lastStep !== step) walk.teleport(step % zoneData.length);
      walk.advance(Math.sin(elapsed * pi / 1.5));
    } else if (lastStep !== step) {
      if (index === 3) {
        metric = step % 4;
        setTime(7 + step);
      }
      if (index === 4) $("#s" + (step % 4)).click();
    }
    lastStep = step;
  },
  finish() {
    orbit.enabled = true;
    $("#reset").click();
  },
});
let debug = false;
window.addEventListener("keydown", (e) => {
  if (e.repeat || e.ctrlKey || e.altKey || e.metaKey || $("#benchmark").open) return;
  if (showcase.keys(e)) return;
  if (e.key === "Escape") {
    if (view === 2) userView(0, floor);
    else if (mode || panel.innerHTML) switchMode(0);
    return;
  }
  if (e.key.toLowerCase() === "b") bench.open();
  if (e.key.toLowerCase() === "q") quality();
  if (e.key.toLowerCase() === "f") {
    debug = !debug;
    $("#status").textContent = debug ? fps + " FPS" : (eco ? "性能模式" : "画质模式") + "　/　模拟数据";
  }
});
let count = 0,
  last = performance.now(),
  fps = 0;
const flowMatrix = new T.Matrix4(), flowPoint = V();
function frame(now) {
  bench.before();
  let t = now / 1000;
  showcase.tick(now);
  people.tick(t, cam, eco, alarm, shift);
  if (follow) {
    if (move) {
      move.to.x = companion.position.x - 0.2;
      move.target.x = companion.position.x;
    } else {
      const dx = companion.position.x - orbit.target.x;
      cam.position.x += dx;
      orbit.target.x += dx;
    }
  }
  if (move) {
    let k = T.MathUtils.clamp((now - move.start) / 700, 0, 1);
    k = k * k * (3 - 2 * k);
    cam.position.lerpVectors(move.from, move.to, k);
    orbit.target.lerpVectors(move.old, move.target, k);
    if (k === 1) move = null;
  }
  if (view === 2) walk.tick(now);
  else orbit.update();
  cam.updateMatrixWorld();
  dome.position.copy(cam.position);
  routes.draw();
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
  for (const { dots, path, parent, reverse } of flows) {
    if (!parent.visible || !dots.visible || (parent === transfer && !power.visible)) continue;
    for (let i = 0; i < dots.count; i++) {
      const u = (t * 0.24 + i / dots.count) % 1;
      path.getPointAt(reverse ? 1 - u : u, flowPoint);
      dots.setMatrixAt(i, flowMatrix.makeTranslation(flowPoint));
    }
    dots.instanceMatrix.needsUpdate = true;
  }
  lab?.tick(t);
  eastCourt.tick(t, atmosphere.uniforms.day.value);
  music.tick();
  if (music.playing || $("#play-piano")) dirty = true;
  draw();
  bench.after();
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
