import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { buildVillaInterior } from "../villa-interior.js";
import { buildVillaShell } from "../villa-shell.js";
import { makePlan } from "../walk.js";

// 复用建筑、陈设和占用图，测试中仅省略倒角、叶片及光照。
const scene = new T.Scene();
const solid = new T.MeshBasicMaterial();
let current;
function part(name) {
  current = new T.Group();
  current.name = name;
  scene.add(current);
  return current;
}
function mesh(geo, c, x, y, z) {
  const item = new T.Mesh(geo, c?.isMaterial ? c : solid);
  item.position.set(x, y, z);
  current.add(item);
  return item;
}
const box = (x, y, z, w, h, d, c) => mesh(new T.BoxGeometry(w, h, d), c, x, y, z);
const oval = (x, y, z, w, h, d, c) => {
  const m = mesh(new T.SphereGeometry(1, 12, 8), c, x, y, z);
  m.scale.set(w, h, d);
  return m;
};
const cyl = (x, y, z, r, h, c, b = r) => mesh(new T.CylinderGeometry(r, b, h, 16), c, x, y, z);
const plant = (x, y, z, s) => cyl(x, y + s * 0.17, z, s * 0.21, s * 0.34);
function rod(a, b, r, c) {
  const u = new T.Vector3(...a), v = new T.Vector3(...b);
  const m = cyl(...u.clone().lerp(v, 0.5).toArray(), r, u.distanceTo(v), c);
  m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), v.sub(u).normalize());
  return m;
}
const kit = { T, part, box, cyl, oval, rod, mesh, plant, glass: solid };
buildVillaShell(kit);
const { furniture, overhead, piano, cinema } = buildVillaInterior(kit);
scene.updateMatrixWorld(true);

test("六区陈设不穿出楼层，灯饰单独隐藏，各房入口和阳台可达", () => {
  const envelope = new T.Box3(new T.Vector3(-9.921, 3.199, -3.921), new T.Vector3(5.921, 6.041, 3.921));
  for (const g of [...furniture, ...overhead]) {
    const bounds = new T.Box3().setFromObject(g, true);
    assert.ok(!bounds.isEmpty() && envelope.containsBox(bounds), g.name);
    if (overhead.includes(g)) assert.ok(bounds.min.y >= 5.1 && !furniture.includes(g));
  }
  const bitmap = { getContext: () => ({ fillRect() {}, clearRect() {} }) };
  const plan = makePlan(T, scene, bitmap, 2);
  const start = [-9.4, 3.275];
  for (const end of [[-7.03, -0.74], [-3.49, -0.53], [-1.08, -0.68], [2.85, -0.56],
    [-5.35, 1.43], [2.09, 1.56], [1.5, 4.95]]) {
    assert.deepEqual(plan.route(start, end, { strict: true }).at(-1), end);
  }
  for (let x = -9.4; x < 5.5; x += 0.04) assert.ok(plan.clear(x, 0.93));
  for (let z = 0.93; z < 5.1; z += 0.04) assert.ok(plan.clear(1.5, z));
});

test("钢琴实例从 A0 排到 C8，特写相机能逐键拾取，复位还原全部键位和颜色", () => {
  const { keys, setKey, reset } = piano;
  assert.equal(keys.count, 88);
  const rest = keys.instanceMatrix.array.slice();
  const colors = keys.instanceColor.array.slice();
  const eye = new T.Vector3(2.91, 4.66, 2.8);
  const matrix = new T.Matrix4();
  let last = -Infinity;
  for (let i = 0; i < 88; i++) {
    keys.getMatrixAt(i, matrix);
    const black = [1, 3, 6, 8, 10].includes((21 + i) % 12);
    const point = new T.Vector3(black ? 0 : -0.061, 0.02, 0).applyMatrix4(matrix).applyMatrix4(keys.matrixWorld);
    assert.ok(point.z > last);
    last = point.z;
    const ray = new T.Raycaster(eye, point.sub(eye).normalize());
    const hit = ray.intersectObject(keys.parent, true)[0];
    assert.equal(hit?.instanceId, i);
  }
  for (const i of [0, 40, 87]) {
    setKey(21 + i);
    assert.ok(keys.instanceMatrix.array[16 * i + 13] < rest[16 * i + 13]);
    assert.notEqual(keys.instanceColor.array[3 * i], colors[3 * i]);
  }
  setKey(61, false);
  assert.equal(keys.instanceMatrix.array[16 * 40 + 13], rest[16 * 40 + 13]);
  reset();
  assert.deepEqual(keys.instanceMatrix.array, rest);
  assert.deepEqual(keys.instanceColor.array, colors);
});

test("影院切回待机并再次开启，复用同一离线画面", () => {
  const { screen, setPlaying } = cinema;
  const idle = screen.material;
  setPlaying(true);
  const film = screen.material;
  assert.notEqual(film, idle);
  assert.ok(film.map.isDataTexture);
  assert.equal(film.map.image.width / film.map.image.height, 16 / 9);
  setPlaying(false);
  assert.equal(screen.material, idle);
  setPlaying(true);
  assert.equal(screen.material, film);
  setPlaying(false);
});
